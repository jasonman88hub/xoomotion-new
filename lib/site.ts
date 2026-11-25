import { readEnv } from "@/lib/env";
import type { Locale } from "@/lib/locales";

export const SITE_NAME = "XOOMOTION";
export const COMPANY = "XOOCITY Meta Technology Ltd.";
export const FOUNDER = "Jason Wan";
export const CONTACT_EMAIL = "hello@xoomotion.com";
export const PARENT_NAME = "XOOCITY";
export const PARENT_URL = "https://www.xoocity.com";
export const XOOCITY_URL = PARENT_URL;
export const LOGO_PATH = "/brand/logo.png";
export const OG_IMAGE_PATH = "/brand/og.png";
/** Public profiles of the operating company. XOOMOTION does not publish separate accounts. */
export const SAME_AS = [
  "https://www.xoocity.com",
  "https://www.linkedin.com/company/xoocity",
  "https://twitter.com/xoocity",
  "https://www.facebook.com/xoocity",
  "https://www.instagram.com/xoocity",
] as const;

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

export function localePath(locale: Locale, path = "") {
  const suffix = path === "" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl()}/${locale}${suffix}`;
}

export function hreflangLanguages(path = "") {
  return {
    en: localePath("en", path),
    "zh-Hans": localePath("zh-CN", path),
    "zh-Hant": localePath("zh-TW", path),
    "x-default": localePath("en", path),
  };
}

export function localeAlternates(locale: Locale, path = "") {
  return {
    canonical: localePath(locale, path),
    languages: hreflangLanguages(path),
  };
}
