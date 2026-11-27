import { connection } from "next/server";
import { clientIp, consumeRate } from "@/lib/account-access";
import { isLocale } from "@/lib/locales";
import { clip, INQUIRY_IP_LIMIT, INQUIRY_WINDOW_MS, inquiryIssue, isInquiryTopic, normalizeEmail, pagePath } from "@/lib/support/inquiry";
import { createInquiry } from "@/lib/support/store";

export async function POST(request: Request) {
  await connection();
  const allowed = await consumeRate(`support:inquiry:${clientIp((name) => request.headers.get(name))}`, INQUIRY_IP_LIMIT, INQUIRY_WINDOW_MS);
  if (!allowed) return Response.json({ error: "rate" }, { status: 429 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const input = {
    name: String(body?.name ?? ""),
    email: String(body?.email ?? ""),
    company: String(body?.company ?? ""),
    topic: String(body?.topic ?? ""),
    message: String(body?.message ?? ""),
    locale: String(body?.locale ?? ""),
    honeypot: String(body?.fax ?? ""),
  };
  const issue = inquiryIssue(input);
  if (issue === "honeypot") return Response.json({ ok: true, ignored: true });
  if (issue) return Response.json({ error: issue === "email" ? "email" : issue === "long" ? "long" : "required" }, { status: 400 });
  if (!isLocale(input.locale) || !isInquiryTopic(input.topic)) {
    return Response.json({ error: "required" }, { status: 400 });
  }
  try {
    const row = await createInquiry({
      name: clip(input.name, 80),
      email: normalizeEmail(input.email),
      company: clip(input.company, 120),
      topic: input.topic,
      message: input.message.trim(),
      locale: input.locale,
      page: pagePath(String(body?.page ?? "")),
      conversationId: typeof body?.conversationId === "string" && body.conversationId ? body.conversationId : undefined,
    });
    return Response.json({ ok: true, reference: row.reference });
  } catch {
    return Response.json({ error: "config" }, { status: 503 });
  }
}
