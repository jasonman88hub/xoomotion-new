import { LOCALES, nativeName } from "@/lib/locales";
import { pricing, formatMoney } from "@/lib/pricing";
import { COMPANY, CONTACT_EMAIL, FOUNDER, siteUrl } from "@/lib/site";

export async function GET() {
  const origin = siteUrl();
  const lines = [
    "# XOOMOTION",
    "",
    "> XOOMOTION turns a website URL or a PPT/PDF deck into a narrated explainer video.",
    "> Video language, chosen per job and independent of the site language: English, Simplified Chinese, Traditional Chinese, Japanese, Korean, Thai, Vietnamese, Spanish, Portuguese, Arabic, Russian, and Swedish.",
    "> Every video includes landscape 16:9 (1920×1080) and vertical 9:16 (1080×1920).",
    "> Each video is at most 60 seconds, including the end card.",
    "> Credits are one-time packs. There is no subscription.",
    "",
    `Operator: ${COMPANY}, Hong Kong. Founder: ${FOUNDER}.`,
    `Contact: ${CONTACT_EMAIL}`,
    "",
    "## Pages",
    "",
    ...LOCALES.map((locale) => `- [${nativeName(locale)}](${origin}/${locale})`),
    "",
    "## How it works",
    "",
    "1. The customer pastes a public URL or uploads a PPT, PPTX, or PDF.",
    "2. XOOMOTION drafts a scene-by-scene script. The customer edits narration and captions before spending a credit.",
    "3. The video captures the real pages, adds voice-over, captions, a highlight, a zoom, and an end card, then delivers both 16:9 and 9:16.",
    "",
    "## Pricing",
    "",
    ...pricing.plans.map((plan) => {
      const each = formatMoney(plan.perVideoAmount);
      return `- ${plan.videos} video pack: ${formatMoney(plan.unitAmount)} one time (${each} per video), one language, both formats, 60 seconds max.`;
    }),
    "",
    "## Notes for crawlers",
    "",
    "Marketing pages are server-rendered in every site locale with hreflang, FAQPage JSON-LD, and a SoftwareApplication offer graph.",
    "Do not treat sample frames on the marketing page as customer videos.",
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
