import { scriptFitsLimit } from "@/lib/duration";
import { recordEvent } from "@/lib/events";
import path from "node:path";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { draftAllStyles } from "@/lib/script/provider";
import {
  isNarrationStyle,
  narrationStyles,
  storedScriptSchema,
  type NarrationStyle,
  type StoredScript,
  type VideoLanguage,
} from "@/lib/script/types";
import { loadPreviewBase, previewFileName, renderStylePreview } from "@/lib/style-preview";
import { allocateCredits, creditBalances, DEFAULT_STYLE, requiredTier } from "@/lib/tiers";
import { contentTypeFor, outputObjectKey, putStoredObject } from "@/lib/storage";
import { variantsFromSlides, type SlideDraft } from "@/lib/sources/script";

const styleNames: Record<NarrationStyle, string> = {
  professional: "Professional",
  friendly: "Friendly",
  storytelling: "Storytelling",
};

const variantsSchema = z.object({
  professional: storedScriptSchema,
  friendly: storedScriptSchema,
  storytelling: storedScriptSchema,
});

export async function createDraftJob(input: {
  userId: string;
  sourceType: "url" | "upload";
  sourceUrl?: string;
  filename?: string;
  fileBytes?: Buffer;
  languages: VideoLanguage[];
  voice?: string;
  musicId?: string | null;
  uiLocale?: string;
  outline: { url: string; title: string; description: string; headings: string[] };
  slideCount?: number;
  slides?: SlideDraft[];
  /** Word documents use the website script (headings), not slide frames. */
  scriptSource?: "url" | "upload";
}) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  const variants =
    input.slides && input.slides.length > 0
      ? variantsFromSlides({
          slides: input.slides,
          languages: input.languages,
          title: input.outline.title || input.slides[0]?.title || "Untitled",
        })
      : await draftAllStyles({
          sourceType: input.scriptSource ?? input.sourceType,
          languages: input.languages,
          outline: input.outline,
          slideCount: input.slideCount,
        });
  const job = await prisma.job.create({
    data: {
      userId: input.userId,
      title: variants.professional.versions[0]?.title || input.outline.title || "Untitled",
      sourceType: input.sourceType,
      sourceUrl: input.sourceUrl,
      languages: JSON.stringify(input.languages),
      voice: input.voice,
      musicId: input.musicId ?? "tech",
      uiLocale: input.uiLocale ?? "en",
      status: "script_ready",
      scriptJson: JSON.stringify(variants.professional),
      variantsJson: JSON.stringify(variants),
    },
  });
  const previewJson = await writeStylePreviews(job.id, variants);
  const sourceFile =
    input.fileBytes && input.filename ? await storeDeck(job.id, input.filename, input.fileBytes) : undefined;
  if (previewJson || sourceFile) {
    await prisma.job.update({
      where: { id: job.id },
      data: {
        ...(previewJson ? { previewJson } : {}),
        ...(sourceFile ? { sourceFile } : {}),
      },
    });
  }
  return job;
}

export function readStoredScript(raw: string | null): StoredScript | null {
  if (!raw) return null;
  const parsed = storedScriptSchema.safeParse(JSON.parse(raw));
  return parsed.success ? parsed.data : null;
}

export async function saveScript(jobId: string, userId: string, script: StoredScript) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  const job = await prisma.job.findFirst({ where: { id: jobId, userId } });
  if (!job) return null;
  if (job.status === "rendering" || job.status === "queued") return job;
  return prisma.job.update({
    where: { id: job.id },
    data: {
      scriptJson: JSON.stringify(script),
      title: script.versions[0]?.title || job.title,
      status: "script_ready",
      error: null,
    },
  });
}

export function readStyleVariants(raw: string | null) {
  if (!raw) return null;
  const parsed = variantsSchema.safeParse(JSON.parse(raw));
  return parsed.success ? parsed.data : null;
}

