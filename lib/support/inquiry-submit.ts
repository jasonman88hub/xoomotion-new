import { isLocale, type Locale } from "@/lib/locales";
import { notifyAdminInquiry, type AdminMailSender } from "@/lib/admin-notify";
import {
  clip,
  inquiryIssue,
  isInquiryTopic,
  normalizeEmail,
  pagePath,
  type InquiryTopic,
} from "@/lib/support/inquiry";

export type SavedInquiryRow = {
  id: string;
  reference: string;
  createdAt: Date;
  name: string;
  email: string;
  company: string;
  topic: string;
  message: string;
  locale: string;
  page: string;
  conversationId: string | null;
};

export type InquirySave = {
  name: string;
  email: string;
  company: string;
  topic: InquiryTopic;
  message: string;
  locale: Locale;
  page: string;
  conversationId?: string;
};

export async function acceptInquiry(
  body: Record<string, unknown> | null,
  context: { rateOk: boolean },
  deps: {
    save: (row: InquirySave) => Promise<SavedInquiryRow>;
    notify?: (row: SavedInquiryRow) => Promise<boolean>;
    send?: AdminMailSender;
  },
): Promise<{ status: number; body: { ok: true; ignored?: true; reference?: string } | { error: string } }> {
  if (!context.rateOk) return { status: 429, body: { error: "rate" } };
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
  if (issue === "honeypot") return { status: 200, body: { ok: true, ignored: true } };
  if (issue) return { status: 400, body: { error: issue === "email" ? "email" : issue === "long" ? "long" : "required" } };
  if (!isLocale(input.locale) || !isInquiryTopic(input.topic)) {
    return { status: 400, body: { error: "required" } };
  }
  let saved: SavedInquiryRow;
  try {
    saved = await deps.save({
      name: clip(input.name, 80),
      email: normalizeEmail(input.email),
      company: clip(input.company, 120),
      topic: input.topic,
      message: input.message.trim(),
      locale: input.locale,
      page: pagePath(String(body?.page ?? "")),
      conversationId: typeof body?.conversationId === "string" && body.conversationId ? body.conversationId : undefined,
    });
  } catch {
    return { status: 503, body: { error: "config" } };
  }
  try {
    if (deps.notify) await deps.notify(saved);
    else {
      await notifyAdminInquiry(
        {
          source: "inquiry",
          name: saved.name,
          email: saved.email,
          company: saved.company,
          topic: saved.topic,
          message: saved.message,
          locale: saved.locale,
          page: saved.page,
          reference: saved.reference,
          conversationId: saved.conversationId ?? undefined,
          createdAt: saved.createdAt,
        },
        { send: deps.send },
      );
    }
  } catch (error) {
    console.error("inquiry admin notify failed", error instanceof Error ? error.message : "error");
  }
  return { status: 200, body: { ok: true, reference: saved.reference } };
}
