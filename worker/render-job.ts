import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "puppeteer-core";
import { sendVideoReadyEmail } from "@/lib/email";
import { notifyJobFailed } from "@/lib/job-mail";
import { assessDelivery, BLOCKED_FRAME_MESSAGE, durationWindow, MISSING_FRAME_MESSAGE, MISSING_NARRATION_MESSAGE, PREMIUM_TTS_PROVIDER } from "@/lib/delivery-qa";
import { scriptFitsLimit, underDurationFloor } from "@/lib/duration";
import { refundRenderCredit } from "@/lib/jobs";
import { musicForRender } from "@/lib/music";
import { maxVideoSeconds } from "@/lib/pricing";
import { assertPublicHttpUrl } from "@/lib/url-guard";
import { getPrisma } from "@/lib/prisma";
import { extendNarration } from "@/lib/script/pipeline";
import { isNarrationStyle, storedScriptSchema, type NarrationStyle, type PageOutline, type Scene } from "@/lib/script/types";
import { ensureLocalFile, isR2Configured, jobDir, uploadRenderedObject } from "@/lib/storage";
import { explainerTune } from "@/lib/explainer-tune";
import { readStoredObject } from "@/lib/storage";
import { launchBrowser, screenshotPage } from "@/worker/browser";
import { deckFrames } from "@/worker/deck";
import { concatCrossfade, encodeHold, encodeStill, probeDuration } from "@/worker/encode";
import { measureIntegratedLufs } from "@/worker/loudness";
import { applySoundtrack, materializeMusicBed } from "@/worker/soundtrack";
import { endCardPng, frameScene, madeWithPng } from "@/worker/frames";
import { stampLogo } from "@/worker/logo";
import { synthesize } from "@/worker/tts";
import { aspectsForJob, brandKitTier, xoomotionEndCard, type Aspect as PerkAspect } from "@/lib/perks";
import { buildSrt } from "@/lib/srt";
import { readBrandLogo } from "@/lib/brand-store";
import { previewFileName } from "@/lib/style-preview";

const formats = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
} as const;

type Aspect = PerkAspect;

