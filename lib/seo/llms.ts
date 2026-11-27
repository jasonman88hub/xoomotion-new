import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES, nativeName } from "@/lib/locales";
import { formatMoney, pricing, withUsdPrices } from "@/lib/pricing";
import { PUBLIC_PAGES, publicPath } from "@/lib/seo/pages";
import { COMPANY, PARENT_NAME, PARENT_URL, SITE_NAME, localePath, siteUrl } from "@/lib/site";

const LANGUAGE_LINE =
  "Site and video languages: English, Simplified Chinese, Traditional Chinese, Japanese, Korean, Thai, Vietnamese, Spanish, Portuguese, Arabic, Russian, and Swedish. The video language is chosen per job and can differ from the site language. Each video uses one language.";

function pageLines() {
  const origin = siteUrl();
  return PUBLIC_PAGES.flatMap((page) =>
    LOCALES.map((locale) => {
      const dictionary = getDictionary(locale);
      const title = page === "home" ? dictionary.meta.title : dictionary.pages[page].title;
      return `- [${nativeName(locale)} · ${title}](${localePath(locale, publicPath(page))})`;
    }),
  ).concat([
    "",
    `Site origin: ${origin}`,
    `Operator: ${COMPANY}, Hong Kong. ${SITE_NAME} is a ${PARENT_NAME} Member.`,
    `Parent organization: ${PARENT_NAME} (${PARENT_URL}).`,
  ]);
}

