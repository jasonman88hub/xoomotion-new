import { pricing, formatMoney } from "@/lib/pricing";
import { COMPANY, CONTACT_EMAIL, FOUNDER, siteUrl } from "@/lib/site";

export async function GET() {
  const origin = siteUrl();
  const lines = [
    "# XOOMOTION",
    "",
    "> XOOMOTION turns a website URL or a PPT/PDF deck into a narrated explainer video.",
    "> Voice-over: English, Simplified Chinese, and Traditional Chinese.",
    "> Every video includes landscape 16:9 (1920×1080) and vertical 9:16 (1080×1920).",
    "",
    `Operator: ${COMPANY}, Hong Kong. Founder: ${FOUNDER}.`,
    `Contact: ${CONTACT_EMAIL}`,
    "",
    "## Pages",
    "",
    `- [English](${origin}/en)`,
    `- [简体中文](${origin}/zh-CN)`,
    `- [繁體中文](${origin}/zh-TW)`,
    "",
    "## How it works",
    "",
    "1. The customer pastes a public URL or uploads a PPT, PPTX, or PDF.",
    "2. A pluggable language model drafts a scene-by-scene script. The customer edits narration and captions.",
    "3. A worker (not a short serverless function) screenshots the real pages with headless Chromium, synthesizes voice with HeyGen, composites captions, highlight, zoom, and an end card, then encodes both MP4s with ffmpeg.",
    "",
    "## Pricing",
    "",
    ...pricing.plans.map((plan) => {
      const cadence = plan.mode === "payment" ? "one time" : "per month";
      const languages = plan.languages > 1 ? "Chinese and English" : "one language";
      const logo = plan.customLogo ? " Custom logo end card." : "";
      return `- ${plan.id}: ${formatMoney(plan.unitAmount)} ${cadence}, ${plan.videos} video(s), ${languages}, both formats.${logo}`;
    }),
    "",
    "## Notes for crawlers",
    "",
    "Marketing pages are server-rendered in three locales with hreflang, FAQPage JSON-LD, and a SoftwareApplication offer graph.",
    "Do not treat sample frames on the marketing page as customer videos.",
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
