import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { isNarrationStyle, type NarrationStyle } from "@/lib/script/types";
import { previewFileName } from "@/lib/style-preview";
import { jobDir, readStoredObject } from "@/lib/storage";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, "en");
  if (blocked) return blocked;
  if (!user) return new Response("Sign in required", { status: 401 });
  const prisma = getPrisma();
  if (!prisma) return new Response("Database is not configured", { status: 503 });
  const job = await prisma.job.findFirst({ where: { id, userId: user.id } });
  if (!job) return new Response("Not found", { status: 404 });
  const style = new URL(request.url).searchParams.get("style") ?? "";
  if (!isNarrationStyle(style)) return new Response("Unknown style", { status: 404 });
  const bytes = await previewBytes(job.id, job.previewJson, style);
  if (!bytes) return new Response("Preview is not ready", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": "image/png", "cache-control": "private, max-age=3600" },
  });
}

async function previewBytes(jobId: string, previewJson: string | null, style: NarrationStyle) {
  const key = readPreviewKey(previewJson, style) ?? `jobs/${jobId}/${previewFileName(style)}`;
  const stored = await readStoredObject(key).catch(() => null);
  if (stored) return stored;
  try {
    return await readFile(path.join(jobDir(jobId), previewFileName(style)));
  } catch {
    return null;
  }
}

function readPreviewKey(raw: string | null, style: NarrationStyle) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    const key = parsed[style];
    return typeof key === "string" && key.startsWith("jobs/") ? key : null;
  } catch {
    return null;
  }
}