export async function renderJob(jobId: string) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set");
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job?.scriptJson) throw new Error("Job has no script");
  // Never spend TTS or render time on a job nobody paid for. Every legitimate path
  // into "queued" (purchaseStyles, queueRender) sets creditCharged in the same
  // transaction as the ledger debit.
  if (!job.creditCharged) {
    const failed = await prisma.job.updateMany({
      where: { id: job.id, status: { in: ["queued", "rendering"] } },
      data: { status: "failed", error: "This video was not paid for.", progress: 0 },
    });
    if (failed.count === 1) await notifyJobFailed(job.id, false);
    throw new Error(`Job ${job.id} has no credit charge; refusing to render`);
  }
  const script = storedScriptSchema.parse(JSON.parse(job.scriptJson));
  const dir = jobDir(job.id);
  await mkdir(dir, { recursive: true });
  await prisma.job.update({
    where: { id: job.id },
    data: { status: "rendering", progress: 8, error: null },
  });

  let browser: Browser | null = null;
  try {
    // Re-check length before any paid TTS call. The web app checks too, but this is the last gate.
    const charge = await prisma.creditLedger.findFirst({
      where: { jobId: job.id, reason: "render", delta: { lt: 0 } },
      orderBy: { createdAt: "desc" },
    });
    const tierMax = maxVideoSeconds(charge?.tier);
    const bounds = durationWindow(charge?.tier);
    const watermark = xoomotionEndCard(charge?.tier);
    const aspects = aspectsForJob(charge?.tier, job.aspect) ;
    const owner = await prisma.user.findUnique({ where: { id: job.userId } });
    const brandLogo = brandKitTier(charge?.tier) && owner?.logoKey ? await readBrandLogo(owner.logoKey) : null;
    const accent = brandKitTier(charge?.tier) ? owner?.brandColor ?? undefined : undefined;
    if (!scriptFitsLimit(script, tierMax).ok) {
      throw new Error(
        `The script is too long. This video must be ${bounds.floorSec}-${bounds.capSec}s, including the end card.`,
      );
    }
    const sourceOutline: PageOutline | null = script.sourceText
      ? { url: job.sourceUrl ?? "", title: job.title, description: "", headings: [], capture: [script.sourceText] }
      : null;
    const speakScenes = async (sceneList: Scene[], language: (typeof script.versions)[number]["language"]) => {
      const clips: { path: string; seconds: number; provider: string }[] = [];
      for (const [index, scene] of sceneList.entries()) {
        const spoken = await synthesize({
          text: scene.narration,
          language,
          outputBase: path.join(dir, `${language}-${index}`),
          voice: job.voice,
        });
        clips.push({ path: spoken.path, seconds: await probeDuration(spoken.path), provider: spoken.provider });
      }
      return clips;
    };
    if (!sourceOutline && underDurationFloor(script, tierMax).under) {
      const floor = underDurationFloor(script, tierMax);
      throw new Error(`thin:${Math.round(floor.seconds)}:${floor.floor}`);
    }
    const storedShots = await loadStoredShots(job.previewJson, dir);
    const needsBrowser = job.sourceType === "url" && storedShots.length === 0;
    const bedPath = await materializeMusicBed(job.musicId, dir, job.id);
    const musicRequired = musicForRender(job.musicId, job.id) !== "none";
    const narrationStyle = job.style && isNarrationStyle(job.style) ? job.style : "professional";
    if (needsBrowser) {
      if (!job.sourceUrl) throw new Error("URL jobs need a page address");
      await assertPublicHttpUrl(job.sourceUrl);
    }
    const deckPath =
      job.sourceType === "upload" && job.sourceFile ? await ensureLocalFile(job.sourceFile, dir) : null;
    const slides = deckPath ? await deckFrames(deckPath, dir) : [];
    const files: { name: string; language: string; format: Aspect | "srt" }[] = [];
    let ttsProvider: string | null = null;
    const total = script.versions.reduce((sum, version) => sum + version.scenes.length, 0) || 1;
    let done = 0;

    for (const version of script.versions) {
      const clips: Record<Aspect, string[]> = { "16:9": [], "9:16": [] };
      const cues: { start: number; end: number; text: string }[] = [];
      let cueCursor = explainerTune.openCardSec;
      let scenes = [...version.scenes];
      let extended = false;
      const lengthen = () => {
        if (extended || !sourceOutline) return false;
        extended = true;
        const longer = extendNarration(
          sourceOutline,
          version.language,
          scenes.map((scene) => scene.narration),
          tierMax,
        );
        if (longer.length === scenes.length && longer.every((line, index) => line === scenes[index]?.narration)) return false;
        scenes = longer.map((narration, index) => ({
          id: `scene-${index + 1}`,
          narration,
          caption: narration.slice(0, 80),
          zoom: index === 0,
          focusText: scenes[index]?.focusText,
          highlightSelector: scenes[index]?.highlightSelector,
          slideIndex: scenes[index]?.slideIndex,
        }));
        return true;
      };
      let spoken = await speakScenes(scenes, version.language);
      let spokenSeconds = spoken.reduce((sum, item) => sum + item.seconds, 0);
      if (projectedCutSeconds(spokenSeconds, scenes.length, watermark) < bounds.floorSec) {
        if (!lengthen()) {
          const projected = projectedCutSeconds(spokenSeconds, scenes.length, watermark);
          throw new Error(`thin:${Math.round(projected)}:${bounds.floorSec}`);
        }
        spoken = await speakScenes(scenes, version.language);
        spokenSeconds = spoken.reduce((sum, item) => sum + item.seconds, 0);
      }
      const tail = explainerTune.endCardSec + (watermark ? 2 : 0);
      if (spokenSeconds + explainerTune.openCardSec + tail > bounds.capSec) {
        throw new Error(
          `Narration runs about ${Math.ceil(spokenSeconds + explainerTune.openCardSec + tail)}s. This video must be ${bounds.floorSec}-${bounds.capSec}s, including the end card.`,
        );
      }
      for (const aspect of aspects) {
        const size = formats[aspect];
        const openPng = await endCardPng({
          size,
          headline: version.title,
          url: displayUrl(version.endCard.url),
          contact: version.endCard.contact,
          logoText: version.endCard.logoText,
          language: version.language,
          accent,
        });
        const openPath = path.join(dir, `open-${version.language}-${aspect.replace(":", "x")}.png`);
        await writeFile(openPath, brandLogo ? await stampLogo(openPng, brandLogo, size.width, size.height) : openPng);
        const openClip = path.join(dir, `open-${version.language}-${aspect.replace(":", "x")}.mp4`);
        await encodeHold({
          imagePath: openPath,
          outputPath: openClip,
          width: size.width,
          height: size.height,
          seconds: explainerTune.openCardSec,
        });
        clips[aspect].push(openClip);
      }
      if (needsBrowser && !browser) browser = await launchBrowser();
      for (const [index, scene] of scenes.entries()) {
        const captured = new Map<Aspect, Awaited<ReturnType<typeof capture>>>();
        for (const aspect of aspects) {
          const size = formats[aspect];
          captured.set(
            aspect,
            await capture(job.sourceType, job.sourceUrl, slides, storedShots, scene, index, browser, size.width, size.height),
          );
        }
        const take = spoken[index];
        if (!take) throw new Error(MISSING_NARRATION_MESSAGE);
        if (take.provider !== PREMIUM_TTS_PROVIDER || ttsProvider == null) ttsProvider = take.provider;
        const sceneStart = cueCursor;
        cueCursor += take.seconds;
        cues.push({ start: sceneStart, end: cueCursor, text: scene.caption || scene.narration });
        for (const aspect of aspects) {
          const size = formats[aspect];
          const raw = captured.get(aspect);
          if (!raw) throw new Error(MISSING_FRAME_MESSAGE);
          const framedBase = await frameScene({
            png: raw.png,
            caption: scene.caption,
            size,
            language: version.language,
            style: narrationStyle,
            box: raw.box,
            burnCaptions: job.burnCaptions,
          });
          const framed = brandLogo ? await stampLogo(framedBase, brandLogo, size.width, size.height) : framedBase;
          const imagePath = path.join(dir, `${version.language}-${aspect.replace(":", "x")}-${index}.png`);
          await writeFile(imagePath, framed);
          const clip = path.join(dir, `${version.language}-${aspect.replace(":", "x")}-${index}.mp4`);
          await encodeStill({
            imagePath,
            audioPath: take.path,
            outputPath: clip,
            width: size.width,
            height: size.height,
            zoom: scene.zoom,
          });
          clips[aspect].push(clip);
        }
        done += 1;
        await prisma.job.update({
          where: { id: job.id },
          data: { progress: Math.min(90, 10 + Math.round((done / total) * 75)) },
        });
      }

      // The final concat and loudness pass must not share the machine with Chromium.
      await browser?.close();
      browser = null;

      const srtName = `subtitles-${version.language}.srt`;
      await writeFile(path.join(dir, srtName), buildSrt(cues));
      files.push({ name: srtName, language: version.language, format: "srt" });
      for (const aspect of aspects) {
        const size = formats[aspect];
        const card = await endCardPng({
          size,
          headline: version.endCard.headline,
          url: displayUrl(version.endCard.url),
          contact: version.endCard.contact,
          logoText: version.endCard.logoText,
          language: version.language,
          accent,
        });
        const cardPath = path.join(dir, `end-${version.language}-${aspect.replace(":", "x")}.png`);
        await writeFile(cardPath, brandLogo ? await stampLogo(card, brandLogo, size.width, size.height) : card);
        const cardClip = path.join(dir, `end-${version.language}-${aspect.replace(":", "x")}.mp4`);
        await encodeHold({
          imagePath: cardPath,
          outputPath: cardClip,
          width: size.width,
          height: size.height,
          seconds: explainerTune.endCardSec,
        });
        clips[aspect].push(cardClip);
        if (watermark) {
          const mark = await madeWithPng(size);
          const markPath = path.join(dir, `mark-${version.language}-${aspect.replace(":", "x")}.png`);
          await writeFile(markPath, brandLogo ? await stampLogo(mark, brandLogo, size.width, size.height) : mark);
          const markClip = path.join(dir, `mark-${version.language}-${aspect.replace(":", "x")}.mp4`);
          await encodeHold({ imagePath: markPath, outputPath: markClip, width: size.width, height: size.height, seconds: 2 });
          clips[aspect].push(markClip);
        }
        const name = `${aspect === "16:9" ? "landscape" : "portrait"}-${version.language}.mp4`;
        const full = path.join(dir, name);
        await concatCrossfade(clips[aspect], full);
        await applySoundtrack(full, bedPath);
        files.push({ name, language: version.language, format: aspect });
      }
    }

    const outputs = [];
    for (const file of files) {
      if (file.format === "srt") continue;
      const full = path.join(dir, file.name);
      outputs.push({
        durationSec: await probeDuration(full),
        loudnessLufs: await measureIntegratedLufs(full),
      });
    }
    const qa = assessDelivery({
      ttsProvider,
      tier: charge?.tier ?? null,
      outputs,
      blockedFrames: 0,
      musicRequired,
      musicPresent: Boolean(bedPath),
    });
    if (!qa.ok) throw new Error(qa.failures.map((failure) => failure.message).join(" "));

    if (isR2Configured()) {
      for (const file of files) {
        await uploadRenderedObject(job.id, file.name, path.join(dir, file.name));
      }
    }

    // Only finish a job that is still ours. An admin cancel (which refunds the credit)
    // must not end with the customer holding both the refund and the video.
    const finished = await prisma.job.updateMany({
      where: { id: job.id, status: "rendering" },
        data: {
        status: "done",
        progress: 100,
        ttsProvider,
        outputJson: JSON.stringify({ files }),
        error: null,
        regenPending: false,
      },
    });
    if (finished.count !== 1) {
      console.log(`Job ${job.id} changed status during render; output discarded`);
      return { dir, files: [], ttsProvider };
    }
    if (owner?.email) {
      const thumbnailPng = await readPreviewPng(job.id, job.previewJson, narrationStyle);
      await sendVideoReadyEmail({
        to: owner.email,
        title: job.title,
        jobId: job.id,
        locale: job.uiLocale,
        files,
        thumbnailPng,
      }).catch(() => undefined);
    }
    return { dir, files, ttsProvider };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Render failed";
    const creditRefunded = await refundRenderCredit(job.id);
    const failed = await prisma.job.updateMany({
      where: { id: job.id, status: "rendering" },
      data: { status: "failed", error: message.slice(0, 2000), progress: 0 },
    });
    if (failed.count === 1) await notifyJobFailed(job.id, creditRefunded);
    throw error;
  } finally {
    await browser?.close();
  }
}