export async function purchaseStyles(jobId: string, userId: string, requested: string[]) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  const styles = [...new Set(requested.filter(isNarrationStyle))];
  if (styles.length < 1 || styles.length > narrationStyles.length) {
    return { ok: false as const, reason: "styles" as const };
  }
  return prisma.$transaction(async (tx) => {
    const job = await tx.job.findFirst({ where: { id: jobId, userId } });
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!job || !user || job.status !== "choosing") return { ok: false as const, reason: "missing" as const };
    if (user.disabled) return { ok: false as const, reason: "disabled" as const };
    if (!user.emailVerified) return { ok: false as const, reason: "verify" as const };
    const variants = readStyleVariants(job.variantsJson);
    if (!variants) return { ok: false as const, reason: "script" as const };
    if (styles.some((style) => !scriptFitsLimit(variants[style]).ok)) {
      return { ok: false as const, reason: "length" as const };
    }
    const balances = await creditBalances(tx, userId, user.credits);
    const music = job.musicId ?? "tech";
    if (balances.pack6 < 1 && balances.pack3 < 1 && styles.some((style) => style !== DEFAULT_STYLE)) {
      return { ok: false as const, reason: "tier" as const };
    }
    if (music !== "tech" && balances.pack6 < 1) return { ok: false as const, reason: "tier" as const };
    const allocation = allocateCredits(
      balances,
      styles.map((style) => requiredTier(style, music)),
    );
    if (!allocation.ok) return { ok: false as const, reason: "credits" as const };
    await tx.user.update({
      where: { id: userId },
      data: { credits: { decrement: styles.length } },
    });
    const ids: string[] = [];
    for (const [index, style] of styles.entries()) {
      const script = variants[style];
      const data = {
        title: `${job.title} · ${styleNames[style]}`,
        style,
        scriptJson: JSON.stringify(script),
        variantsJson: null,
        status: "queued",
        creditCharged: true,
        progress: 0,
        error: null,
      };
      const saved =
        index === 0
          ? await tx.job.update({ where: { id: job.id }, data })
          : await tx.job.create({
              data: {
                userId,
                sourceType: job.sourceType,
                sourceUrl: job.sourceUrl,
                sourceFile: job.sourceFile,
                languages: job.languages,
                voice: job.voice,
                musicId: job.musicId,
                uiLocale: job.uiLocale,
                ...data,
              },
            });
      ids.push(saved.id);
      await tx.creditLedger.create({
        data: { userId, delta: -1, tier: allocation.spent[index], reason: "render", jobId: saved.id },
      });
    }
    await recordEvent({ type: "render", userId, jobId: ids[0], meta: { count: styles.length } });
    return { ok: true as const, ids, count: styles.length };
  });
}

export async function queueRender(jobId: string, userId: string) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  return prisma.$transaction(async (tx) => {
    const job = await tx.job.findFirst({ where: { id: jobId, userId } });
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!job || !user) return { ok: false as const, reason: "missing" as const };
    if (user.disabled) return { ok: false as const, reason: "disabled" as const };
    if (!user.emailVerified) return { ok: false as const, reason: "verify" as const };
    if (!job.scriptJson) return { ok: false as const, reason: "script" as const };
    const stored = readStoredScript(job.scriptJson);
    if (!stored || !scriptFitsLimit(stored).ok) {
      return { ok: false as const, reason: "length" as const };
    }
    if (job.status === "queued" || job.status === "rendering") {
      return { ok: true as const, job };
    }
    const balances = await creditBalances(tx, userId, user.credits);
    const allocation = allocateCredits(balances, [requiredTier(job.style ?? DEFAULT_STYLE, job.musicId)]);
    if (!allocation.ok) return { ok: false as const, reason: "credits" as const };
    await tx.user.update({
      where: { id: userId },
      data: { credits: { decrement: 1 } },
    });
    await tx.creditLedger.create({
      data: { userId, delta: -1, tier: allocation.spent[0], reason: "render", jobId },
    });
    const updated = await tx.job.update({
      where: { id: jobId },
      data: { status: "queued", creditCharged: true, error: null, progress: 0 },
    });
    await recordEvent({ type: "render", userId, jobId, meta: { count: 1 } });
    return { ok: true as const, job: updated };
  });
}

export async function refundRenderCredit(jobId: string) {
  const prisma = getPrisma();
  if (!prisma) return;
  await prisma.$transaction(async (tx) => {
    const job = await tx.job.findUnique({ where: { id: jobId } });
    if (!job?.creditCharged) return;
    await tx.user.update({
      where: { id: job.userId },
      data: { credits: { increment: 1 } },
    });
    const spent = await tx.creditLedger.findFirst({
      where: { jobId, delta: { lt: 0 } },
      orderBy: { createdAt: "desc" },
    });
    await tx.creditLedger.create({
      data: { userId: job.userId, delta: 1, tier: spent?.tier ?? "pack1", reason: "render_failed", jobId },
    });
    await tx.job.update({ where: { id: jobId }, data: { creditCharged: false } });
    await recordEvent({ type: "refund", userId: job.userId, jobId, meta: { reason: "render_failed" } });
  });
}

async function writeStylePreviews(jobId: string, variants: Record<NarrationStyle, StoredScript>) {
  const base = await loadPreviewBase();
  const keys: Record<string, string> = {};
  await Promise.all(
    narrationStyles.map(async (style) => {
      const caption = variants[style].versions[0]?.scenes[0]?.caption || styleNames[style];
      const png = await renderStylePreview(style, caption, base);
      const name = previewFileName(style);
      const key = outputObjectKey(jobId, name);
      await putStoredObject(key, png, "image/png");
      keys[style] = key;
    }),
  );
  return JSON.stringify(keys);
}

async function storeDeck(jobId: string, filename: string, bytes: Buffer) {
  const name = safeName(filename);
  const key = outputObjectKey(jobId, name);
  await putStoredObject(key, bytes, contentTypeFor(name));
  return key;
}

function safeName(filename: string) {
  const base = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.length > 0 ? base : "upload.bin";
}
