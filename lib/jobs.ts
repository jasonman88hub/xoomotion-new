import { durationBand, estimateScriptSeconds, scriptFitsLimit } from "@/lib/duration";
import { planRenderCharge, storedScriptMax } from "@/lib/long-video";
import { recordEvent } from "@/lib/events";
import { planRenderRefund } from "@/lib/render-refund";
import path from "node:path";
import { z } from "zod";
import type { Prisma, PrismaClient } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { draftAllStyles } from "@/lib/script/provider";
import { sourceText } from "@/lib/script/copy-type";
import { generatorSupport } from "@/lib/script/pipeline";
import {
  isNarrationStyle,
  isVideoLanguage,
  narrationStyles,
  storedScriptSchema,
  type NarrationStyle,
  type PageOutline,
  type StoredScript,
  type VideoLanguage,
} from "@/lib/script/types";
import { loadPreviewBase, previewFileName, renderStylePreview } from "@/lib/style-preview";
import { maxVideoSeconds } from "@/lib/pricing";
import { musicTier } from "@/lib/music";
import { pairForRender } from "@/lib/pair";
import { scriptInLanguage } from "@/lib/script/translate";
import { allocateCredits, accessFromBalances, creditBalances, DEFAULT_STYLE, highestTier, languageAllowed, languageTier, primaryJobLanguage, requiredTier } from "@/lib/tiers";
import { writeCoverMeta, type CapturedBrand } from "@/lib/cover";
import { contentTypeFor, outputObjectKey, putStoredObject } from "@/lib/storage";
import type { SlideDraft } from "@/lib/sources/script";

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

/**
 * Serialises every credit spend for one user. Postgres runs Prisma interactive
 * transactions at READ COMMITTED, so two requests could both read a balance of 1
 * and both spend it. Taking the user row lock first makes the second request wait
 * and then read the ledger the first one committed.
 */
async function lockUserForSpend(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}

