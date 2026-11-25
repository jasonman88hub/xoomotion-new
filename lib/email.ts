import { readEnv } from "@/lib/env";
import { siteUrl } from "@/lib/site";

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

export async function sendPurchaseEmail(input: { to: string; videos: number }) {
  const dashboard = `${siteUrl()}/en/dashboard`;
  return sendEmail({
    to: input.to,
    subject: "Your XOOMOTION credits are ready",
    text: `${input.videos} video credit${input.videos === 1 ? "" : "s"} are on your account.\n\nOpen the dashboard: ${dashboard}\n`,
  });
}

export async function sendVideoReadyEmail(input: { to: string; title: string; jobId: string }) {
  const url = `${siteUrl()}/en/dashboard/jobs/${input.jobId}`;
  return sendEmail({
    to: input.to,
    subject: "Your XOOMOTION video is ready",
    text: `${input.title} is ready to download.\n\n${url}\n`,
  });
}
