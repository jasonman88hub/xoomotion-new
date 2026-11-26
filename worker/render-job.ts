import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "puppeteer-core";
import sharp from "sharp";
import { sendVideoReadyEmail } from "@/lib/email";
import { notifyJobFailed } from "@/lib/job-mail";
import { scriptFitsLimit, underDurationFloor } from "@/lib/duration";
import { refundRenderCredit } from "@/lib/jobs";
import { assertPublicHttpUrl } from "@/lib/url-guard";
import { maxVideoSeconds } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";
import { isNarrationStyle, storedScriptSchema, type NarrationStyle, type Scene } from "@/lib/script/types";
import { ensureLocalFile, isR2Configured, jobDir, uploadRenderedObject } from "@/lib/storage";
import { explainerTune } from "@/lib/explainer-tune";
import { readStoredObject } from "@/lib/storage";
import { launchBrowser, screenshotPage } from "@/worker/browser";
import { deckFrames } from "@/worker/deck";
import { concatCrossfade, encodeHold, encodeStill, probeDuration } from "@/worker/encode";
import { applySoundtrack, materializeMusicBed } from "@/worker/soundtrack";
import { endCardPng, frameScene, madeWithPng, type FrameSize } from "@/worker/frames";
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
    const durationCap = maxVideoSeconds(charge?.tier);
    const watermark = xoomotionEndCard(charge?.tier);
    const aspects = aspectsForJob(charge?.tier, job.aspect) ;
    const owner = await prisma.user.findUnique({ where: { id: job.userId } });
    const brandLogo = brandKitTier(charge?.tier) && owner?.logoKey ? await readBrandLogo(owner.logoKey) : null;
    const accent = brandKitTier(charge?.tier) ? owner?.brandColor ?? undefined : undefined;
    if (!scriptFitsLimit(script, durationCap).ok) {
      throw new Error(`The script is too long. This video must be ${durationCap}s or shorter, including the end card.`);
    }
    const floor = underDurationFloor(script, durationCap);
    if (floor.under) {
      throw new Error(`thin:${Math.round(floor.seconds)}:${floor.floor}`);
    }
    const storedShots = await loadStoredShots(job.previewJson, dir);
    const bedPath = await materializeMusicBed(job.musicId, dir, job.id);
    const narrationStyle = job.style && isNarrationStyle(job.style) ? job.style : "professional";
    if (job.sourceType === "url" && storedShots.length === 0) {
      if (!job.sourceUrl) throw new Error("URL jobs need a page address");
      await assertPublicHttpUrl(job.sourceUrl);
      browser = await launchBrowser();
    }
    const deckPath =
      job.sourceType === "upload" && job.sourceFile ? await ensureLocalFile(job.sourceFile, dir) : null;
    const slides = deckPath ? await deckFrames(deckPath, dir) : [];
    const files: { name: string; language: string; format: Aspect | "srt" }[] = [];
    let ttsProvider = "espeak";
    const total = script.versions.reduce((sum, version) => sum + version.scenes.length, 0) || 1;
    let done = 0;

    for (const version of script.versions) {
      const clips: Record<Aspect, string[]> = { "16:9": [], "9:16": [] };
      const cues: { start: number; end: number; text: string }[] = [];
      let cueCursor = explainerTune.openCardSec;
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
      let spokenSeconds = 0;
      for (const [index, scene] of version.scenes.entries()) {
        const spoken = await synthesize({
          text: scene.narration,
          language: version.language,
          outputBase: path.join(dir, `${version.language}-${index}`),
          voice: job.voice,
        });
        ttsProvider = spoken.provider;
        spokenSeconds += await probeDuration(spoken.path);
        const tail = explainerTune.endCardSec + (watermark ? 2 : 0);
        if (spokenSeconds + explainerTune.openCardSec + tail > durationCap) {
          throw new Error(
            `Narration runs about ${Math.ceil(spokenSeconds + explainerTune.openCardSec + tail)}s. This video must be ${durationCap}s or shorter, including the end card.`,
          );
        }
        const sceneStart = cueCursor;
        cueCursor += await probeDuration(spoken.path);
        cues.push({ start: sceneStart, end: cueCursor, text: scene.caption || scene.narration });
        for (const aspect of aspects) {
          const size = formats[aspect];
          const raw = await capture(
            job.sourceType,
            job.sourceUrl,
            slides,
            storedShots,
            scene,
            index,
            size,
            browser,
            narrationStyle,
            job.burnCaptions,
          );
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
            audioPath: spoken.path,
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
  size: FrameSize,
  browser: Browser | null,
  style: NarrationStyle,
  burnCaptions: boolean,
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
      width: size.width,
      height: size.height,
      focusText: scene.focusText,
      selector: scene.highlightSelector,
    });
    if (!shot.blocked && shot.png.length > 0) return { png: shot.png, box: shot.box };
  }
  const blank = await sharpBlank(size);
  return { png: await frameScene({ png: blank, caption: scene.caption, size, style, burnCaptions }), box: null };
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

async function sharpBlank(size: FrameSize) {
  return sharp({
    create: { width: size.width, height: size.height, channels: 3, background: "#0f172a" },
  })
    .png()
    .toBuffer();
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

function displayUrl(value: string) {
  try {
    const url = new URL(value);
    return url.host + url.pathname;
  } catch {
    return value.slice(0, 80);
  }
}
