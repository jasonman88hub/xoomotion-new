import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES, type Locale } from "@/lib/locales";
import { withUsdPrices } from "@/lib/pricing";
import { COMPANY, PARENT_NAME, PARENT_URL } from "@/lib/site";
import { policyBlock, type PolicyKey } from "@/lib/support/policy";
import { buildSearchText, type RankedArticle } from "@/lib/support/text";

const FAQ_SLUGS = [
  "faq-deliver",
  "faq-languages",
  "faq-capture",
  "faq-preview",
  "faq-end-card",
  "faq-formats",
  "faq-uploads",
  "faq-render-time",
  "faq-payments",
  "faq-styles",
  "faq-operator",
  "faq-custom",
] as const;

const KEYWORDS: Record<string, string> = {
  overview: "what is xoomotion product explainer 产品 是什么",
  how: "how it works steps 如何 流程",
  features: "features website deck voice 功能",
  pricing: "price pricing cost pay payment usd subscription pack length seconds 60 70 90 120 16:9 价格 费用 多少钱 付款 时长 價錢 料金 가격 ราคา giá precio preço цена pris سعر",
  credits: "credit draft limit free account signup trial 额度 草稿 积分 试用",
  narration: "script narration edit language captions srt style music voice 脚本 旁白 解说 台詞 风格",
  regen: "regenerate re-generate free retry once 重做 重新生成 やり直し",
  refunds: "refund refunded failed payment credit case 退款 退回 返金 환불",
  files: "upload pptx pdf docx 50 20 slides pages size url 上传 檔案",
  "faq-uploads": "upload pptx pdf docx 50 20 slides pages 上传 檔案",
  music: "music voice cc0 freepd track style 音乐 配音 音樂",
  duration: "seconds length 60 70 90 120 duration end card 秒 时长 時長 片尾 長度",
  terms: "terms legal 条款 條款",
  privacy: "privacy data card stripe 隐私 隱私",
  operator: "company contact hong kong xoocity hello 公司 联络",
  "faq-custom": "bulk custom longer than 2 minutes 120 quote 大量 超过 定制 超過 客製 本数 2分 대량 2분 más minutos mais phút hơn มากกว่า أكثر дольше längre",
};

export type KbDraft = RankedArticle & { keywords: string };

function languageLine(lines: readonly string[]) {
  return lines.find((line) => /language|语言|語言|言語|언어|idioma|ภาษา|ngôn|язык|språk|لغ/i.test(line)) ?? "";
}

/** Pack language lines copied from the pricing checklist. */
export function packLanguageNote(locale: Locale) {
  const dictionary = getDictionary(locale);
  const checklist = dictionary.pricing.checklist;
  return [
    `$9.90 — ${languageLine(checklist.pack1)}`,
    `$24.90 — ${languageLine(checklist.pack3)}`,
    `$59.90 — ${languageLine(checklist.pack6)}`,
    dictionary.pricing.oneLanguage,
  ].join("\n");
}