async function capture(
  sourceType: string,
  sourceUrl: string | null,
  slides: string[],
  storedShots: Buffer[],
  scene: Scene,
  index: number,
  browser: Browser | null,
  width: number,
  height: number,
) {
  if (sourceType === "upload") {
    const slide = slides[scene.slideIndex ?? index] ?? slides[slides.length - 1];
    if (!slide) throw new Error("The deck did not produce any pages");
    return { png: await readFile(slide), box: null };
  }
  const stored = storedShots[index] ?? storedShots[storedShots.length - 1];
  if (stored) return { png: stored, box: null };
  if (browser && sourceUrl) {
    const shot = await screenshotPage(browser, sourceUrl, {
      width,
      height,
      focusText: scene.focusText,
      selector: scene.highlightSelector,
    });
    if (shot.blocked) throw new Error(BLOCKED_FRAME_MESSAGE);
    if (shot.png.length > 0) return { png: shot.png, box: shot.box };
  }
  throw new Error(MISSING_FRAME_MESSAGE);
}

async function loadStoredShots(previewJson: string | null, directory: string) {
  if (!previewJson) return [];
  let pages: string[] = [];
  try {
    const parsed = JSON.parse(previewJson) as { pages?: unknown; page?: unknown };
    if (Array.isArray(parsed.pages)) pages = parsed.pages.filter((item): item is string => typeof item === "string");
    else if (typeof parsed.page === "string") pages = [parsed.page];
  } catch {
    return [];
  }
  const shots: Buffer[] = [];
  for (const key of pages) {
    const bytes = await readStoredObject(key).catch(() => null);
    if (bytes?.length) {
      const dest = path.join(directory, path.basename(key));
      await writeFile(dest, bytes);
      shots.push(bytes);
    }
  }
  return shots;
}

async function readPreviewPng(jobId: string, previewJson: string | null, style: NarrationStyle) {
  try {
    const name = previewFileName(style);
    try {
      return await readFile(path.join(jobDir(jobId), name));
    } catch {
      // The preview may live in object storage instead of the render directory.
    }
    let key = `jobs/${jobId}/${name}`;
    if (previewJson) {
      const parsed = JSON.parse(previewJson) as Record<string, unknown>;
      const stored = parsed[style];
      if (typeof stored === "string" && stored.startsWith("jobs/")) key = stored;
    }
    const bytes = await readStoredObject(key).catch(() => null);
    return bytes?.length ? bytes : undefined;
  } catch {
    return undefined;
  }
}

function projectedCutSeconds(spokenSeconds: number, sceneCount: number, watermark: boolean) {
  const cards = explainerTune.openCardSec + explainerTune.endCardSec + (watermark ? 2 : 0);
  const clips = sceneCount + 2 + (watermark ? 1 : 0);
  return spokenSeconds + cards - Math.max(0, clips - 1) * explainerTune.transitionSec;
}

function displayUrl(value: string) {
  try {
    const url = new URL(value);
    return url.host + url.pathname;
  } catch {
    return value.slice(0, 80);
  }
}
