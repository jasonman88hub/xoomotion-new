import { readFile } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { isNarrationStyle } from "@/lib/script/types";
import { previewFileName } from "@/lib/style-preview";
import { jobDir } from "@/lib/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const user = await currentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  const prisma = getPrisma();
  if (!prisma) return new Response("Database is not configured", { status: 503 });
  const job = await prisma.job.findFirst({ where: { id, userId: user.id } });
  if (!job) return new Response("Not found", { status: 404 });
  const style = new URL(request.url).searchParams.get("style") ?? "";
  if (!isNarrationStyle(style)) return new Response("Unknown style", { status: 404 });
  const file = path.join(jobDir(job.id), previewFileName(style));
  try {
    const bytes = await readFile(file);
    return new Response(bytes, {
      headers: { "content-type": "image/png", "cache-control": "private, max-age=3600" },
    });
  } catch {
    return new Response("Preview is not ready", { status: 404 });
  }
}
