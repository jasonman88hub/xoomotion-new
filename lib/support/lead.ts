import { createHash } from "node:crypto";
import type { SupportCopy } from "@/lib/i18n/support-copy";
import { emailOrigin } from "@/lib/email-links";
import { readEnv } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/locales";
import { CONTACT_EMAIL } from "@/lib/site";
import { COMPANY_MAX, isInquiryTopic, NAME_MAX, pagePath, type InquiryTopic } from "@/lib/support/inquiry";
import { renderLeadConfirmation, renderLeadNotification, type LeadMailFields } from "@/lib/support/lead-mail";

export const LEAD_MESSAGE_MAX = 4000;
export const LEAD_PHONE_MAX = 40;
export const LEAD_UA_MAX = 400;
export const LEAD_WINDOW_MS = 60 * 60 * 1000;
export const LEAD_IP_LIMIT = 8;

export const COOPERATION_TYPES = ["buy", "enterprise", "agency", "api", "media", "other"] as const;
export type CooperationType = (typeof COOPERATION_TYPES)[number];

export const LEAD_STATUSES = ["new", "handled"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type LeadIssue = "honeypot" | "email" | "required" | "long" | "locale" | "cooperation" | "consent" | "topic";

export type LeadDraft = {
  name: string;
  email: string;
  company: string;
  phone: string;
  cooperation: string[];
  topic: string;
  message: string;
  consent: boolean;
  locale: string;
  page: string;
  honeypot: string;
};

export type LeadSave = {
  name: string;
  email: string;
  company: string;
  phone: string;
  cooperation: CooperationType[];
  topic: InquiryTopic;
  message: string;
  consent: true;
  locale: Locale;
  page: string;
  userAgent: string;
  ipHash: string;
};

export type LeadDelivery = {
  kind: "confirm" | "notify";
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo: string;
};

export type SavedLead = { id: string; createdAt: Date; reference: string };

export function isCooperationType(value: string): value is CooperationType {
  return (COOPERATION_TYPES as readonly string[]).includes(value);
}

export function isLeadStatus(value: string): value is LeadStatus {
  return value === "new" || value === "handled";
}

export function topicCopy(copy: SupportCopy, topic: InquiryTopic): string {
  switch (topic) {
    case "pricing":
      return copy.topicPricing;
    case "product":
      return copy.topicProduct;
    case "account":
      return copy.topicAccount;
    case "other":
      return copy.topicOther;
    default: {
      const exhaustive: never = topic;
      return exhaustive;
    }
  }
}

export function topicLabelEn(topic: InquiryTopic): string {
  switch (topic) {
    case "pricing":
      return "Pricing";
    case "product":
      return "Product";
    case "account":
      return "Account";
    case "other":
      return "Something else";
    default: {
      const exhaustive: never = topic;
      return exhaustive;
    }
  }
}

export function cooperationLabelEn(type: CooperationType): string {
  switch (type) {
    case "buy":
      return "Buy videos";
    case "enterprise":
      return "Enterprise bulk or custom videos";
    case "agency":
      return "Agency or reseller partnership";
    case "api":
      return "API or technical integration";
    case "media":
      return "Media or marketing partnership";
    case "other":
      return "Other";
    default: {
      const exhaustive: never = type;
      return exhaustive;
    }
  }
}

export function cooperationCopy(copy: SupportCopy, type: CooperationType): string {
  switch (type) {
    case "buy":
      return copy.coopBuy;
    case "enterprise":
      return copy.coopEnterprise;
    case "agency":
      return copy.coopAgency;
    case "api":
      return copy.coopApi;
    case "media":
      return copy.coopMedia;
    case "other":
      return copy.coopOther;
    default: {
      const exhaustive: never = type;
      return exhaustive;
    }
  }
}

export function parseCooperation(raw: string): CooperationType[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is CooperationType => typeof item === "string" && isCooperationType(item));
  } catch {
    return [];
  }
}

/**
 * Used when LEAD_NOTIFY_EMAIL is unset.
 * The public contact address is the fallback, not a personal inbox.
 */
export const DEFAULT_LEAD_NOTIFY_EMAIL = CONTACT_EMAIL;

export function leadNotifyRecipient() {
  const value = readEnv("LEAD_NOTIFY_EMAIL");
  if (value && value.includes("@")) return value;
  return DEFAULT_LEAD_NOTIFY_EMAIL;
}

/** Hash only. The raw address is not stored on the lead. */
export function hashLeadIp(ip: string) {
  const salt = readEnv("LEAD_IP_SALT") ?? "xoomotion-lead";
  return createHash("sha256").update(`${salt}:${ip.slice(0, 80)}`).digest("hex");
}

export function leadSubject(name: string, types: readonly CooperationType[]) {
  const labels = types.map((type) => cooperationLabelEn(type)).join(" / ");
  return `[XOOMOTION 留言] ${oneLine(labels)} - ${oneLine(name)}`;
}

