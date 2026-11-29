import { mkdir, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { COVER_SIZES, coverFileName, coverOutputFormat, isCoverFormat, isPlayableFormat, readCoverMeta, type CoverAspect } from "@/lib/cover";
import { renderCoverSet } from "@/lib/cover-png";
import { loadCoverSource } from "@/lib/cover-source";
import { explainerTune } from "@/lib/explainer-tune";
import { readStoredScript } from "@/lib/jobs";
import { readBrandLogo } from "@/lib/brand-store";
import { getPrisma } from "@/lib/prisma";
import { isR2Configured, jobDir, outputObjectKey, readStoredObject, uploadRenderedObject } from "@/lib/storage";
import { swapOpeningCover } from "@/worker/encode";

type OutputFile = { name: string; language: string; format: string };

/**
 * Rebuild cover stills and the opening second of each finished video.
 * Narration, music, and the end card stay as they are. Audio is copied, so loudness does not move.
 */
export async function rebuildCovers(jobId: string) {
  const prisma = getPrisma();
  if (!prisma) return { ok: false as const, reason: "missing" as const };
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job?.outputJson || !job.scriptJson) return { ok: false as const, reason: "missing" as const };
  const script = readStoredScript(job.scriptJson);
  if (!script) return { ok: false as const, reason: "missing" as const };
  let output: { files?: OutputFile[]; poster?: string | null; coverSec?: number };
  try {
    output = JSON.parse(job.outputJson) as { files?: OutputFile[]; poster?: string | null; coverSec?: number };
  } catch {
    return { ok: false as const, reason: "missing" as const };
  }
  const videos = (output.files ?? []).filter((file) => isPlayableFormat(file.format) && safeName(file.name));
  if (videos.length === 0) return { ok: false as const, reason: "missing" as const };
  const owner = await prisma.user.findUnique({ where: { id: job.userId } });
  const accountLogo = owner?.logoKey ? await readBrandLogo(owner.logoKey) : null;
  const dir = jobDir(job.id);
  await mkdir(dir, { recursive: true });
  const deckPath = job.sourceType === "upload" && job.sourceFile ? await localFile(job.sourceFile, dir) : null;
  const source = await loadCoverSource({
    previewJson: job.previewJson,
    title: job.title,
    sourceUrl: job.sourceUrl,
    deckPath,
    accountLogo,
    accountColor: owner?.brandColor ?? null,
  });
  const coverSec = typeof output.coverSec === "number" && output.coverSec > 0 ? output.coverSec : explainerTune.openCardSec;
  const kept = (output.files ?? []).filter((file) => !isCoverFormat(file.format));
  const next: OutputFile[] = [...kept];
  let poster = output.poster ?? null;
  const meta = readCoverMeta(job.previewJson);

  for (const version of script.versions) {
    const group = videos.filter((file) => file.language === version.language);
    const aspects = group.map((file) => file.format).filter((format): format is CoverAspect => format === "16:9" || format === "9:16");
    if (aspects.length === 0) continue;
    const pages = await renderCoverSet({
      aspects,
      language: version.language,
      brand: meta.brandName || source.brand,
      title: version.title,
      headline: version.endCard.headline,
      url: job.sourceUrl || version.endCard.url,
      logo: source.logo,
      customImage: source.customImage,
      accent: source.accent,
    });
    for (const page of pages) {
      const name = coverFileName(page.format, version.language);
      const full = path.join(dir, name);
      await writeFile(full, page.png);
      if (isR2Configured()) await uploadRenderedObject(job.id, name, full);
      next.push({ name, language: version.language, format: coverOutputFormat(page.format) });
      if (!poster && page.format === "16:9") poster = name;
      if (!poster && page.format === "9:16") poster = name;
    }
    if (typeof output.coverSec !== "number") continue;
    for (const file of group) {
      const aspect: CoverAspect = file.format === "9:16" ? "9:16" : "16:9";
      const size = COVER_SIZES[aspect];
      const videoPath = await localFile(outputObjectKey(job.id, file.name), dir);
      if (!videoPath) continue;
      const imagePath = path.join(dir, coverFileName(aspect, version.language));
      const swapped = path.join(dir, `.swap-${file.name}`);
      await swapOpeningCover({
        videoPath,
        imagePath,
        outputPath: swapped,
        width: size.width,
        height: size.height,
        coverSec,
      });
      await rename(swapped, path.join(dir, file.name));
      if (isR2Configured()) await uploadRenderedObject(job.id, file.name, path.join(dir, file.name));
    }
  }

  await prisma.job.update({
    where: { id: job.id },
    data: {
      outputJson: JSON.stringify({
        files: next,
        poster,
        ...(typeof output.coverSec === "number" ? { coverSec: output.coverSec } : {}),
      }),
    },
  });
  return { ok: true as const };
}

function safeName(name: string) {
  return Boolean(name) && !name.includes("/") && !name.includes("..");
}

async function localFile(key: string, directory: string) {
  if (key.startsWith("/") || /^[A-Za-z]:[\\/]/.test(key)) {
    try {
      await stat(key);
      return key;
    } catch {
      return null;
    }
  }
  const name = path.basename(key);
  const dest = path.join(directory, name);
  try {
    await stat(dest);
    return dest;
  } catch {
    // The finished file may live in object storage.
  }
  const bytes = await readStoredObject(key).catch(() => null);
  if (!bytes?.length) return null;
  await writeFile(dest, bytes);
  return dest;
}
