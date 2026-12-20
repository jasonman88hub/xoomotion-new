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
import { generateMetadata as verifyMetadata } from "@/app/[locale]/verify/page";
import { generateMetadata as forgotMetadata } from "@/app/[locale]/forgot/page";
import { generateMetadata as resetMetadata } from "@/app/[locale]/reset/page";
import { generateMetadata as startMetadata } from "@/app/[locale]/start/page";
import { generateMetadata as dashboardMetadata } from "@/app/[locale]/dashboard/layout";
import { generateMetadata as adminMetadata } from "@/app/[locale]/admin/layout";
import { generateMetadata as checkoutMetadata } from "@/app/[locale]/checkout/layout";
import { DemoPlayer } from "@/components/marketing/demo-player";
import { JsonLd } from "@/components/marketing/json-ld";
import { en } from "@/lib/i18n/en";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { zhCN } from "@/lib/i18n/zh-CN";
import { zhTW } from "@/lib/i18n/zh-TW";
import { hreflangLanguages } from "@/lib/site";
import { LOCALES, ogLocale, type Locale } from "@/lib/locales";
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
  ja: ["AI動画生成", "AI解説動画", "多言語AI動画", "サイトを動画に", "ビジネス向け", "中小企業の解説動画", "AIナレーション動画", "製品デモ動画", "SaaS解説動画"],
  ko: ["AI 영상 생성", "AI 해설 영상", "다국어 AI 영상", "웹사이트를 영상으로", "비즈니스를 위한", "중소기업 설명 영상", "AI 내레이션 영상", "제품 데모 영상", "SaaS 설명 영상"],
  th: ["เครื่องมือสร้างวิดีโอ AI", "วิดีโออธิบายด้วย AI", "วิดีโอ AI หลายภาษา", "เว็บไซต์เป็นวิดีโอ", "เครื่องมือทำวิดีโอ AI สำหรับธุรกิจ", "วิดีโออธิบายสำหรับเอสเอ็มอี", "วิดีโอพากย์ AI", "วิดีโอเดโมสินค้า", "วิดีโออธิบาย SaaS"],
  vi: ["trình tạo video AI", "video thuyết minh AI", "video AI đa ngôn ngữ", "website thành video", "công cụ làm video AI cho doanh nghiệp", "video thuyết minh cho SME", "video lồng tiếng AI", "video demo sản phẩm", "video thuyết minh SaaS"],
  es: ["generador de vídeo con IA", "vídeo explicativo con IA", "vídeo de IA multilingüe", "de web a vídeo", "creador de vídeo con IA para empresas", "vídeo explicativo para pymes", "vídeo con voz de IA", "vídeo de demostración de producto", "vídeo explicativo de SaaS"],
  pt: ["gerador de vídeo com IA", "vídeo explicativo com IA", "vídeo de IA multilingue", "de site para vídeo", "criador de vídeo com IA para empresas", "vídeo explicativo para PME", "vídeo com voz de IA", "vídeo de demonstração de produto", "vídeo explicativo de SaaS"],
  ar: ["مولّد فيديو بالذكاء الاصطناعي", "فيديو شرح بالذكاء الاصطناعي", "فيديو ذكاء اصطناعي متعدد اللغات", "من الموقع إلى فيديو", "صانع فيديو بالذكاء الاصطناعي للأعمال", "فيديو شرح للشركات الصغيرة", "فيديو بتعليق صوتي ذكي", "فيديو عرض المنتج", "فيديو شرح لبرمجيات SaaS"],
  ru: ["генератор видео с ИИ", "объясняющее видео с ИИ", "многоязычное ИИ-видео", "сайт в видео", "ИИ-видеомейкер для бизнеса", "объясняющее видео для малого бизнеса", "видео с ИИ-озвучкой", "демо-видео продукта", "объясняющего видео для SaaS"],
  sv: ["AI-videogenerator", "AI-förklaringsfilm", "flerspråkig AI-video", "webbplats till video", "AI-videoskapare för företag", "förklaringsfilm för småföretag", "video med AI-röst", "produktdemo", "SaaS-förklaringsfilm"],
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
  verify: verifyMetadata,
  forgot: forgotMetadata,
  reset: resetMetadata,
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
        assert.deepEqual(entry?.alternates?.languages, expectedLanguages(path));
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
      assert.match(text, /\$59\.90/);
      assert.match(text, /Japanese/);
      assert.match(text, /Korean/);
      assert.match(text, /Thai/);
      assert.match(text, /Vietnamese/);
      assert.match(text, /Spanish/);
      assert.match(text, /Portuguese/);
      assert.match(text, /Arabic/);
      assert.match(text, /Russian/);
      assert.match(text, /Swedish/);
      assert.match(text, /XOOCITY Member/);
      assert.match(text, /https:\/\/www\.xoocity\.com/);
      assert.doesNotMatch(text, /jason/i);
      assert.doesNotMatch(text, /@/);
    }
    assert.match(full, /Who operates XOOMOTION/);
    assert.match(brief, /\/llms-full\.txt/);
    assert.match(brief, /60–70/);
    assert.match(brief, /90–120/);
    assert.match(brief, /Word file \(\.docx\)/);
    assert.match(brief, /one aspect ratio/i);
    assert.match(brief, /Languages: English and Simplified Chinese/);
    assert.match(brief, /Japanese, Korean, and Spanish/);
    assert.match(brief, /Languages: all 12/);
    assert.doesNotMatch(brief, /customer edits narration/i);
    assert.doesNotMatch(brief, /at most 60/);
    assert.doesNotMatch(brief, /twitter\.com/);
    assert.match(brief, new RegExp(`${ORIGIN}/ja`));
    assert.match(brief, new RegExp(`${ORIGIN}/th/faq`));
  } finally {
    restoreSiteUrl(previous);
  }
});

