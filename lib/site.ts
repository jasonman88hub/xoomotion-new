import { readEnv } from "@/lib/env";
import { hreflang, LOCALES, type Locale } from "@/lib/locales";

export const SITE_NAME = "XOOMOTION";
export const COMPANY = "XOOCITY Meta Technology Ltd.";
export const FOUNDER = "Jason Wan";
export const CONTACT_EMAIL = "hello@xoomotion.com";

export function siteUrlFrom(env: {
  SITE_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  VERCEL_URL?: string;
  VERCEL?: string;
}) {
  const explicit = env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const production = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return httpsHost(production);
  const preview = env.VERCEL_URL?.trim();
  if (preview) return httpsHost(preview);
  if (env.VERCEL?.trim()) {
    throw new Error("A deployed site needs SITE_URL, VERCEL_PROJECT_PRODUCTION_URL, or VERCEL_URL");
  }
  return "http://127.0.0.1:43123";
}

export function siteUrl() {
  return siteUrlFrom({
    SITE_URL: readEnv("SITE_URL"),
    VERCEL_PROJECT_PRODUCTION_URL: readEnv("VERCEL_PROJECT_PRODUCTION_URL"),
    VERCEL_URL: readEnv("VERCEL_URL"),
    VERCEL: readEnv("VERCEL"),
  });
}

function httpsHost(value: string) {
  const host = value.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return `https://${host}`;
}

export function localeAlternates(locale: Locale) {
  const origin = siteUrl();
  return {
    canonical: `${origin}/${locale}`,
    languages: {
      ...Object.fromEntries(LOCALES.map((item) => [hreflang(item), `${origin}/${item}`])),
      "x-default": `${origin}/en`,
    },
  };
}
