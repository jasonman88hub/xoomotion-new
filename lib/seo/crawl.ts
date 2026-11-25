import type { MetadataRoute } from "next";
import { LOCALES } from "@/lib/locales";
import { AI_CRAWLERS, PRIVATE_ROBOTS_DISALLOW, PUBLIC_PAGES, publicPath } from "@/lib/seo/pages";
import { hreflangLanguages, localePath, siteUrl } from "@/lib/site";

export function buildSitemap(): MetadataRoute.Sitemap {
  const lastModified = "2026-11-25";
  return PUBLIC_PAGES.flatMap((page) =>
    LOCALES.map((locale) => ({
      url: localePath(locale, publicPath(page)),
      lastModified,
      changeFrequency: page === "home" ? ("weekly" as const) : ("monthly" as const),
      priority: page === "home" ? (locale === "en" ? 1 : 0.8) : 0.7,
      alternates: { languages: hreflangLanguages(publicPath(page)) },
    })),
  );
}

export function buildRobots(): MetadataRoute.Robots {
  const origin = siteUrl();
  const disallow = [...PRIVATE_ROBOTS_DISALLOW];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      ...AI_CRAWLERS.map((userAgent) => ({ userAgent, allow: "/", disallow })),
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
