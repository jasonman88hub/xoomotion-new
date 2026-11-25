import { readEnv } from "@/lib/env";
import { fill } from "@/lib/i18n/fill";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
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

function asLocale(locale: string | null | undefined): Locale {
  return locale && isLocale(locale) ? locale : "en";
}

export async function sendMagicLinkEmail(input: { to: string; link: string; locale: string }) {
  const email = getDictionary(asLocale(input.locale)).email;
  return sendEmail({
    to: input.to,
    subject: email.magicSubject,
    text: fill(email.magicBody, { link: input.link }),
  });
}

export async function sendPurchaseEmail(input: { to: string; videos: number; locale?: string | null }) {
  const locale = asLocale(input.locale);
  const email = getDictionary(locale).email;
  const dashboard = `${siteUrl()}/${locale}/dashboard`;
  const line = input.videos === 1 ? email.purchaseOne : fill(email.purchaseMany, { count: input.videos });
  return sendEmail({
    to: input.to,
    subject: email.purchaseSubject,
    text: `${line}\n\n${fill(email.purchaseDashboard, { dashboard })}\n`,
  });
}

export async function sendVideoReadyEmail(input: { to: string; title: string; jobId: string; locale?: string | null }) {
  const locale = asLocale(input.locale);
  const email = getDictionary(locale).email;
  const url = `${siteUrl()}/${locale}/dashboard/jobs/${input.jobId}`;
  return sendEmail({
    to: input.to,
    subject: email.readySubject,
    text: fill(email.readyBody, { title: input.title, url }),
  });
}