async function spendTransaction<T>(
  prisma: PrismaClient,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T | { ok: false; reason: "credits" }> {
  try {
    return await prisma.$transaction(fn, { maxWait: 10000, timeout: 20000 });
  } catch (error) {
    if (error instanceof CreditSpendError) return { ok: false as const, reason: "credits" as const };
    throw error;
  }
}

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
  maxSeconds?: number;
  targetSeconds?: number | null;
  internal?: boolean;
  aspect?: string;
  style?: NarrationStyle;
}) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  const slideCapture = input.slides?.flatMap((slide) =>
    [slide.title, ...slide.body, slide.notes].map((line) => line.trim()).filter(Boolean),
  );
  const outline: PageOutline = {
    ...input.outline,
    ...(slideCapture && slideCapture.length > 0 ? { capture: slideCapture, headings: input.outline.headings.length > 0 ? input.outline.headings : slideCapture } : {}),
  };
  const variants = await draftAllStyles({
    sourceType: input.scriptSource ?? input.sourceType,
    languages: input.languages,
    outline,
    slideCount: input.slideCount ?? input.slides?.length,
    maxSeconds: input.maxSeconds,
  });
  if (input.slides && input.slides.length > 0) {
    const slideCount = input.slides.length;
    for (const style of narrationStyles) {
      const stored = variants[style];
      stored.versions = stored.versions.map((version) => ({
        ...version,
        scenes: version.scenes.map((scene, index) => ({
          ...scene,
          slideIndex: Math.min(index, slideCount - 1),
        })),
      }));
    }
  }
  const job = await prisma.job.create({
    data: {
      userId: input.userId,
      title: variants.professional.versions[0]?.title || input.outline.title || "Untitled",
      sourceType: input.sourceType,
      sourceUrl: input.sourceUrl,
      languages: JSON.stringify(input.languages),
      voice: input.voice,
      musicId: input.musicId ?? "tech",
      aspect: input.aspect ?? "both",
      uiLocale: input.uiLocale ?? "en",
      style: input.style && input.style !== "professional" ? input.style : "professional",
      targetSeconds: input.targetSeconds ?? null,
      internal: input.internal ?? false,
      status: "script_ready",
      scriptJson: JSON.stringify(variants[input.style ?? "professional"]),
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

/** A website the plain fetch could not read. The worker fills the script with Chromium. */
export async function createBrowsingJob(input: {
  userId: string;
  sourceUrl: string;
  languages: VideoLanguage[];
  voice?: string;
  musicId?: string | null;
  uiLocale?: string;
  aspect?: string;
  style?: NarrationStyle;
  targetSeconds?: number | null;
  internal?: boolean;
}) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  return prisma.job.create({
    data: {
      userId: input.userId,
      title: new URL(input.sourceUrl).hostname,
      sourceType: "url",
      sourceUrl: input.sourceUrl,
      languages: JSON.stringify(input.languages),
      voice: input.voice,
      musicId: input.musicId ?? "tech",
      aspect: input.aspect ?? "both",
      uiLocale: input.uiLocale ?? "en",
      style: input.style ?? "professional",
      targetSeconds: input.targetSeconds ?? null,
      internal: input.internal ?? false,
      status: "browsing",
      progress: 0,
    },
  });
}

/** Writes the script for a job the worker has claimed (`reading`). A second worker loses the update. */
export async function completeBrowsingJob(
  jobId: string,
  outline: PageOutline,
  screenshots: Buffer[] = [],
  brand: CapturedBrand | null = null,
) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job || job.status !== "reading") return null;
  const languages = storedLanguages(job.languages);
  const owner = await prisma.user.findUnique({ where: { id: job.userId } });
  const balances = owner ? await creditBalances(prisma, owner.id, owner.credits) : null;
  const tierMax = maxVideoSeconds(balances ? highestTier(balances) : "pack1");
  const length = storedScriptMax({
    role: owner?.role ?? "customer",
    grantMinutes: owner?.longVideoMinutes,
    tierMaxSeconds: tierMax,
    targetSeconds: job.targetSeconds,
  });
  const maxSeconds = length.ok ? length.maxSeconds : tierMax;
  const language = primaryJobLanguage(job.languages);
  const check = generatorSupport(outline, language, maxSeconds);
  if (!check.enough) {
    await prisma.job.updateMany({
      where: { id: job.id, status: "reading" },
      data: { status: "failed", error: `thin:${Math.round(check.seconds)}:${check.floor}`, progress: 0 },
    });
    return null;
  }
  const variants = await draftAllStyles({
    sourceType: "url",
    languages,
    outline,
    maxSeconds,
  });
  const previewJson = await writeStylePreviews(job.id, variants);
  const previews = JSON.parse(previewJson) as Record<string, string | string[]>;
  const pages: string[] = [];
  for (const [index, screenshot] of screenshots.entries()) {
    if (!screenshot.length) continue;
    const key = outputObjectKey(job.id, `page-${index + 1}.png`);
    await putStoredObject(key, screenshot, "image/png");
    pages.push(key);
  }
  if (pages[0]) previews.page = pages[0];
  if (pages.length > 0) previews.pages = pages;
  let previewJsonOut = JSON.stringify(previews);
  if (brand?.logo?.length) {
    const key = outputObjectKey(job.id, "source-logo.png");
    await putStoredObject(key, brand.logo, "image/png");
    previewJsonOut = writeCoverMeta(previewJsonOut, { sourceLogo: key });
  }
  previewJsonOut = writeCoverMeta(previewJsonOut, {
    ...(brand?.color ? { brandColor: brand.color } : {}),
    ...(brand?.name ? { brandName: brand.name } : {}),
    ...(brand?.domain ? { coverDomain: brand.domain } : {}),
  });
  const saved = await prisma.job.updateMany({
    where: { id: job.id, status: "reading" },
    data: {
      title: variants.professional.versions[0]?.title || outline.title || job.title,
      status: "script_ready",
      targetSeconds: length.ok ? length.targetSeconds : null,
      internal: length.ok ? length.internal : false,
      scriptJson: JSON.stringify({ ...variants.professional, sourceText: sourceText(outline) }),
      variantsJson: JSON.stringify(variants),
      previewJson: previewJsonOut,
      progress: 0,
      error: null,
    },
  });
  return saved.count === 1 ? job.id : null;
}

