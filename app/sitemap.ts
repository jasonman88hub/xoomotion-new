import type { MetadataRoute } from "next";
import { hreflang, LOCALES } from "@/lib/locales";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  const languages = Object.fromEntries(LOCALES.map((locale) => [hreflang(locale), `${origin}/${locale}`]));
  return LOCALES.map((locale) => ({
    url: `${origin}/${locale}`,
    lastModified: "2026-11-23",
    changeFrequency: "weekly",
    priority: locale === "en" ? 1 : 0.8,
    alternates: { languages: { ...languages, "x-default": `${origin}/en` } },
  }));
}
