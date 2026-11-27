import { isLocale, type Locale } from "@/lib/locales";

export const CHAT_MAX = 2000;
export const INQUIRY_MESSAGE_MAX = 4000;
export const NAME_MAX = 80;
export const COMPANY_MAX = 120;
export const NOTE_MAX = 2000;
export const CHAT_WINDOW_MS = 10 * 60 * 1000;
export const CHAT_IP_LIMIT = 20;
export const INQUIRY_WINDOW_MS = 60 * 60 * 1000;
export const INQUIRY_IP_LIMIT = 8;
export const LOOKUP_WINDOW_MS = 60 * 60 * 1000;
export const LOOKUP_IP_LIMIT = 30;

export const INQUIRY_TOPICS = ["pricing", "product", "account", "other"] as const;
export type InquiryTopic = (typeof INQUIRY_TOPICS)[number];

export const INQUIRY_STATUSES = ["new", "replied", "closed"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type InquiryIssue = "honeypot" | "email" | "required" | "long" | "topic" | "locale";

export function isInquiryTopic(value: string): value is InquiryTopic {
  return (INQUIRY_TOPICS as readonly string[]).includes(value);
}

export function isInquiryStatus(value: string): value is InquiryStatus {
  return value === "new" || value === "replied" || value === "closed";
}

export function chatIssue(message: string): "empty" | "long" | null {
  const trimmed = message.trim();
  if (!trimmed) return "empty";
  if (trimmed.length > CHAT_MAX) return "long";
  return null;
}

export function inquiryIssue(input: {
  name: string;
  email: string;
  company: string;
  topic: string;
  message: string;
  locale: string;
  honeypot: string;
}): InquiryIssue | null {
  if (input.honeypot.trim()) return "honeypot";
  if (!isLocale(input.locale)) return "locale";
  if (!input.name.trim() || !input.message.trim()) return "required";
  if (input.name.trim().length > NAME_MAX || input.company.trim().length > COMPANY_MAX) return "long";
  if (input.message.trim().length > INQUIRY_MESSAGE_MAX) return "long";
  if (!EMAIL.test(input.email.trim().toLowerCase())) return "email";
  if (!isInquiryTopic(input.topic)) return "topic";
  return null;
}

export function referenceFromBytes(bytes: Uint8Array) {
  return Array.from(bytes.slice(0, 8), (value) => ALPHABET[value % ALPHABET.length] ?? "A").join("");
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function normalizeReference(code: string) {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function lookupPair(email: string, code: string) {
  const normalizedEmail = normalizeEmail(email);
  const reference = normalizeReference(code);
  if (!EMAIL.test(normalizedEmail) || reference.length < 6) return null;
  return { email: normalizedEmail, reference };
}

export function clip(value: string, max: number) {
  return value.trim().slice(0, max);
}

export function pagePath(value: string) {
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.length > 200) return "";
  return trimmed;
}

export function articleSlugIssue(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80 ? null : "slug";
}

export function sourcePathIssue(path: string) {
  if (!path) return null;
  if (!path.startsWith("/") || path.startsWith("//") || /\s/.test(path) || path.length > 200) return "path";
  return null;
}

export type SavedInquiry = {
  locale: Locale;
  name: string;
  email: string;
  company: string;
  topic: InquiryTopic;
  message: string;
};
