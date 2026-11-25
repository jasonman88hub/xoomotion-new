import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { generateMetadata as homeMetadata } from "@/app/[locale]/page";
import { generateMetadata as howMetadata } from "@/app/[locale]/how/page";
import { generateMetadata as pricingMetadata } from "@/app/[locale]/pricing/page";
import { generateMetadata as faqMetadata } from "@/app/[locale]/faq/page";
import { generateMetadata as loginMetadata } from "@/app/[locale]/login/page";
import { generateMetadata as signupMetadata } from "@/app/[locale]/signup/page";
import { generateMetadata as magicMetadata } from "@/app/[locale]/magic/page";
import { generateMetadata as startMetadata } from "@/app/[locale]/start/page";
import { generateMetadata as dashboardMetadata } from "@/app/[locale]/dashboard/layout";
import { generateMetadata as adminMetadata } from "@/app/[locale]/admin/layout";
import { generateMetadata as checkoutMetadata } from "@/app/[locale]/checkout/layout";
import { JsonLd } from "@/components/marketing/json-ld";
import { en } from "@/lib/i18n/en";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { zhCN } from "@/lib/i18n/zh-CN";
import { zhTW } from "@/lib/i18n/zh-TW";
import { LOCALES, type Locale } from "@/lib/locales";
import { buildRobots, buildSitemap } from "@/lib/seo/crawl";
import { buildLlmsFullTxt, buildLlmsTxt } from "@/lib/seo/llms";
import { noIndexMetadata, publicMetadata } from "@/lib/seo/metadata";
import { AI_CRAWLERS, PRIVATE_SECTIONS, PUBLIC_PAGES, publicPath, type PrivateSection, type PublicPage } from "@/lib/seo/pages";
import { jsonLdFor } from "@/lib/seo/schema";

const ORIGIN = "https://xoomotion.com";

const KEYWORDS: Record<Locale, string[]> = {
  en: [
    "AI video generator",
    "AI explainer video",
    "multilingual AI video",
    "website to video",
    "AI video maker for business",
    "explainer video for SMBs",
    "AI voiceover video",
    "product demo video",
    "SaaS explainer video",
  ],
  "zh-CN": ["AI视频生成", "AI解说视频", "多语言AI视频", "网站转视频", "产品演示视频", "企业宣传视频"],
  "zh-TW": ["AI影片生成", "AI解說影片", "多語言AI影片", "網站轉影片", "產品示範影片", "企業宣傳影片"],
};

const PAGE_TYPES: Record<PublicPage, string[]> = {
  home: ["Organization", "WebSite", "SoftwareApplication", "WebApplication", "Product", "FAQPage", "HowTo", "VideoObject"],
  how: ["Organization", "WebSite", "HowTo", "BreadcrumbList"],
  pricing: ["Organization", "WebSite", "SoftwareApplication", "WebApplication", "Product", "BreadcrumbList"],
  faq: ["Organization", "WebSite", "FAQPage", "BreadcrumbList"],
};

const routeMetadata: Record<PublicPage, typeof homeMetadata> = {
  home: homeMetadata,
  how: howMetadata,
  pricing: pricingMetadata,
  faq: faqMetadata,
};

const privateMetadata: Record<PrivateSection, typeof loginMetadata> = {
  login: loginMetadata,
  signup: signupMetadata,
  magic: magicMetadata,
  start: startMetadata,
  dashboard: dashboardMetadata,
  admin: adminMetadata,
  checkout: checkoutMetadata,
};

test("public routes render JSON-LD and required meta", async () => {
  const previous = process.env.SITE_URL;
  process.env.SITE_URL = ORIGIN;
  try {
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();
    for (const locale of LOCALES) {
      for (const page of PUBLIC_PAGES) {
        const meta = publicMetadata(locale, page);
        const rendered = await routeMetadata[page]({ params: Promise.resolve({ locale }) });
        assert.deepEqual(rendered, meta);
        assertPublicMeta(locale, page, meta);
        const title = absoluteTitle(meta);
        const description = String(meta.description);
        const titleKey = `${locale}:${title}`;
        const descriptionKey = `${locale}:${description}`;
        assert.equal(titles.has(titleKey), false, titleKey);
        assert.equal(descriptions.has(descriptionKey), false, descriptionKey);
        titles.set(titleKey, page);
        descriptions.set(descriptionKey, page);
        assertJsonLd(locale, page);
      }
    }
  } finally {
    restoreSiteUrl(previous);
  }
});

test("private routes are noindex", async () => {
  for (const locale of LOCALES) {
    for (const section of PRIVATE_SECTIONS) {
      const meta = noIndexMetadata(locale, section);
      const rendered = await privateMetadata[section]({ params: Promise.resolve({ locale }) });
      assert.deepEqual(rendered, meta);
      const robots = robotFields(meta);
      assert.equal(robots.index, false);
      assert.equal(robots.follow, false);
    }
  }
});

