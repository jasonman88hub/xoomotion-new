import { readEnv } from "@/lib/env";
import { fill } from "@/lib/i18n/fill";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";

export const PRODUCTION_ORIGIN = "https://xoomotion.com";

export type EmailEnv = {
  SITE_URL?: string;
  VERCEL_ENV?: string;
  VERCEL_URL?: string;
  FLY_APP_NAME?: string;
  NODE_ENV?: string;
};

/** Origin used inside transactional mail. Preview uses this deployment. Production and the worker use the public site. */
export function emailOriginFrom(env: EmailEnv) {
  if (env.VERCEL_ENV === "preview") {
    const preview = httpsHost(env.VERCEL_URL);
    if (preview) return preview;
  }
  if (env.VERCEL_ENV === "production") return publicHttps(env.SITE_URL) ?? PRODUCTION_ORIGIN;
  if (env.FLY_APP_NAME?.trim()) return PRODUCTION_ORIGIN;
  const explicit = publicHttps(env.SITE_URL);
  if (explicit) return explicit;
  if (env.NODE_ENV === "production") return PRODUCTION_ORIGIN;
  return "http://127.0.0.1:43123";
}

export function emailOrigin() {
  return emailOriginFrom({
    SITE_URL: readEnv("SITE_URL"),
    VERCEL_ENV: readEnv("VERCEL_ENV"),
    VERCEL_URL: readEnv("VERCEL_URL"),
    FLY_APP_NAME: readEnv("FLY_APP_NAME"),
    NODE_ENV: readEnv("NODE_ENV"),
  });
}

export function emailLocale(locale: string | null | undefined): Locale {
  return locale && isLocale(locale) ? locale : "en";
}

export function verifyLink(locale: string, token: string, origin = emailOrigin()) {
  const safe = emailLocale(locale);
  return `${origin}/api/auth/verify?token=${encodeURIComponent(token)}&locale=${safe}`;
}

export function resetLink(locale: string, token: string, origin = emailOrigin()) {
  return `${origin}/${emailLocale(locale)}/reset?token=${encodeURIComponent(token)}`;
}

export function magicLink(locale: string, token: string, nextPath: string, origin = emailOrigin()) {
  const safe = emailLocale(locale);
  const next = nextPath.startsWith(`/${safe}/`) ? nextPath : `/${safe}/dashboard`;
  return `${origin}/${safe}/magic?token=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`;
}

export function dashboardLink(locale: string, origin = emailOrigin()) {
  return `${origin}/${emailLocale(locale)}/dashboard`;
}

export function videoLink(locale: string, jobId: string, origin = emailOrigin()) {
  return `${origin}/${emailLocale(locale)}/dashboard/jobs/${encodeURIComponent(jobId)}`;
}

export type RenderedEmail = { kind: string; locale: Locale; subject: string; text: string; links: string[] };

export function renderVerifyEmail(locale: string, token: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const email = getDictionary(safe).email;
  const link = verifyLink(safe, token, origin);
  return pack("verify", safe, email.verifySubject, fill(email.verifyBody, { link }), [link]);
}

export function renderResetEmail(locale: string, token: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const email = getDictionary(safe).email;
  const link = resetLink(safe, token, origin);
  return pack("reset", safe, email.resetSubject, fill(email.resetBody, { link }), [link]);
}

export function renderMagicEmail(locale: string, token: string, nextPath: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const email = getDictionary(safe).email;
  const link = magicLink(safe, token, nextPath, origin);
  return pack("magic", safe, email.magicSubject, fill(email.magicBody, { link }), [link]);
}

export function renderPurchaseEmail(locale: string, videos: number, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const email = getDictionary(safe).email;
  const dashboard = dashboardLink(safe, origin);
  const line = videos === 1 ? email.purchaseOne : fill(email.purchaseMany, { count: videos });
  const text = `${line}\n\n${fill(email.purchaseDashboard, { dashboard })}\n`;
  return pack("purchase", safe, email.purchaseSubject, text, [dashboard]);
}

export function renderVideoReadyEmail(locale: string, title: string, jobId: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const email = getDictionary(safe).email;
  const url = videoLink(safe, jobId, origin);
  return pack("ready", safe, email.readySubject, fill(email.readyBody, { title, url }), [url]);
}

export function hrefsIn(text: string) {
  return text.match(/https?:\/\/[^\s<>"']+/g) ?? [];
}

function pack(kind: string, locale: Locale, subject: string, text: string, links: string[]): RenderedEmail {
  return { kind, locale, subject, text, links };
}

function publicHttps(value: string | undefined) {
  if (!value?.trim()) return null;
  const trimmed = value.trim().replace(/\/$/, "");
  if (!trimmed.startsWith("https://")) return null;
  try {
    const host = new URL(trimmed).hostname;
    if (host === "localhost" || host === "127.0.0.1") return null;
    return trimmed;
  } catch {
    return null;
  }
}

function httpsHost(value: string | undefined) {
  if (!value?.trim()) return null;
  const host = value.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (!host || host === "localhost" || host.startsWith("127.0.0.1")) return null;
  return `https://${host}`;
}
