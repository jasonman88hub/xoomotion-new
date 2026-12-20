import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { connection, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { emailLocale } from "@/lib/email-links";
import { absolute } from "@/lib/redirects";
import { recordEvent } from "@/lib/events";
import { isAdmin } from "@/lib/roles";
import { getPrisma } from "@/lib/prisma";
import { contentTypeFor, isR2Configured, jobDir, renderedDownloadUrl } from "@/lib/storage";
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
  const prisma = getPrisma();
  if (!prisma) return new Response("Database is not configured", { status: 503 });
  if (!user) {
    const job = await prisma.job.findUnique({ where: { id }, select: { uiLocale: true } });
    const locale = emailLocale(job?.uiLocale);
    const next = `/${locale}/dashboard/jobs/${id}`;
    return NextResponse.redirect(absolute(`/${locale}/login?next=${encodeURIComponent(next)}`), 303);
  }
  const userId = user.id;
  const job = await prisma.job.findFirst({ where: isAdmin(user) ? { id } : { id, userId } });
  if (!job?.outputJson) return new Response("Not ready", { status: 404 });
  const url = new URL(request.url);
  const name = url.searchParams.get("file") ?? "";
  const outputs = JSON.parse(job.outputJson) as { files?: { name: string }[] };
  const allowed = new Set((outputs.files ?? []).map((file) => file.name));
  if (!allowed.has(name) || name.includes("/") || name.includes("..")) {
    return new Response("Unknown file", { status: 404 });
  }
  const download = url.searchParams.get("download") === "1";
  await recordEvent({ type: "download", userId: user.id, jobId: job.id, meta: { file: name } });
  if (isR2Configured()) {
    const remote = await renderedDownloadUrl(job.id, name, download);
    if (!remote) return new Response("Storage is not available", { status: 503 });
    return NextResponse.redirect(remote, 302);
  }
  const full = path.join(jobDir(job.id), name);
  const info = await stat(full);
  const headers = new Headers({
    "content-type": contentTypeFor(name),
    "accept-ranges": "bytes",
    "content-disposition": `${download ? "attachment" : "inline"}; filename="${name}"`,
  });
  const range = request.headers.get("range");
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = Number(match?.[1] || 0);
    const end = match?.[2] ? Number(match[2]) : info.size - 1;
    headers.set("content-range", `bytes ${start}-${end}/${info.size}`);
    headers.set("content-length", String(end - start + 1));
    const nodeStream = createReadStream(full, { start, end });
    return new Response(Readable.toWeb(nodeStream) as ReadableStream, { status: 206, headers });
  }
  headers.set("content-length", String(info.size));
  const nodeStream = createReadStream(full);
  return new Response(Readable.toWeb(nodeStream) as ReadableStream, { status: 200, headers });
}
