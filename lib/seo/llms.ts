import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES, type Locale } from "@/lib/locales";
import { formatMoney, pricing } from "@/lib/pricing";
import { PUBLIC_PAGES, publicPath } from "@/lib/seo/pages";
import { COMPANY, PARENT_NAME, PARENT_URL, SITE_NAME, localePath, siteUrl } from "@/lib/site";

const localeLabel: Record<Locale, string> = {
  en: "English",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

function pageLines() {
  const origin = siteUrl();
  return PUBLIC_PAGES.flatMap((page) =>
    LOCALES.map((locale) => {
      const dictionary = getDictionary(locale);
      const title = page === "home" ? dictionary.meta.title : dictionary.pages[page].title;
      return `- [${localeLabel[locale]} · ${title}](${localePath(locale, publicPath(page))})`;
    }),
  ).concat([
    "",
    `Site origin: ${origin}`,
    `Operator: ${COMPANY}, Hong Kong. ${SITE_NAME} is a ${PARENT_NAME} Member.`,
    `Parent organization: ${PARENT_NAME} (${PARENT_URL}).`,
  ]);
}

function priceLines() {
  return pricing.plans.map((plan) => {
    const each = formatMoney(plan.perVideoAmount);
    return `- ${plan.videos} video pack: ${formatMoney(plan.unitAmount)} USD one time (${each} per video). One language. 16:9 and 9:16. 60 seconds maximum, including the end card.`;
  });
}

export function buildLlmsTxt() {
  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_NAME} is a multilingual AI video tool and a ${PARENT_NAME} Member.`,
    "> It turns a website, deck, or URL into a polished explainer video with a script, AI voiceover, and animation.",
    "> Languages include English, Chinese, Thai, Vietnamese, and more. Each video uses one language.",
    "> Every video includes landscape 16:9 (1920×1080) and vertical 9:16 (1080×1920).",
    "> Each video is at most 60 seconds, including the end card.",
    "> Credits are one-time packs. There is no subscription.",
    "",
    ...pageLines(),
    "",
    "## Pricing",
    "",
    ...priceLines(),
    "",
    "## How a video is made",
    "",
    "1. The customer pastes a public URL or uploads a PPT, PPTX, or PDF.",
    "2. XOOMOTION drafts a scene-by-scene script. The customer edits narration and captions before spending a credit.",
    "3. The video captures the real pages, adds voice-over, captions, a highlight, a zoom, and an end card, then delivers both 16:9 and 9:16.",
    "",
    "## Names used for this product",
    "",
    "English: AI video generator, AI explainer video, multilingual AI video, website to video, AI video maker for business, explainer video for SMBs, AI voiceover video, product demo video, SaaS explainer video.",
    "简体中文: AI视频生成, AI解说视频, 多语言AI视频, 网站转视频, 产品演示视频, 企业宣传视频.",
    "繁體中文: AI影片生成, AI解說影片, 多語言AI影片, 網站轉影片, 產品示範影片, 企業宣傳影片.",
    "",
    "## Notes for crawlers",
    "",
    "Marketing pages are server-rendered in English, Simplified Chinese, and Traditional Chinese.",
    "Each public URL has a canonical link and hreflang alternates for en, zh-Hans, zh-Hant, and x-default.",
    "Dashboard, admin, sign-in, and checkout URLs are noindex.",
    "Sample pages under /sample are fixture sites used to render demos. They are not the product.",
    "A longer brief is at /llms-full.txt.",
    "",
  ];
  return lines.join("\n");
}

export function buildLlmsFullTxt() {
  const dictionary = getDictionary("en");
  const sections = LOCALES.map((locale) => {
    const copy = getDictionary(locale);
    const faq = copy.faq.items.map((item) => `### ${item.q}\n\n${item.a}`).join("\n\n");
    const steps = copy.how.steps.map((step, index) => `${index + 1}. ${step.title}. ${step.body}`).join("\n");
    return [`## ${localeLabel[locale]}`, "", copy.meta.description, "", "### Steps", "", steps, "", "### FAQ", "", faq].join(
      "\n",
    );
  });
  return [
    buildLlmsTxt(),
    "## Product facts",
    "",
    dictionary.hero.subtitle,
    "",
    "Formats: 1920×1080 and 1080×1920, framed separately.",
    "Narration styles: Professional, Friendly, and Storytelling. One credit each.",
    "Background music on the largest pack: tech, warm, corporate, or none. Music does not add a credit of its own.",
    "Payments are one-time, in USD, processed by Stripe. There is no subscription.",
    "",
    ...sections,
    "",
  ].join("\n");
}