function storedLanguages(raw: string): VideoLanguage[] {
  try {
    const values: unknown = JSON.parse(raw);
    if (!Array.isArray(values)) return ["en"];
    const languages = values.filter(isVideoLanguage);
    return languages.length > 0 ? languages : ["en"];
  } catch {
    return ["en"];
  }
}

export function readStoredScript(raw: string | null): StoredScript | null {
  if (!raw) return null;
  const parsed = storedScriptSchema.safeParse(JSON.parse(raw));
  return parsed.success ? parsed.data : null;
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
  return spendTransaction(prisma, async (tx) => {
    await lockUserForSpend(tx, userId);
    const job = await tx.job.findFirst({ where: { id: jobId, userId } });
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!job || !user || job.status !== "choosing") return { ok: false as const, reason: "missing" as const };
    if (user.disabled) return { ok: false as const, reason: "disabled" as const };
    if (!user.emailVerified) return { ok: false as const, reason: "verify" as const };
    const variants = readStyleVariants(job.variantsJson);
    if (!variants) return { ok: false as const, reason: "script" as const };
    const balances = await creditBalances(tx, userId, user.credits);
    const music = job.musicId ?? "tech";
    const language = primaryJobLanguage(job.languages);
    const tierMax = maxVideoSeconds(highestTier(balances) ?? "pack1");
    const charges = [];
    for (const style of styles) {
      const script = variants[style];
      const feature = requiredTier(style, music, language);
      const charge = planRenderCharge({
        role: user.role,
        grantMinutes: user.longVideoMinutes,
        tierMaxSeconds: tierMax,
        scriptSeconds: estimateScriptSeconds(script),
        featureTier: feature,
        targetSeconds: job.targetSeconds,
      });
      if (charge.action === "reject") return { ok: false as const, reason: "length" as const };
      const expanded = job.targetSeconds != null && job.targetSeconds > durationBand(tierMax).allowedMax;
      const fitMax =
        charge.action === "free" || expanded
          ? job.targetSeconds && job.targetSeconds > 120
            ? job.targetSeconds
            : 90
          : maxVideoSeconds(charge.tier);
      if (!scriptFitsLimit(script, fitMax).ok) return { ok: false as const, reason: "length" as const };
      charges.push(charge);
    }
    const free = charges.every((charge) => charge.action === "free");
    if (!free) {
      if (balances.pack6 < 1 && balances.pack3 < 1 && styles.some((style) => style !== DEFAULT_STYLE)) {
        return { ok: false as const, reason: "tier" as const };
      }
      const minimumLanguage = languageTier(language);
      if (minimumLanguage === "pack6" && balances.pack6 < 1) return { ok: false as const, reason: "tier" as const };
      if (minimumLanguage === "pack3" && balances.pack6 < 1 && balances.pack3 < 1) {
        return { ok: false as const, reason: "tier" as const };
      }
      const neededMusic = musicTier(music);
      if (neededMusic === "pack6" && balances.pack6 < 1) return { ok: false as const, reason: "tier" as const };
      if (neededMusic === "pack3" && balances.pack6 < 1 && balances.pack3 < 1) {
        return { ok: false as const, reason: "tier" as const };
      }
    }
    const requirements: Array<"pack1" | "pack3" | "pack6"> = charges.map((charge) =>
      charge.action === "spend" ? charge.tier : "pack1",
    );
    const allocation = free ? { ok: true as const, spent: [] as Array<"pack1" | "pack3" | "pack6"> } : allocateCredits(balances, requirements);
    if (!allocation.ok) return { ok: false as const, reason: "credits" as const };
    const claimed = await tx.job.updateMany({
      where: { id: job.id, userId, status: "choosing" },
      data: { status: "queued" },
    });
    if (claimed.count !== 1) return { ok: false as const, reason: "missing" as const };
    if (!free) {
      const spent = await tx.user.updateMany({
        where: { id: userId, credits: { gte: styles.length } },
        data: { credits: { decrement: styles.length } },
      });
      if (spent.count !== 1) throw new CreditSpendError();
    }
    const ids: string[] = [];
    for (const [index, style] of styles.entries()) {
      const script = variants[style];
      const data = {
        title: `${job.title} · ${styleNames[style]}`,
        style,
        scriptJson: JSON.stringify(script),
        variantsJson: null,
        status: "queued",
        creditCharged: !free,
        internal: free ? true : job.internal,
        targetSeconds: job.targetSeconds,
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
                previewJson: job.previewJson,
                languages: job.languages,
                voice: job.voice,
                musicId: job.musicId,
                aspect: job.aspect,
                uiLocale: job.uiLocale,
                ...data,
              },
            });
      ids.push(saved.id);
      if (!free) {
        await tx.creditLedger.create({
          data: { userId, delta: -1, tier: allocation.spent[index], reason: "render", jobId: saved.id },
        });
      }
    }
    await recordEvent({ type: "render", userId, jobId: ids[0], meta: { count: styles.length } });
    return { ok: true as const, ids, count: styles.length };
  });
}

