import { connection } from "next/server";
import { suppressAddress } from "@/lib/outreach/process";
import { getPrisma } from "@/lib/prisma";

async function unsubscribe(token: string) {
  const prisma = getPrisma();
  if (!prisma || token.length < 16) return false;
  const send = await prisma.outreachSend.findUnique({ where: { token } });
  if (!send) return false;
  await suppressAddress(prisma, send.email, "unsubscribed");
  return true;
}

function page(ok: boolean) {
  const title = ok ? "You are unsubscribed" : "This unsubscribe link is not valid";
  const body = ok
    ? "We will not email this address again."
    : "The link may be incomplete. Reply to the email with “no” if you still want to opt out.";
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title><body style="font-family:Georgia,serif;padding:48px;color:#0f172a"><h1 style="font-size:28px">${title}</h1><p>${body}</p></body></html>`;
  return new Response(html, { status: ok ? 200 : 404, headers: { "content-type": "text/html; charset=utf-8" } });
}

export async function GET(request: Request) {
  await connection();
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return page(await unsubscribe(token));
}

export async function POST(request: Request) {
  await connection();
  const url = new URL(request.url);
  let token = url.searchParams.get("token") ?? "";
  if (!token) {
    const form = await request.formData().catch(() => null);
    token = String(form?.get("token") ?? "");
  }
  const ok = await unsubscribe(token);
  if (!ok) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ unsubscribed: true });
}