test("sitemap lists every locale page with hreflang alternates", () => {
  const previous = process.env.SITE_URL;
  process.env.SITE_URL = ORIGIN;
  try {
    const entries = buildSitemap();
    assert.equal(entries.length, PUBLIC_PAGES.length * LOCALES.length);
    for (const page of PUBLIC_PAGES) {
      for (const locale of LOCALES) {
        const path = publicPath(page);
        const entry = entries.find((item) => item.url === `${ORIGIN}/${locale}${path}`);
        assert.ok(entry, `${locale}${path}`);
        assert.deepEqual(entry?.alternates?.languages, {
          en: `${ORIGIN}/en${path}`,
          "zh-Hans": `${ORIGIN}/zh-CN${path}`,
          "zh-Hant": `${ORIGIN}/zh-TW${path}`,
          "x-default": `${ORIGIN}/en${path}`,
        });
      }
    }
  } finally {
    restoreSiteUrl(previous);
  }
});

test("robots.txt allows AI crawlers and blocks private areas", () => {
  const previous = process.env.SITE_URL;
  process.env.SITE_URL = ORIGIN;
  try {
    const robots = buildRobots();
    const rules = Array.isArray(robots.rules) ? robots.rules : [robots.rules];
    const agents = rules.map((rule) => rule.userAgent);
    for (const agent of ["*", "GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"] as const) {
      assert.ok(agents.includes(agent), agent);
    }
    for (const agent of AI_CRAWLERS) assert.ok(agents.includes(agent));
    for (const rule of rules) {
      const disallow = [rule.disallow].flat().filter((item): item is string => typeof item === "string");
      for (const prefix of ["/api/", "/sample/", "/*/dashboard", "/*/admin", "/*/checkout", "/*/login"]) {
        assert.ok(disallow.includes(prefix), prefix);
      }
      const allow = [rule.allow].flat();
      assert.ok(allow.includes("/"));
    }
    assert.equal(robots.sitemap, `${ORIGIN}/sitemap.xml`);
  } finally {
    restoreSiteUrl(previous);
  }
});

test("llms files state the product, prices, and languages without a personal name or email", () => {
  const previous = process.env.SITE_URL;
  process.env.SITE_URL = ORIGIN;
  try {
    const brief = buildLlmsTxt();
    const full = buildLlmsFullTxt();
    for (const text of [brief, full]) {
      assert.match(text, /\$9\.90/);
      assert.match(text, /\$24\.90/);
      assert.match(text, /\$39\.90/);
      assert.match(text, /English, Chinese, Thai, Vietnamese/);
      assert.match(text, /XOOCITY Member/);
      assert.match(text, /https:\/\/www\.xoocity\.com/);
      assert.doesNotMatch(text, /jason/i);
      assert.doesNotMatch(text, /@/);
    }
    assert.match(full, /Who operates XOOMOTION/);
    assert.match(brief, /\/llms-full\.txt/);
    assert.match(brief, new RegExp(`${ORIGIN}/zh-TW/faq`));
  } finally {
    restoreSiteUrl(previous);
  }
});

test("positioning keywords appear in each locale without repeating the hero title", () => {
  const blobs = {
    en: marketingBlob(en),
    "zh-CN": marketingBlob(zhCN),
    "zh-TW": marketingBlob(zhTW),
  };
  for (const locale of LOCALES) {
    const blob = blobs[locale].toLowerCase();
    for (const keyword of KEYWORDS[locale]) {
      assert.ok(blob.includes(keyword.toLowerCase()), `${locale} missing ${keyword}`);
    }
  }
  assert.equal(en.hero.eyebrow, "A XOOCITY Member");
  assert.match(zhCN.hero.eyebrow, /XOOCITY/);
  assert.match(zhTW.hero.eyebrow, /XOOCITY/);
  assert.notEqual(en.hero.title, zhCN.hero.title);
  assert.notEqual(zhCN.hero.title, zhTW.hero.title);
});

function marketingBlob(dictionary: ReturnType<typeof getDictionary>) {
  return JSON.stringify({
    meta: dictionary.meta,
    hero: dictionary.hero,
    how: dictionary.how,
    features: dictionary.features,
    faq: dictionary.faq,
    pages: dictionary.pages,
    footer: dictionary.footer.blurb,
  });
}

