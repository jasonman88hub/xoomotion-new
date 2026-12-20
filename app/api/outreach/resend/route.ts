import { connection } from "next/server";
import { verifySvixSignature } from "@/lib/outreach/message";
import { suppressAddress } from "@/lib/outreach/process";
import { suppressionFromResend } from "@/lib/outreach/webhook";
import { readEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";

export async function POST(request: Request) {
  await connection();
  const secret = readEnv("RESEND_WEBHOOK_SECRET");
  const prisma = getPrisma();
  if (!prisma) return Response.json({ error: "Webhook is not configured" }, { status: 503 });
  if (!secret) {
    // Fail closed. A missing RESEND_WEBHOOK_SECRET must not accept unsigned events,
    // and a 503 would make Resend retry forever.
    console.info("[outreach-webhook] rejected: RESEND_WEBHOOK_SECRET is not set");
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.text();
  const ok = verifySvixSignature({
    secret,
    id: request.headers.get("svix-id") ?? "",
    timestamp: request.headers.get("svix-timestamp") ?? "",
    signature: request.headers.get("svix-signature") ?? "",
    body,
  });
  if (!ok) return Response.json({ error: "Invalid signature" }, { status: 401 });
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const event = suppressionFromResend(payload);
  if (!event) return Response.json({ received: true, ignored: true });
  const emails = new Set(event.emails.map((email) => email.trim().toLowerCase()));
  if (event.emailId) {
    const send = await prisma.outreachSend.findFirst({ where: { providerId: event.emailId } });
    if (send) {
      emails.add(send.email);
      await prisma.outreachSend.update({ where: { id: send.id }, data: { status: event.reason } });
    }
  }
  for (const email of emails) await suppressAddress(prisma, email, event.reason);
  return Response.json({ received: true });
}