export async function applyJobLanguage(jobId: string, userId: string, language: VideoLanguage) {
  const prisma = getPrisma();
  if (!prisma) return { ok: false as const, reason: "missing" as const };
  const job = await prisma.job.findFirst({ where: { id: jobId, userId } });
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!job?.scriptJson || !user) return { ok: false as const, reason: "missing" as const };
  const access = accessFromBalances(await creditBalances(prisma, userId, user.credits));
  if (!languageAllowed(language, access.languages)) return { ok: false as const, reason: "language" as const };
  const stored = readStoredScript(job.scriptJson);
  if (!stored) return { ok: false as const, reason: "script" as const };
  const next = await scriptInLanguage(stored, language);
  await prisma.job.update({
    where: { id: job.id },
    data: { languages: JSON.stringify([language]), scriptJson: JSON.stringify(next) },
  });
  return { ok: true as const, narration: next.versions[0]?.scenes.map((scene) => scene.narration).join(" ") ?? "" };
}

export async function queueRender(
  jobId: string,
  userId: string,
  options?: { music?: string | null; voice?: string | null; burnCaptions?: boolean },
) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  return spendTransaction(prisma, async (tx) => {
    await lockUserForSpend(tx, userId);
    const job = await tx.job.findFirst({ where: { id: jobId, userId } });
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!job || !user) return { ok: false as const, reason: "missing" as const };
    if (user.disabled) return { ok: false as const, reason: "disabled" as const };
    if (!user.emailVerified) return { ok: false as const, reason: "verify" as const };
    if (!job.scriptJson) return { ok: false as const, reason: "script" as const };
    const balances = await creditBalances(tx, userId, user.credits);
    let musicId = job.musicId;
    let voice = job.voice;
    let burnCaptions = job.burnCaptions;
    if (options) {
      const paired = pairForRender({
        music: options.music,
        voice: options.voice,
        captions: options.burnCaptions !== false,
        tier: highestTier(balances) ?? "pack1",
        seed: job.id,
      });
      if (!paired.ok) return { ok: false as const, reason: paired.reason };
      musicId = paired.musicId;
      voice = paired.voice;
      burnCaptions = paired.burnCaptions;
    }
    const stored = readStoredScript(job.scriptJson);
    const seconds = stored ? estimateScriptSeconds(stored) : 0;
    const feature = requiredTier(job.style ?? DEFAULT_STYLE, musicId, primaryJobLanguage(job.languages));
    const tierMax = maxVideoSeconds(highestTier(balances) ?? "pack1");
    const charge = stored
      ? planRenderCharge({
          role: user.role,
          grantMinutes: user.longVideoMinutes,
          tierMaxSeconds: tierMax,
          scriptSeconds: seconds,
          featureTier: feature,
          targetSeconds: job.targetSeconds,
        })
      : ({ action: "reject", reason: "length" } as const);
    if (charge.action === "reject" || !stored) return { ok: false as const, reason: "length" as const };
    const expanded = job.targetSeconds != null && job.targetSeconds > durationBand(tierMax).allowedMax;
    const fitMax =
      charge.action === "free" || expanded
        ? job.targetSeconds && job.targetSeconds > 120
          ? job.targetSeconds
          : 90
        : maxVideoSeconds(charge.tier);
    if (!scriptFitsLimit(stored, fitMax).ok) return { ok: false as const, reason: "length" as const };
    if (job.status === "queued" || job.status === "rendering") {
      return { ok: true as const, job };
    }
    if (charge.action === "free") {
      const claimed = await tx.job.updateMany({
        where: { id: jobId, userId, status: job.status },
        data: {
          status: "queued",
          creditCharged: false,
          internal: true,
          error: null,
          progress: 0,
          musicId,
          voice,
          burnCaptions,
        },
      });
      if (claimed.count !== 1) return { ok: false as const, reason: "missing" as const };
      const updated = await tx.job.findUniqueOrThrow({ where: { id: jobId } });
      await recordEvent({ type: "render", userId, jobId, meta: { count: 1, internal: true } });
      return { ok: true as const, job: updated };
    }
    if ((job.status === "done" || job.status === "failed") && !job.freeRegenUsed) {
      const spent = await tx.creditLedger.findFirst({
        where: { jobId, reason: "render", delta: { lt: 0 } },
        orderBy: { createdAt: "desc" },
      });
      if (spent?.tier === "pack3" || spent?.tier === "pack6") {
        const claimed = await tx.job.updateMany({
          where: { id: jobId, userId, freeRegenUsed: false, status: job.status },
          data: { status: "queued", freeRegenUsed: true, regenPending: true, error: null, progress: 0, musicId, voice, burnCaptions },
        });
        if (claimed.count !== 1) return { ok: false as const, reason: "missing" as const };
        const updated = await tx.job.findUniqueOrThrow({ where: { id: jobId } });
        await recordEvent({ type: "render", userId, jobId, meta: { regen: true } });
        return { ok: true as const, job: updated };
      }
      // A finished $9.90 video has no free retry. A failed video already returned its
      // credit, so the button on the job page spends one credit and queues again.
      if (job.status === "done") return { ok: false as const, reason: "tier" as const };
    }
    const allocation = allocateCredits(balances, [charge.tier]);
    if (!allocation.ok) return { ok: false as const, reason: "credits" as const };
    const claimed = await tx.job.updateMany({
      where: { id: jobId, userId, status: job.status },
      data: { status: "queued", creditCharged: true, error: null, progress: 0, musicId, voice, burnCaptions },
    });
    if (claimed.count !== 1) return { ok: false as const, reason: "missing" as const };
    const spent = await tx.user.updateMany({
      where: { id: userId, credits: { gte: 1 } },
      data: { credits: { decrement: 1 } },
    });
    if (spent.count !== 1) throw new CreditSpendError();
    await tx.creditLedger.create({
      data: { userId, delta: -1, tier: charge.tier, reason: "render", jobId },
    });
    const updated = await tx.job.findUniqueOrThrow({ where: { id: jobId } });
    await recordEvent({ type: "render", userId, jobId, meta: { count: 1 } });
    return { ok: true as const, job: updated };
  });
}