export function leadIssue(input: LeadDraft): LeadIssue | null {
  if (input.honeypot.trim()) return "honeypot";
  if (!isLocale(input.locale)) return "locale";
  if (!input.email.trim() || !EMAIL.test(input.email.trim().toLowerCase())) return "email";
  if (!input.name.trim() || !input.message.trim()) return "required";
  if (input.name.trim().length > NAME_MAX || input.company.trim().length > COMPANY_MAX) return "long";
  if (input.phone.trim().length > LEAD_PHONE_MAX || input.message.trim().length > LEAD_MESSAGE_MAX) return "long";
  const types = input.cooperation.map((value) => value.trim()).filter(Boolean);
  if (types.length === 0 || types.some((type) => !isCooperationType(type))) return "cooperation";
  if (!isInquiryTopic(input.topic)) return "topic";
  if (!input.consent) return "consent";
  return null;
}

export function draftFromBody(body: Record<string, unknown> | null): LeadDraft {
  const cooperation = Array.isArray(body?.cooperation) ? body.cooperation.map((item) => String(item)) : [];
  return {
    name: String(body?.name ?? ""),
    email: String(body?.email ?? ""),
    company: String(body?.company ?? ""),
    phone: String(body?.phone ?? ""),
    cooperation,
    topic: String(body?.topic ?? ""),
    message: String(body?.message ?? ""),
    consent: body?.consent === true,
    locale: String(body?.locale ?? ""),
    page: String(body?.page ?? ""),
    honeypot: String(body?.fax ?? ""),
  };
}

export async function acceptLead(
  body: Record<string, unknown> | null,
  context: { ip: string; userAgent: string; rateOk: boolean },
  deps: {
    save: (row: LeadSave) => Promise<SavedLead>;
    deliver: (mail: LeadDelivery) => Promise<boolean>;
    record: (id: string, flags: { confirmSent: boolean; notifySent: boolean }) => Promise<void>;
    recipient: () => string;
    origin?: string;
  },
): Promise<{ status: number; body: { ok: true; ignored?: true; reference?: string } | { error: string } }> {
  if (!context.rateOk) return { status: 429, body: { error: "rate" } };
  const draft = draftFromBody(body);
  const issue = leadIssue(draft);
  if (issue === "honeypot") return { status: 200, body: { ok: true, ignored: true } };
  if (issue === "email") return { status: 400, body: { error: "email" } };
  if (issue === "long") return { status: 400, body: { error: "long" } };
  if (issue === "cooperation") return { status: 400, body: { error: "cooperation" } };
  if (issue === "topic") return { status: 400, body: { error: "topic" } };
  if (issue === "consent") return { status: 400, body: { error: "consent" } };
  if (issue) return { status: 400, body: { error: "required" } };
  const types = uniqueTypes(draft.cooperation).filter(isCooperationType);
  const row: LeadSave = {
    name: draft.name.trim().slice(0, NAME_MAX),
    email: draft.email.trim().toLowerCase(),
    company: draft.company.trim().slice(0, COMPANY_MAX),
    phone: draft.phone.trim().slice(0, LEAD_PHONE_MAX),
    cooperation: types,
    topic: draft.topic as InquiryTopic,
    message: draft.message.trim(),
    consent: true,
    locale: draft.locale as Locale,
    page: pagePath(draft.page),
    userAgent: context.userAgent.trim().slice(0, LEAD_UA_MAX),
    ipHash: hashLeadIp(context.ip),
  };
  let saved: SavedLead;
  try {
    saved = await deps.save(row);
  } catch (error) {
    console.error("lead save failed", error instanceof Error ? error.message : "error");
    return { status: 503, body: { error: "config" } };
  }
  const owner = deps.recipient();
  const fields: LeadMailFields = {
    ...row,
    id: saved.id,
    reference: saved.reference,
    createdAt: saved.createdAt,
    origin: deps.origin ?? emailOrigin(),
  };
  const confirmSent = await deliverSafely("confirm", deps.deliver, {
    kind: "confirm",
    to: row.email,
    replyTo: owner,
    ...renderLeadConfirmation(fields),
  });
  const notifySent = await deliverSafely("notify", deps.deliver, {
    kind: "notify",
    to: owner,
    replyTo: row.email,
    ...renderLeadNotification(fields),
  });
  try {
    await deps.record(saved.id, { confirmSent, notifySent });
  } catch (error) {
    console.error("lead mail status failed", error instanceof Error ? error.message : "error");
  }
  return { status: 200, body: { ok: true, reference: saved.reference } };
}

async function deliverSafely(
  kind: "confirm" | "notify",
  deliver: (mail: LeadDelivery) => Promise<boolean>,
  mail: LeadDelivery,
) {
  try {
    const sent = await deliver(mail);
    if (!sent) console.error(`lead ${kind} was not accepted`);
    return sent;
  } catch (error) {
    console.error(`lead ${kind} failed`, error instanceof Error ? error.message : "error");
    return false;
  }
}

function uniqueTypes(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function oneLine(value: string) {
  return value.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}
