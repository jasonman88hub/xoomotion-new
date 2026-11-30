import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "puppeteer-core";
import { sendVideoReadyEmail } from "@/lib/email";
import { notifyJobFailed } from "@/lib/job-mail";
import { assessDelivery, BLOCKED_FRAME_MESSAGE, durationWindow, MISSING_FRAME_MESSAGE, MISSING_NARRATION_MESSAGE, PREMIUM_TTS_PROVIDER } from "@/lib/delivery-qa";
import { durationBand, scriptFitsLimit } from "@/lib/duration";
import { refundRenderCredit } from "@/lib/jobs";
import { musicForRender } from "@/lib/music";
import { maxVideoSeconds } from "@/lib/pricing";
import { assertPublicHttpUrl } from "@/lib/url-guard";
import { getPrisma } from "@/lib/prisma";
import { extendNarration } from "@/lib/script/pipeline";
import { isNarrationStyle, storedScriptSchema, type NarrationStyle, type PageOutline, type Scene } from "@/lib/script/types";
import { ensureLocalFile, isR2Configured, jobDir, uploadRenderedObject } from "@/lib/storage";
import { explainerTune } from "@/lib/explainer-tune";
import { captionCues, sceneAudioStarts } from "@/lib/script/caption-sync";
import { pauseToLand, planShorterCut, playbackSeconds } from "@/lib/script/fit-timing";
import { dropToFit, rolesForLines } from "@/lib/script/fit-audio";
import { readStoredObject } from "@/lib/storage";
import { launchBrowser, screenshotPage } from "@/worker/browser";
import { captureSectionShots } from "@/worker/page-shots";
import { deckFrames } from "@/worker/deck";
import { appendSilence, concatCrossfade, concatInSegments, encodeCaptionedStill, encodeCoverMotion, encodeHold, probeDuration } from "@/worker/encode";
import { measureIntegratedLufs } from "@/worker/loudness";
import { applySoundtrack, materializeMusicBed } from "@/worker/soundtrack";
import { coverFileName, coverOutputFormat } from "@/lib/cover";
import { renderCoverSet } from "@/lib/cover-png";
import { loadCoverSource } from "@/lib/cover-source";
import { captionOverlayPng, endCardPng, frameScene, logoEndCardPng } from "@/worker/frames";
import { captionLiftFor, stampLogo } from "@/worker/logo";
import { kokoroEndpoint, synthesize, type SpeechWord } from "@/worker/tts";
import { aspectsForJob, brandKitTier, type Aspect as PerkAspect } from "@/lib/perks";
import { buildSrt } from "@/lib/srt";
import { readBrandLogo } from "@/lib/brand-store";
import { recordFinishedVideoDraft } from "@/lib/social/video-draft";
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
  const owner = await prisma.user.findUnique({ where: { id: job.userId } });
  const internal = job.internal && owner?.role === "superadmin";
  if (!job.creditCharged && !internal) {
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
    const target = job.targetSeconds ?? 0;
    const expanded = target > durationBand(tierMax).allowedMax;
    const scriptMax = expanded ? (target > 120 ? target : 90) : tierMax;
    const bounds = expanded
      ? { floorSec: durationBand(scriptMax).targetMin, capSec: durationBand(scriptMax).allowedMax }
      : durationWindow(charge?.tier);
    const aspects = aspectsForJob(charge?.tier, job.aspect) ;
    const xoomotionLogo = await readFile(path.join(process.cwd(), "public", "brand", "xoomotion-logo-horizontal-dark.svg"));
    const accountLogo = owner?.logoKey ? await readBrandLogo(owner.logoKey) : null;
    const brandLogo = brandKitTier(charge?.tier) ? accountLogo : null;
    const accent = brandKitTier(charge?.tier) ? owner?.brandColor ?? undefined : undefined;
    const fit = scriptFitsLimit(script, scriptMax);
    if (!fit.ok && fit.seconds <= bounds.capSec) {
      throw new Error(
        `The script is too long. This video must be ${bounds.floorSec}-${bounds.capSec}s, including the cover and the end card.`,
      );
    }
    const sourceOutline: PageOutline | null = script.sourceText
      ? { url: job.sourceUrl ?? "", title: job.title, description: "", headings: [], capture: [script.sourceText] }
      : null;
    const spokenCache = new Map<string, { narration: string; path: string; seconds: number; provider: string; words: SpeechWord[] }>();
    const speakScenes = async (sceneList: Scene[], language: (typeof script.versions)[number]["language"], speed: number) => {
      const clips: { narration: string; path: string; seconds: number; provider: string; words: SpeechWord[] }[] = [];
      for (const [index, scene] of sceneList.entries()) {
        const cacheKey = `${speed}|${scene.narration}`;
        const cached = spokenCache.get(cacheKey);
        if (cached) {
          clips.push(cached);
          continue;
        }
        const spoken = await synthesize({
          text: scene.narration,
          language,
          outputBase: path.join(dir, `${language}-${index}-${spokenCache.size}`),
          voice: job.voice,
          speed,
          preferLocal: internal,
        });
        const take = {
          narration: scene.narration,
          path: spoken.path,
          seconds: await probeDuration(spoken.path),
          provider: spoken.provider,
          words: spoken.words ?? [],
        };
        spokenCache.set(cacheKey, take);
        clips.push(take);
      }
      return clips;
    };
    const storedShots = await loadStoredShots(job.previewJson, dir);
    const needsBrowser = job.sourceType === "url";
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
    const coverSource = await loadCoverSource({
      previewJson: job.previewJson,
      title: job.title,
      sourceUrl: job.sourceUrl,
      deckPath,
      accountLogo,
      accountColor: owner?.brandColor ?? null,
    });
    const files: { name: string; language: string; format: Aspect | "srt" | "cover-16:9" | "cover-9:16" | "thumbnail" }[] = [];
    let posterName: string | null = null;
    let emailThumb: Buffer | undefined;
    const deliveredLines: string[] = [];
    let ttsProvider: string | null = null;
    const total = script.versions.reduce((sum, version) => sum + version.scenes.length, 0) || 1;
    let done = 0;

    for (const version of script.versions) {
      const clips: Record<Aspect, string[]> = { "16:9": [], "9:16": [] };
      const cues: { start: number; end: number; text: string }[] = [];
      let scenes = [...version.scenes];
      let extended = false;
      const lengthen = () => {
        if (extended || !sourceOutline) return false;
        extended = true;
        const longer = extendNarration(
          sourceOutline,
          version.language,
          scenes.map((scene) => scene.narration),
          scriptMax,
          true,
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
      let speed: number = explainerTune.heygenSpeed;
      let pauseSec: number = explainerTune.scenePauseSec;
      let transitionSec: number = explainerTune.transitionSec;
      let spoken = await speakScenes(scenes, version.language, speed);
      for (let round = 0; round < 4; round += 1) {
        const speechSeconds = spoken.reduce((sum, item) => sum + item.seconds, 0);
        const projected = playbackSeconds(speechSeconds, scenes.length, pauseSec, transitionSec);
        const aim = bounds.capSec >= 70 && bounds.floorSec <= 60 ? 67 : bounds.capSec;
        if (projected > aim && projected >= bounds.floorSec) {
          const nextPause = pauseToLand({
            speechSeconds,
            sceneCount: scenes.length,
            transitionSec,
            floorSeconds: bounds.floorSec,
            aimSeconds: aim,
            pauseSec,
          });
          if (nextPause < pauseSec - 0.01) {
            pauseSec = nextPause;
            console.log(`Fit ${job.id} ${version.language} pause ${pauseSec}s to land near ${aim}s`);
            continue;
          }
        }
        if (projected <= bounds.capSec && projected >= bounds.floorSec) break;
        if (projected > bounds.capSec) {
          const plan = planShorterCut({
            speechSeconds,
            sceneCount: scenes.length,
            capSeconds: bounds.capSec,
            pauseSec,
            transitionSec,
            speed,
          });
          if (!plan.drop && !plan.respeak && (plan.pauseSec !== pauseSec || plan.transitionSec !== transitionSec)) {
            pauseSec = plan.pauseSec;
            transitionSec = plan.transitionSec;
            console.log(`Fit ${job.id} ${version.language} pause ${pauseSec}s transition ${transitionSec}s`);
            continue;
          }
          if (plan.respeak && plan.speed > speed) {
            speed = plan.speed;
            pauseSec = plan.pauseSec;
            transitionSec = plan.transitionSec;
            console.log(`Fit ${job.id} ${version.language} speed ${speed}`);
            spoken = await speakScenes(scenes, version.language, speed);
            continue;
          }
          if (plan.drop) {
            const roles = rolesForLines(scenes.map((scene) => scene.narration));
            const drop = new Set(dropToFit(scenes.map((scene, index) => ({
              narration: scene.narration,
              seconds: spoken[index]?.seconds ?? 0,
              ...(roles[index] ?? { locked: false, priority: 3 }),
            })), bounds.capSec));
            if (drop.size === 0) break;
            console.log(`Fit ${job.id} ${version.language} dropped ${drop.size} lines`);
            scenes = scenes.filter((_, index) => !drop.has(index));
            spoken = await speakScenes(scenes, version.language, speed);
            continue;
          }
          break;
        }
        if (projected < bounds.floorSec && !extended) {
          if (!lengthen()) break;
          console.log(`Fit ${job.id} ${version.language} extended`);
          spoken = await speakScenes(scenes, version.language, speed);
          continue;
        }
        break;
      }
      const projected = playbackSeconds(spoken.reduce((sum, item) => sum + item.seconds, 0), scenes.length, pauseSec, transitionSec);
      if (projected > bounds.capSec) {
        throw new Error(
          `Narration runs about ${Math.ceil(projected)}s. This video must be ${bounds.floorSec}-${bounds.capSec}s, including the cover and the end card.`,
        );
      }
      if (projected < bounds.floorSec) {
        throw new Error(`thin:${Math.round(projected)}:${bounds.floorSec}`);
      }
      deliveredLines.push(...scenes.map((scene) => scene.narration));
      console.log(`Fit ${job.id} ${version.language} kept ${scenes.length} lines at speed ${speed}, pause ${pauseSec}s`);
      const speechSeconds = spoken.map((item) => item.seconds);
      spoken = await padScenePauses(spoken, (isLast) => (isLast ? 0 : pauseSec + transitionSec));
      const coverPages = await renderCoverSet({
        aspects: [...aspects],
        language: version.language,
        brand: coverSource.brand,
        title: version.title,
        headline: version.endCard.headline,
        url: job.sourceUrl || version.endCard.url,
        logo: coverSource.logo,
        customImage: coverSource.customImage,
        accent: coverSource.accent ?? accent,
      });
      const coverByAspect = new Map(coverPages.map((page) => [page.format, page.png]));
      for (const aspect of aspects) {
        const size = formats[aspect];
        const png = coverByAspect.get(aspect);
        if (!png) throw new Error("The cover could not be drawn");
        const openPath = path.join(dir, coverFileName(aspect, version.language));
        await writeFile(openPath, png);
        const openClip = path.join(dir, `open-${version.language}-${aspect.replace(":", "x")}.mp4`);
        await encodeCoverMotion({
          imagePath: openPath,
          outputPath: openClip,
          width: size.width,
          height: size.height,
          seconds: explainerTune.openCardSec,
        });
        clips[aspect].push(openClip);
      }
      if (needsBrowser && !browser) browser = await launchBrowser();
      const sectionShots = new Map<Aspect, Buffer[]>();
      if (needsBrowser && browser && job.sourceUrl && !expanded) {
        for (const aspect of aspects) {
          const size = formats[aspect];
          const shots = await captureSectionShots(browser, job.sourceUrl, scenes.map((scene) => scene.narration), size);
          sectionShots.set(aspect, shots.map((shot) => shot.png));
          shots.forEach((shot, index) => {
            const scene = scenes[index];
            if (scene) scene.zoom = shot.zoom;
          });
        }
        console.log(`Shots ${job.id} ${version.language} ${sectionShots.get(aspects[0] ?? "16:9")?.length ?? 0} sections`);
      }
      for (const [index, scene] of scenes.entries()) {
        const captured = new Map<Aspect, Awaited<ReturnType<typeof capture>>>();
        for (const aspect of aspects) {
          const size = formats[aspect];
          captured.set(
            aspect,
            await capture(
              job.sourceType,
              job.sourceUrl,
              slides,
              storedShots,
              scene,
              index,
              browser,
              size.width,
              size.height,
              sectionShots.get(aspect)?.[index],
            ),
          );
        }
        const take = spoken[index];
        if (!take) throw new Error(MISSING_NARRATION_MESSAGE);
        if (take.provider !== PREMIUM_TTS_PROVIDER || ttsProvider == null) ttsProvider = take.provider;
        const phraseBook = captionCues(scene.narration, speechSeconds[index] ?? take.seconds, version.language, take.words);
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
            burnCaptions: false,
          });
          const framed = brandLogo ? await stampLogo(framedBase, brandLogo, size.width, size.height) : framedBase;
          const imagePath = path.join(dir, `${version.language}-${aspect.replace(":", "x")}-${index}.png`);
          await writeFile(imagePath, framed);
          const lift = captionLiftFor(size.width, size.height);
          const overlays: { png: string; start: number; end: number }[] = [];
          if (job.burnCaptions !== false) {
            for (const [phraseIndex, phrase] of phraseBook.entries()) {
              const overlayPath = path.join(dir, `${version.language}-${aspect.replace(":", "x")}-${index}-cap-${phraseIndex}.png`);
              await writeFile(overlayPath, await captionOverlayPng(phrase.text, size.width, size.height, lift));
              overlays.push({ png: overlayPath, start: phrase.start, end: phrase.end });
            }
          }
          const clip = path.join(dir, `${version.language}-${aspect.replace(":", "x")}-${index}.mp4`);
          await encodeCaptionedStill({
            imagePath,
            audioPath: take.path,
            outputPath: clip,
            width: size.width,
            height: size.height,
            zoom: scene.zoom,
            overlays,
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
        const logoPng = await logoEndCardPng(size, xoomotionLogo);
        const logoPath = path.join(dir, `logo-${version.language}-${aspect.replace(":", "x")}.png`);
        await writeFile(logoPath, logoPng);
        const logoClip = path.join(dir, `logo-${version.language}-${aspect.replace(":", "x")}.mp4`);
        await encodeHold({
          imagePath: logoPath,
          outputPath: logoClip,
          width: size.width,
          height: size.height,
          seconds: explainerTune.logoEndCardSec + transitionSec,
        });
        clips[aspect].push(logoClip);
        const name = `${aspect === "16:9" ? "landscape" : "portrait"}-${version.language}.mp4`;
        const full = path.join(dir, name);
        if (expanded) await concatInSegments(clips[aspect], full, transitionSec);
        else await concatCrossfade(clips[aspect], full, transitionSec);
        const starts = sceneAudioStarts(explainerTune.openCardSec, transitionSec, spoken.map((item) => item.seconds));
        if (cues.length === 0) {
          scenes.forEach((scene, index) => {
            const origin = starts[index] ?? 0;
            for (const phrase of captionCues(scene.narration, speechSeconds[index] ?? 0, version.language, spoken[index]?.words ?? [])) {
              cues.push({ start: origin + phrase.start, end: origin + phrase.end, text: phrase.text });
            }
          });
        }
        await applySoundtrack(full, bedPath);
        files.push({ name, language: version.language, format: aspect });
      }
      for (const page of coverPages) {
        const name = coverFileName(page.format, version.language);
        if (page.format === "thumbnail") {
          await writeFile(path.join(dir, name), page.png);
          if (!emailThumb) emailThumb = page.png;
        }
        files.push({ name, language: version.language, format: coverOutputFormat(page.format) });
        if (!posterName && page.format === "16:9") posterName = name;
        if (!posterName && page.format === "9:16") posterName = name;
      }
      await writeFile(path.join(dir, srtName), buildSrt(cues));
      files.push({ name: srtName, language: version.language, format: "srt" });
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
      narration: deliveredLines,
      language: script.versions[0]?.language,
      ...(expanded
        ? {
            window: bounds,
            allowedVoices: internal && kokoroEndpoint() ? [PREMIUM_TTS_PROVIDER, "kokoro"] : [PREMIUM_TTS_PROVIDER],
          }
        : {}),
    });
    if (!qa.ok) throw new Error(qa.failures.map((failure) => failure.message).join(" "));

    if (isR2Configured()) {
      for (const file of files) {
        await uploadRenderedObject(job.id, file.name, path.join(dir, file.name));
      }
    }

    // Only finish a job that is still ours. An admin cancel (which refunds the credit)
    // must not end with the customer holding both the refund and the video.
    const outputJson = JSON.stringify({ files, poster: posterName, coverSec: explainerTune.openCardSec });
    const finished = await prisma.job.updateMany({
      where: { id: job.id, status: "rendering" },
        data: {
        status: "done",
        progress: 100,
        ttsProvider,
        outputJson,
        error: null,
        regenPending: false,
      },
    });
    if (finished.count !== 1) {
      console.log(`Job ${job.id} changed status during render; output discarded`);
      return { dir, files: [], ttsProvider };
    }
    if (owner?.email) {
      const thumbnailPng = emailThumb ?? (await readPreviewPng(job.id, job.previewJson, narrationStyle));
      await sendVideoReadyEmail({
        to: owner.email,
        title: job.title,
        jobId: job.id,
        locale: job.uiLocale,
        files,
        thumbnailPng,
      }).catch(() => undefined);
    }
    await recordFinishedVideoDraft({
      id: job.id,
      title: job.title,
      scriptJson: job.scriptJson,
      outputJson,
    });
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
  prepared?: Buffer,
) {
  if (sourceType === "upload") {
    const slide = slides[scene.slideIndex ?? index] ?? slides[slides.length - 1];
    if (!slide) throw new Error("The deck did not produce any pages");
    return { png: await readFile(slide), box: null };
  }
  if (prepared && prepared.length > 0) return { png: prepared, box: null };
  const stored = storedShots.length > 0 ? storedShots[index % storedShots.length] : undefined;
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

async function padScenePauses<T extends { path: string; seconds: number }>(clips: T[], tailFor: (isLast: boolean) => number) {
  const padded = [];
  for (const [index, clip] of clips.entries()) {
    const tail = tailFor(index === clips.length - 1);
    if (tail <= 0) {
      padded.push(clip);
      continue;
    }
    const path = await appendSilence(clip.path, tail);
    padded.push({ ...clip, path, seconds: await probeDuration(path) });
  }
  return padded;
}

function displayUrl(value: string) {
  try {
    const url = new URL(value);
    return url.host + url.pathname;
  } catch {
    return value.slice(0, 80);
  }
}