function packLanguages(id: (typeof pricing.plans)[number]["id"]) {
  switch (id) {
    case "pack1":
      return "Languages: English and Simplified Chinese. One language per video.";
    case "pack3":
      return "Languages: English, Simplified Chinese, Japanese, Korean, and Spanish. One language per video.";
    case "pack6":
      return "Languages: all 12 — English, Simplified Chinese, Traditional Chinese, Japanese, Korean, Thai, Vietnamese, Spanish, Portuguese, Arabic, Russian, and Swedish. One language per video.";
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}

function priceLines() {
  return pricing.plans.map((plan) => {
    const each = formatMoney(plan.perVideoAmount);
    const shape =
      plan.id === "pack1"
        ? "One aspect ratio: the customer picks 16:9 or 9:16."
        : "Both 16:9 and 9:16.";
    const length = plan.id === "pack6" ? "90–120 seconds" : "60–70 seconds";
    return `- ${plan.videos} video pack: ${formatMoney(plan.unitAmount)} USD one time (${each} per video). ${packLanguages(plan.id)} ${shape} ${length}, including the end card.`;
  });
}

export function buildLlmsTxt() {
  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_NAME} is a multilingual AI video tool and a ${PARENT_NAME} Member.`,
    "> It turns a public website URL, a PowerPoint (.pptx), a PDF, or a Word file (.docx) into a polished explainer video with an AI voiceover and animation.",
    `> ${LANGUAGE_LINE}`,
    "> $9.90 delivers one aspect ratio: the customer picks 16:9 or 9:16. $24.90 and $59.90 deliver both 16:9 (1920×1080) and 9:16 (1080×1920).",
    "> $9.90 and $24.90 videos run 60–70 seconds. $59.90 videos run 90–120 seconds, including the end card.",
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
    "1. The customer pastes a public website URL or uploads a PowerPoint (.pptx), a PDF, or a Word file (.docx). Legacy .ppt and .doc files are not accepted.",
    "2. XOOMOTION drafts the script. The customer does not edit the script or the narration. They preview and choose the music, the voice, and whether subtitles are burned in. An SRT file is included.",
    "3. The video captures the real pages, adds voice-over, captions, a highlight, a zoom, and an end card. $9.90 delivers the one aspect the customer picked. $24.90 and $59.90 deliver both 16:9 and 9:16.",
    "",
    "## Names used for this product",
    "",
    "English: AI video generator, AI explainer video, multilingual AI video, website to video, AI video maker for business, explainer video for SMBs, AI voiceover video, product demo video, SaaS explainer video.",
    "简体中文: AI视频生成, AI解说视频, 多语言AI视频, 网站转视频, 产品演示视频, 企业宣传视频.",
    "繁體中文: AI影片生成, AI解說影片, 多語言AI影片, 網站轉影片, 產品示範影片, 企業宣傳影片.",
    "日本語: AI動画生成, AI解説動画, 多言語AI動画, サイトを動画に, ビジネス向けAI動画, 中小企業の解説動画, AIナレーション動画, 製品デモ動画, SaaS解説動画.",
    "한국어: AI 영상 생성, AI 해설 영상, 다국어 AI 영상, 웹사이트를 영상으로, 비즈니스를 위한 AI 영상, 중소기업 설명 영상, AI 내레이션 영상, 제품 데모 영상, SaaS 설명 영상.",
    "ไทย: เครื่องมือสร้างวิดีโอ AI, วิดีโออธิบายด้วย AI, วิดีโอ AI หลายภาษา, เว็บไซต์เป็นวิดีโอ, เครื่องมือทำวิดีโอ AI สำหรับธุรกิจ, วิดีโออธิบายสำหรับเอสเอ็มอี, วิดีโอพากย์ AI, วิดีโอเดโมสินค้า, วิดีโออธิบาย SaaS.",
    "Tiếng Việt: trình tạo video AI, video thuyết minh AI, video AI đa ngôn ngữ, website thành video, công cụ làm video AI cho doanh nghiệp, video thuyết minh cho SME, video lồng tiếng AI, video demo sản phẩm, video thuyết minh SaaS.",
    "Español: generador de vídeo con IA, vídeo explicativo con IA, vídeo de IA multilingüe, de web a vídeo, creador de vídeo con IA para empresas, vídeo explicativo para pymes, vídeo con voz de IA, vídeo de demostración de producto, vídeo explicativo de SaaS.",
    "Português: gerador de vídeo com IA, vídeo explicativo com IA, vídeo de IA multilingue, de site para vídeo, criador de vídeo com IA para empresas, vídeo explicativo para PME, vídeo com voz de IA, vídeo de demonstração de produto, vídeo explicativo de SaaS.",
    "العربية: مولّد فيديو بالذكاء الاصطناعي, فيديو شرح بالذكاء الاصطناعي, فيديو ذكاء اصطناعي متعدد اللغات, من الموقع إلى فيديو, صانع فيديو بالذكاء الاصطناعي للأعمال, فيديو شرح للشركات الصغيرة, فيديو بتعليق صوتي ذكي, فيديو عرض المنتج, فيديو شرح لبرمجيات SaaS.",
    "Русский: генератор видео с ИИ, объясняющее видео с ИИ, многоязычное ИИ-видео, сайт в видео, ИИ-видеомейкер для бизнеса, объясняющее видео для малого бизнеса, видео с ИИ-озвучкой, демо-видео продукта, объясняющее видео для SaaS.",
    "Svenska: AI-videogenerator, AI-förklaringsfilm, flerspråkig AI-video, webbplats till video, AI-videoskapare för företag, förklaringsfilm för småföretag, video med AI-röst, produktdemo, SaaS-förklaringsfilm.",
    "",
    "## Notes for crawlers",
    "",
    "Marketing pages are server-rendered in all twelve site languages.",
    "Each public URL has a canonical link and hreflang alternates for every locale, plus x-default.",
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
    const faq = copy.faq.items.map((item) => `### ${item.q}\n\n${withUsdPrices(item.a, locale)}`).join("\n\n");
    const steps = copy.how.steps.map((step, index) => `${index + 1}. ${step.title}. ${withUsdPrices(step.body, locale)}`).join("\n");
    return [`## ${nativeName(locale)}`, "", copy.meta.description, "", "### Steps", "", steps, "", "### FAQ", "", faq].join(
      "\n",
    );
  });
  return [
    buildLlmsTxt(),
    "## Product facts",
    "",
    dictionary.hero.subtitle,
    "",
    "Sources: a public website URL, PowerPoint (.pptx), PDF, or Word (.docx). Legacy .ppt and .doc files are not accepted.",
    "Formats: $9.90 is one of 1920×1080 or 1080×1920. $24.90 and $59.90 include both, framed separately.",
    "Length: $9.90 and $24.90 run 60–70 seconds. $59.90 runs 90–120 seconds, including the end card.",
    "The customer previews music, voice, and subtitles. They do not edit the script or the narration.",
    "Narration styles: Professional, Friendly, and Storytelling. One credit each.",
    "Background music on the largest pack: tech, warm, corporate, or none. Music does not add a credit of its own.",
    "Payments are one-time, in USD, processed by Stripe. There is no subscription.",
    "",
    ...sections,
    "",
  ].join("\n");
}