export async function refundRenderCredit(jobId: string) {
  const prisma = getPrisma();
  if (!prisma) return false;
  return prisma.$transaction(async (tx) => {
    const job = await tx.job.findUnique({ where: { id: jobId } });
    if (!job?.creditCharged) return false;
    if (job.regenPending) {
      await tx.job.updateMany({ where: { id: jobId, regenPending: true }, data: { regenPending: false } });
      return false;
    }
    const ledger = await tx.creditLedger.findMany({
      where: { jobId },
      orderBy: { createdAt: "asc" },
      select: { delta: true, reason: true, tier: true },
    });
    const plan = planRenderRefund({ creditCharged: true, regenPending: false, ledger });
    // Flip the flag first so a worker failure and an admin cancel cannot both refund.
    const flipped = await tx.job.updateMany({ where: { id: jobId, creditCharged: true }, data: { creditCharged: false } });
    if (flipped.count !== 1) return false;
    if (plan.action !== "refund") return false;
    await tx.user.update({
      where: { id: job.userId },
      data: { credits: { increment: 1 } },
    });
    await tx.creditLedger.create({
      data: { userId: job.userId, delta: 1, tier: plan.tier, reason: "render_failed", jobId },
    });
    await recordEvent({ type: "refund", userId: job.userId, jobId, meta: { reason: "render_failed" } });
    return true;
  });
}

/** Thrown inside a spend transaction so it rolls back; callers see reason "credits". */
export class CreditSpendError extends Error {
  constructor() {
    super("Not enough credits");
  }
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
