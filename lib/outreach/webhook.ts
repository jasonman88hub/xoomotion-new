import { isSuppressionReason, type SuppressionReason } from "@/lib/outreach/message";

export type ResendSuppression = {
  emailId: string;
  emails: string[];
  reason: Extract<SuppressionReason, "bounced" | "complained">;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  return value as Record<string, unknown>;
}

function emailsOf(value: unknown) {
  if (typeof value === "string") return [value];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function suppressionFromResend(payload: unknown): ResendSuppression | null {
  const record = asRecord(payload);
  if (!record || typeof record.type !== "string") return null;
  const reason = record.type === "email.bounced" ? "bounced" : record.type === "email.complained" ? "complained" : null;
  if (!reason || !isSuppressionReason(reason)) return null;
  const data = asRecord(record.data);
  if (!data) return null;
  const emailId = typeof data.email_id === "string" ? data.email_id : "";
  const emails = emailsOf(data.to);
  if (!emailId && emails.length === 0) return null;
  return { emailId, emails, reason };
}
