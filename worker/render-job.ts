import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Browser } from "puppeteer-core";
import sharp from "sharp";
import { sendVideoReadyEmail } from "@/lib/email";
import { scriptFitsLimit } from "@/lib/duration";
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
import { endCardPng, frameScene, type FrameSize } from "@/worker/frames";
import { synthesize } from "@/worker/tts";

const formats = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
} as const;

type Aspect = keyof typeof formats;

export async function renderJob(jobId: string) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set");
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job?.scriptJson) throw new Error("Job has no script");
  // Never spend TTS or render time on a job nobody paid for. Every legitimate path
  // into "queued" (purchaseStyles, queueRender) sets creditCharged in the same
  // transaction as the ledger debit.
  if (!job.creditCharged) {
    await prisma.job.updateMany({
      where: { id: job.id, status: { in: ["queued", "rendering"] } },
      data: { status: "failed", error: "This video was not paid for.", progress: 0 },
    });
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
    if (!scriptFitsLimit(script, durationCap).ok) {
      throw new Error(`The script is too long. This video must be ${durationCap}s or shorter, including the end card.`);
    }
    const storedShots = await loadStoredShots(job.previewJson, dir);
    const bedPath = await materializeMusicBed(job.musicId, dir);
    const narrationStyle = job.style && isNarrationStyle(job.style) ? job.style : "professional";
    if (job.sourceType === "url" && storedShots.length === 0) {
      if (!job.sourceUrl) throw new Error("URL jobs need a page address");
      await assertPublicHttpUrl(job.sourceUrl);
      browser = await launchBrowser();
    }
    const deckPath =
      job.sourceType === "upload" && job.sourceFile ? await ensureLocalFile(job.sourceFile, dir) : null;
    const slides = deckPath ? await deckFrames(deckPath, dir) : [];
    const files: { name: string; language: string; format: Aspect }[] = [];
    let ttsProvider = "espeak";
    const total = script.versions.reduce((sum, version) => sum + version.scenes.length, 0) || 1;
    let done = 0;

    for (const version of script.versions) {
      const clips: Record<Aspect, string[]> = { "16:9": [], "9:16": [] };
      const logo = job.logoFile ? await readFile(job.logoFile).catch(() => null) : null;
      for (const aspect of Object.keys(formats) as Aspect[]) {
        const size = formats[aspect];
        const openPng = await endCardPng({
          size,
          headline: version.title,
          url: displayUrl(version.endCard.url),
          contact: version.endCard.contact,
          logoText: version.endCard.logoText,
          language: version.language,
          logoPng: logo,
        });
        const openPath = path.join(dir, `open-${version.language}-${aspect.replace(":", "x")}.png`);
        await writeFile(openPath, openPng);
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
        if (spokenSeconds + explainerTune.openCardSec + explainerTune.endCardSec > durationCap) {
          throw new Error(
            `Narration runs about ${Math.ceil(spokenSeconds + explainerTune.openCardSec + explainerTune.endCardSec)}s. This video must be ${durationCap}s or shorter, including the end card.`,
          );
        }
        for (const aspect of Object.keys(formats) as Aspect[]) {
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
          );
          const framed = await frameScene({
            png: raw.png,
            caption: scene.caption,
            size,
            language: version.language,
            style: narrationStyle,
            box: raw.box,
          });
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

      for (const aspect of Object.keys(formats) as Aspect[]) {
        const size = formats[aspect];
        const card = await endCardPng({
          size,
          headline: version.endCard.headline,
          url: displayUrl(version.endCard.url),
          contact: version.endCard.contact,
          logoText: version.endCard.logoText,
          language: version.language,
          logoPng: logo,
        });
        const cardPath = path.join(dir, `end-${version.language}-${aspect.replace(":", "x")}.png`);
        await writeFile(cardPath, card);
        const cardClip = path.join(dir, `end-${version.language}-${aspect.replace(":", "x")}.mp4`);
        await encodeHold({
          imagePath: cardPath,
          outputPath: cardClip,
          width: size.width,
          height: size.height,
          seconds: explainerTune.endCardSec,
        });
        clips[aspect].push(cardClip);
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
      },
    });
    if (finished.count !== 1) {
      console.log(`Job ${job.id} changed status during render; output discarded`);
      return { dir, files: [], ttsProvider };
    }
    const owner = await prisma.user.findUnique({ where: { id: job.userId } });
    if (owner?.email) {
      await sendVideoReadyEmail({ to: owner.email, title: job.title, jobId: job.id, locale: job.uiLocale }).catch(() => undefined);
    }
    return { dir, files, ttsProvider };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Render failed";
    await refundRenderCredit(job.id);
    await prisma.job.updateMany({
      where: { id: job.id, status: "rendering" },
      data: { status: "failed", error: message.slice(0, 2000), progress: 0 },
    });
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
  return { png: await frameScene({ png: blank, caption: scene.caption, size, style }), box: null };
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

function displayUrl(value: string) {
  try {
    const url = new URL(value);
    return url.host + url.pathname;
  } catch {
    return value.slice(0, 80);
  }
}
