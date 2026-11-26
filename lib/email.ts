import { emailLocale, renderMagicEmail, renderPurchaseEmail, renderVideoReadyEmail } from "@/lib/email-links";
import { readEnv } from "@/lib/env";

export async function sendEmail(input: { to: string; subject: string; text: string }) {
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
    }),
  });
  return { sent: response.ok as boolean };
}

export async function sendMagicLinkEmail(input: { to: string; token: string; nextPath: string; locale: string }) {
  const message = renderMagicEmail(input.locale, input.token, input.nextPath);
  return sendEmail({ to: input.to, subject: message.subject, text: message.text });
}

export async function sendPurchaseEmail(input: { to: string; videos: number; locale?: string | null }) {
  const message = renderPurchaseEmail(emailLocale(input.locale), input.videos);
  return sendEmail({ to: input.to, subject: message.subject, text: message.text });
}

export async function sendVideoReadyEmail(input: { to: string; title: string; jobId: string; locale?: string | null }) {
  const message = renderVideoReadyEmail(emailLocale(input.locale), input.title, input.jobId);
  return sendEmail({ to: input.to, subject: message.subject, text: message.text });
}