function assertPublicMeta(locale: Locale, page: PublicPage, meta: ReturnType<typeof publicMetadata>) {
  const path = publicPath(page);
  assert.equal(absoluteTitle(meta).length >= 8, true, `${locale} ${page} title ${absoluteTitle(meta)}`);
  assert.equal(String(meta.description).length >= 40, true, `${locale} ${page} description ${meta.description}`);
  assert.equal(meta.alternates?.canonical, `${ORIGIN}/${locale}${path}`);
  assert.deepEqual(meta.alternates?.languages, {
    en: `${ORIGIN}/en${path}`,
    "zh-Hans": `${ORIGIN}/zh-CN${path}`,
    "zh-Hant": `${ORIGIN}/zh-TW${path}`,
    "x-default": `${ORIGIN}/en${path}`,
  });
  const robots = robotFields(meta);
  assert.equal(robots.index, true);
  assert.equal(robots.follow, true);
  const openGraph = meta.openGraph;
  assert.equal(openGraph && "title" in openGraph ? openGraph.title : "", meta.twitter && "title" in meta.twitter ? meta.twitter.title : "missing");
  const images = openGraph && "images" in openGraph ? openGraph.images : undefined;
  const image = Array.isArray(images) ? images[0] : undefined;
  assert.equal(typeof image === "object" && image && "url" in image ? image.url : "", "/brand/og.png");
  const twitter = meta.twitter;
  assert.ok(twitter && "card" in twitter && "images" in twitter);
  assert.equal(twitter.card, "summary_large_image");
  const twitterImages = twitter.images;
  assert.equal(Array.isArray(twitterImages) ? twitterImages[0] : "", "/brand/og.png");
}

function assertJsonLd(locale: Locale, page: PublicPage) {
  const data = jsonLdFor(locale, page);
  const html = renderToStaticMarkup(createElement(JsonLd, { data }));
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*)<\/script>/);
  assert.ok(match?.[1], `${locale} ${page} script`);
  const parsed = JSON.parse(match[1]) as typeof data;
  assert.equal(parsed["@context"], "https://schema.org");
  assert.equal(Array.isArray(parsed["@graph"]), true);
  const serialized = JSON.stringify(parsed);
  assert.doesNotMatch(serialized, /jason/i);
  assert.doesNotMatch(serialized, /@[\w.+-]+\.[A-Za-z]{2,}/);
  assert.doesNotMatch(serialized, /SearchAction/);
  const types = topTypes(parsed["@graph"]);
  for (const type of PAGE_TYPES[page]) assert.ok(types.has(type), `${locale} ${page} missing ${type}`);
  if (page === "home") assert.equal(types.has("BreadcrumbList"), false);
  const organization = parsed["@graph"].find(
    (node) => node["@type"] === "Organization" && node.name === "XOOMOTION",
  );
  assert.ok(organization);
  const parent = organization.parentOrganization as { name?: string; url?: string };
  assert.equal(parent.name, "XOOCITY");
  assert.equal(parent.url, "https://www.xoocity.com");
  const logo = organization.logo as { url?: string };
  assert.equal(logo.url, `${ORIGIN}/brand/logo.png`);
  assert.ok(Array.isArray(organization.sameAs) && organization.sameAs.length > 0);
  assert.equal("email" in organization, false);
  assert.equal("founder" in organization, false);
  const offerPrices = new Set<string>();
  walk(parsed, (node) => {
    if (node["@type"] === "Offer" && typeof node.price === "string") offerPrices.add(node.price);
  });
  if (page === "home" || page === "pricing") {
    assert.deepEqual([...offerPrices].sort(), ["24.90", "39.90", "9.90"]);
  } else {
    assert.equal(offerPrices.size, 0);
  }
  const videos = parsed["@graph"].filter((node) => node["@type"] === "VideoObject");
  assert.equal(videos.length, page === "home" ? 2 : 0);
  if (page === "home") {
    for (const video of videos) {
      assert.match(String(video.contentUrl), new RegExp(`^${ORIGIN}/demos/.+\\.mp4$`));
      assert.match(String(video.thumbnailUrl), new RegExp(`^${ORIGIN}/demos/.+\\.jpg$`));
    }
  }
}

function topTypes(graph: Record<string, unknown>[]) {
  const types = new Set<string>();
  for (const node of graph) {
    const value = node["@type"];
    if (Array.isArray(value)) {
      for (const item of value) if (typeof item === "string") types.add(item);
    } else if (typeof value === "string") {
      types.add(value);
    }
  }
  return types;
}

function walk(value: unknown, visit: (node: Record<string, unknown>) => void) {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visit);
    return;
  }
  if (!value || typeof value !== "object") return;
  const node = value as Record<string, unknown>;
  visit(node);
  for (const child of Object.values(node)) walk(child, visit);
}

function absoluteTitle(meta: ReturnType<typeof publicMetadata>) {
  const title = meta.title;
  assert.ok(title && typeof title === "object" && "absolute" in title);
  return String(title.absolute);
}

function robotFields(meta: { robots?: unknown }) {
  const robots = meta.robots;
  assert.ok(robots && typeof robots === "object" && !Array.isArray(robots));
  return robots as { index?: boolean; follow?: boolean };
}

function restoreSiteUrl(previous: string | undefined) {
  if (previous === undefined) delete process.env.SITE_URL;
  else process.env.SITE_URL = previous;
}
