import type { MetadataRoute } from "next";
import { LOCALES } from "@/lib/locales";
import { siteUrl } from "@/lib/site";

const PATHS = ["", "/terms", "/privacy"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteUrl();
  return LOCALES.flatMap((locale) =>
    PATHS.map((path) => {
      const languages = Object.fromEntries(LOCALES.map((item) => [item, `${origin}/${item}${path}`]));
      return {
        url: `${origin}/${locale}${path}`,
        lastModified: "2026-11-25",
        changeFrequency: path === "" ? ("weekly" as const) : ("yearly" as const),
        priority: path === "" ? (locale === "en" ? 1 : 0.8) : 0.3,
        alternates: { languages: { ...languages, "x-default": `${origin}/en${path}` } },
      };
    }),
  );
}
