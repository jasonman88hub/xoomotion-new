import { scriptFitsLimit } from "@/lib/duration";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getPrisma } from "@/lib/prisma";
import { draftStoredScript } from "@/lib/script/provider";
import { storedScriptSchema, type StoredScript, type VideoLanguage } from "@/lib/script/types";
import { jobDir } from "@/lib/storage";

export async function createDraftJob(input: {
  userId: string;
  sourceType: "url" | "upload";
  sourceUrl?: string;
  filename?: string;
  fileBytes?: Buffer;
  languages: VideoLanguage[];
  outline: { url: string; title: string; description: string; headings: string[] };
  slideCount?: number;
}) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  const script = await draftStoredScript({
    sourceType: input.sourceType,
    languages: input.languages,
    outline: input.outline,
    slideCount: input.slideCount,
  });
  const job = await prisma.job.create({
    data: {
      userId: input.userId,
      title: script.versions[0]?.title || input.outline.title || "Untitled",
      sourceType: input.sourceType,
      sourceUrl: input.sourceUrl,
      languages: JSON.stringify(input.languages),
      status: "script_ready",
      scriptJson: JSON.stringify(script),
    },
  });
  if (input.fileBytes && input.filename) {
    const dir = jobDir(job.id);
    await mkdir(dir, { recursive: true });
    const stored = path.join(dir, safeName(input.filename));
    await writeFile(stored, input.fileBytes);
    await prisma.job.update({ where: { id: job.id }, data: { sourceFile: stored } });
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

export async function queueRender(jobId: string, userId: string) {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  return prisma.$transaction(async (tx) => {
    const job = await tx.job.findFirst({ where: { id: jobId, userId } });
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!job || !user) return { ok: false as const, reason: "missing" as const };
    if (!job.scriptJson) return { ok: false as const, reason: "script" as const };
    const stored = readStoredScript(job.scriptJson);
    if (!stored || !scriptFitsLimit(stored).ok) {
      return { ok: false as const, reason: "length" as const };
    }
    if (job.status === "queued" || job.status === "rendering") {
      return { ok: true as const, job };
    }
    if (user.credits < 1) return { ok: false as const, reason: "credits" as const };
    await tx.user.update({
      where: { id: userId },
      data: { credits: { decrement: 1 } },
    });
    await tx.creditLedger.create({
      data: { userId, delta: -1, reason: "render", jobId },
    });
    const updated = await tx.job.update({
      where: { id: jobId },
      data: { status: "queued", creditCharged: true, error: null, progress: 0 },
    });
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
    await tx.creditLedger.create({
      data: { userId: job.userId, delta: 1, reason: "render_failed", jobId },
    });
    await tx.job.update({ where: { id: jobId }, data: { creditCharged: false } });
  });
}

function safeName(filename: string) {
  const base = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.length > 0 ? base : "upload.bin";
}