export function buildKbArticles(locale: Locale): KbDraft[] {
  const dictionary = getDictionary(locale);
  const price = (text: string) => withUsdPrices(text, locale);
  const drafts: Omit<KbDraft, "searchText">[] = [
    {
      slug: "overview",
      locale,
      title: dictionary.meta.title,
      body: [dictionary.hero.subtitle, dictionary.meta.description, dictionary.footer.blurb, dictionary.support.launchAnswer].join("\n\n"),
      tags: "product",
      sourcePath: "/",
      keywords: `${KEYWORDS.overview ?? ""} ${dictionary.support.suggestions[5] ?? ""}`,
    },
    {
      slug: "how",
      locale,
      title: dictionary.how.title,
      body: dictionary.how.steps.map((step, index) => `${index + 1}. ${step.title}. ${price(step.body)}`).join("\n"),
      tags: "how",
      sourcePath: "/how",
      keywords: KEYWORDS.how ?? "",
    },
    {
      slug: "features",
      locale,
      title: dictionary.features.title,
      body: dictionary.features.items.map((item) => `## ${item.title}\n\n${price(item.body)}`).join("\n\n"),
      tags: "features",
      sourcePath: "/",
      keywords: KEYWORDS.features ?? "",
    },
    {
      slug: "pricing",
      locale,
      title: dictionary.pages.pricing.title,
      body: [
        packLanguageNote(locale),
        price(dictionary.pricing.note),
        dictionary.pricing.names.pack1,
        dictionary.pricing.checklist.pack1.map((line) => `- ${price(line)}`).join("\n"),
        dictionary.pricing.names.pack3,
        dictionary.pricing.checklist.pack3.map((line) => `- ${price(line)}`).join("\n"),
        dictionary.pricing.names.pack6,
        dictionary.pricing.checklist.pack6.map((line) => `- ${price(line)}`).join("\n"),
        price(dictionary.faq.items[8]?.a ?? ""),
        policyBlock(locale, "duration").body,
      ].join("\n\n"),
      tags: "pricing",
      sourcePath: "/pricing",
      keywords: `${KEYWORDS.pricing ?? ""} ${dictionary.support.suggestions[0] ?? ""} ${dictionary.support.suggestions[1] ?? ""}`,
    },
    ...dictionary.faq.items.map((item, index) => {
      const slug = FAQ_SLUGS[index] ?? `faq-${index + 1}`;
      const limits = slug === "faq-uploads" ? `\n\n${policyBlock(locale, "files").body}` : "";
      return {
        slug,
        locale,
        title: item.q,
        body: `${price(item.a)}${limits}`,
        tags: "faq",
        sourcePath: "/faq",
        keywords: `${KEYWORDS[slug] ?? ""} ${item.q}`,
      };
    }),
    policyDraft(locale, "narration", "create", "/dashboard/guide"),
    policyDraft(locale, "credits", "credits", "/pricing"),
    policyDraft(locale, "regen", "credits", "/pricing"),
    policyDraft(locale, "refunds", "refunds", "/contact"),
    policyDraft(locale, "files", "uploads", "/dashboard/guide"),
    policyDraft(locale, "music", "music", "/pricing"),
    policyDraft(locale, "duration", "duration", "/pricing"),
    {
      slug: "terms",
      locale,
      title: dictionary.legal.termsTitle,
      body: dictionary.legal.terms.map((line) => price(line)).join("\n\n"),
      tags: "legal",
      sourcePath: "/terms",
      keywords: KEYWORDS.terms ?? "",
    },
    {
      slug: "privacy",
      locale,
      title: dictionary.legal.privacyTitle,
      body: dictionary.legal.privacy.join("\n\n"),
      tags: "privacy",
      sourcePath: "/privacy",
      keywords: KEYWORDS.privacy ?? "",
    },
    {
      slug: "operator",
      locale,
      title: dictionary.faq.items[10]?.q ?? dictionary.footer.member,
      body: [
        price(dictionary.faq.items[10]?.a ?? ""),
        `${COMPANY}. ${PARENT_NAME}. ${PARENT_URL}.`,
      ].join("\n\n"),
      tags: "company",
      sourcePath: "/faq",
      keywords: KEYWORDS.operator ?? "",
    },
  ];
  if (dictionary.faq.items.length !== FAQ_SLUGS.length) {
    throw new Error(`FAQ seed expected ${FAQ_SLUGS.length} items`);
  }
  return drafts.map((draft) => ({
    ...draft,
    searchText: buildSearchText([draft.title, draft.body, draft.tags, draft.keywords]),
  }));
}

function policyDraft(locale: Locale, key: PolicyKey, tags: string, sourcePath: string): Omit<KbDraft, "searchText"> {
  const block = policyBlock(locale, key);
  const copy = getDictionary(locale).support;
  const question =
    key === "duration" ? copy.suggestions[0] : key === "files" ? copy.suggestions[2] : key === "narration" ? copy.suggestions[3] : key === "refunds" ? copy.suggestions[4] : "";
  return {
    slug: key,
    locale,
    title: block.title,
    body: key === "credits" ? `${block.body}\n\n${copy.trialAnswer}` : block.body,
    tags,
    sourcePath,
    keywords: `${KEYWORDS[key] ?? key} ${question ?? ""}`,
  };
}

export function allKbArticles() {
  return LOCALES.flatMap((locale) => buildKbArticles(locale));
}
