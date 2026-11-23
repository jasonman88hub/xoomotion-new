import { readEnv } from "@/lib/env";
import { LOCALES, type Locale } from "@/lib/locales";

export const SITE_NAME = "XOOMOTION";
export const COMPANY = "XOOCITY Meta Technology Ltd.";
export const FOUNDER = "Jason Wan";
export const CONTACT_EMAIL = "hello@xoomotion.com";

export function siteUrl() {
  const raw = readEnv("SITE_URL") ?? "http://127.0.0.1:43123";
  return raw.replace(/\/$/, "");
}

export function localeAlternates(locale: Locale) {
  const origin = siteUrl();
  return {
    canonical: `${origin}/${locale}`,
    languages: {
      ...Object.fromEntries(LOCALES.map((item) => [item, `${origin}/${item}`])),
      "x-default": `${origin}/en`,
    },
  };
}