test("the twelve-language stat belongs to the $59.90 pack", () => {
  for (const locale of LOCALES) {
    const stat = getDictionary(locale).stats.find((item) => item.value === "12");
    assert.ok(stat, locale);
    assert.match(stat.label, /\$59\.90/, locale);
  }
});

test("positioning keywords appear in each locale without repeating the hero title", () => {
  for (const locale of LOCALES) {
    const blob = marketingBlob(getDictionary(locale)).toLowerCase();
    for (const keyword of KEYWORDS[locale]) {
      assert.ok(blob.includes(keyword.toLowerCase()), `${locale} missing ${keyword}`);
    }
    assert.match(getDictionary(locale).hero.eyebrow, /XOOCITY/);
  }
  assert.equal(en.hero.eyebrow, "A XOOCITY Member");
  assert.notEqual(en.hero.title, zhCN.hero.title);
  assert.notEqual(zhCN.hero.title, zhTW.hero.title);
});

function expectedLanguages(path: string) {
  const previous = process.env.SITE_URL;
  process.env.SITE_URL = ORIGIN;
  try {
    return hreflangLanguages(path);
  } finally {
    restoreSiteUrl(previous);
  }
}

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
  assert.deepEqual(meta.alternates?.languages, expectedLanguages(path));
  const robots = robotFields(meta);
  assert.equal(robots.index, true);
  assert.equal(robots.follow, true);
  const openGraph = meta.openGraph;
  assert.equal(openGraph && "locale" in openGraph ? openGraph.locale : "", ogLocale(locale));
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
  assert.deepEqual(organization.sameAs, ["https://www.xoocity.com"]);
  assert.doesNotMatch(serialized, /twitter\.com|facebook\.com|instagram\.com|linkedin\.com|youtube\.com|x\.com/i);
  assert.equal("email" in organization, false);
  assert.equal("founder" in organization, false);
  const offerPrices = new Set<string>();
  walk(parsed, (node) => {
    if (node["@type"] === "Offer" && typeof node.price === "string") offerPrices.add(node.price);
  });
  if (page === "home" || page === "pricing") {
    assert.deepEqual([...offerPrices].sort(), ["24.90", "59.90", "9.90"]);
  } else {
    assert.equal(offerPrices.size, 0);
  }
  const videos = parsed["@graph"].filter((node) => node["@type"] === "VideoObject");
  assert.equal(videos.length, page === "home" ? 2 : 0);
  if (page === "home") {
    const byUrl = new Map(videos.map((video) => [String(video.contentUrl), video]));
    const landscape = byUrl.get(`${ORIGIN}/videos/xooer-demo-en-16x9.mp4`);
    const portrait = byUrl.get(`${ORIGIN}/videos/xooer-demo-en-9x16.mp4`);
    assert.ok(landscape);
    assert.ok(portrait);
    assert.equal(landscape.thumbnailUrl, `${ORIGIN}/videos/xooer-demo-en-16x9-poster.jpg`);
    assert.equal(portrait.thumbnailUrl, `${ORIGIN}/videos/xooer-demo-en-9x16-poster.jpg`);
    assert.equal(landscape.duration, "PT1M4S");
    assert.equal(portrait.duration, "PT1M4S");
    assert.equal(landscape.inLanguage, "en");
    assert.equal(portrait.inLanguage, "en");
    assert.match(String(landscape.name), /XOOER · 16:9/);
    assert.match(String(portrait.name), /XOOER · 9:16/);
    assert.doesNotMatch(JSON.stringify(videos), /Northline|KIN|xooer-demo-60s/);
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

test("homepage demo players are the English XOOER films with sound", () => {
  const html = renderToStaticMarkup(
    createElement(
      "div",
      null,
      createElement(DemoPlayer, {
        src: "/videos/xooer-demo-en-16x9.mp4",
        poster: "/videos/xooer-demo-en-16x9-poster.jpg",
        label: "XOOER · 16:9",
        caption: "1920×1080 · English voice-over",
        orientation: "landscape",
      }),
      createElement(DemoPlayer, {
        src: "/videos/xooer-demo-en-9x16.mp4",
        poster: "/videos/xooer-demo-en-9x16-poster.jpg",
        label: "XOOER · 9:16",
        caption: "1080×1920 · English voice-over",
        orientation: "portrait",
      }),
    ),
  );
  assert.equal(html.match(/<video\b/g)?.length, 2);
  assert.match(html, /src="\/videos\/xooer-demo-en-16x9\.mp4"/);
  assert.match(html, /poster="\/videos\/xooer-demo-en-16x9-poster\.jpg"/);
  assert.match(html, /src="\/videos\/xooer-demo-en-9x16\.mp4"/);
  assert.match(html, /poster="\/videos\/xooer-demo-en-9x16-poster\.jpg"/);
  assert.match(html, /aspect-\[9\/16\]/);
  assert.equal(html.match(/preload="metadata"/g)?.length, 2);
  assert.equal(html.match(/loading="lazy"/g)?.length, 2);
  assert.match(html, /XOOER · 16:9/);
  assert.match(html, /XOOER · 9:16/);
  assert.doesNotMatch(html, /\bmuted\b/);
  assert.doesNotMatch(html, /autoplay/i);
  assert.doesNotMatch(html, /xooer-demo-60s|Northline|KIN/);
});
