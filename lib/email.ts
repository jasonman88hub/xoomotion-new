import {
  emailLocale,
  renderMagicEmail,
  renderPurchaseEmail,
  renderAdminFailureEmail,
  renderVideoFailedEmail,
  renderVideoReadyEmail,
  type ReadyFile,
} from "@/lib/email-links";
import { readEnv } from "@/lib/env";

export type EmailAttachment = { filename: string; content: string; contentId: string };

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}) {
  const key = readEnv("RESEND_API_KEY");
  if (!key || !input.to) return { sent: false as const };
  const from = readEnv("RESEND_FROM") ?? "XOOMOTION <hello@xoomotion.com>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      html: input.html,
      reply_to: input.replyTo || undefined,
      attachments: input.attachments?.map((file) => ({
        filename: file.filename,
        content: file.content,
        content_id: file.contentId,
      })),
    }),
  });
  return { sent: response.ok as boolean };
}

export async function sendMagicLinkEmail(input: { to: string; token: string; nextPath: string; locale: string }) {
  const message = renderMagicEmail(input.locale, input.token, input.nextPath);
  return sendEmail({ to: input.to, subject: message.subject, text: message.text, html: message.html });
}

export async function sendPurchaseEmail(input: { to: string; videos: number; locale?: string | null }) {
  const message = renderPurchaseEmail(emailLocale(input.locale), input.videos);
  return sendEmail({ to: input.to, subject: message.subject, text: message.text, html: message.html });
}

export async function sendVideoReadyEmail(input: {
  to: string;
  title: string;
  jobId: string;
  locale?: string | null;
  files?: ReadyFile[];
  thumbnailUrl?: string;
  thumbnailPng?: Buffer;
}) {
  const thumbnailUrl = input.thumbnailPng ? "cid:thumbnail" : input.thumbnailUrl;
  const message = renderVideoReadyEmail(emailLocale(input.locale), input.title, input.jobId, undefined, {
    files: input.files,
    thumbnailUrl,
  });
  return sendEmail({
    to: input.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
    attachments: input.thumbnailPng
      ? [{ filename: "preview.png", content: input.thumbnailPng.toString("base64"), contentId: "thumbnail" }]
      : undefined,
  });
}

export async function sendVideoFailedEmail(input: {
  to: string;
  title: string;
  jobId: string;
  locale?: string | null;
  creditRefunded: boolean;
}) {
  const message = renderVideoFailedEmail(emailLocale(input.locale), input.title, input.jobId, input.creditRefunded);
  return sendEmail({ to: input.to, subject: message.subject, text: message.text, html: message.html });
}

export async function sendAdminFailureEmail(input: {
  to: string;
  title: string;
  jobId: string;
  reason: string;
  creditRefunded: boolean;
}) {
  const message = renderAdminFailureEmail(input.title, input.jobId, input.reason, input.creditRefunded);
  return sendEmail({ to: input.to, subject: message.subject, text: message.text, html: message.html });
}
