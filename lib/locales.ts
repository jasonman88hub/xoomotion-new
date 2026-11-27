import { videoLanguages, type VideoLanguage } from "@/lib/script/types";

/**
 * Site UI locales. The codes are `videoLanguages` — the single list shared with
 * explainer output (xooer.com hreflang, plus Thai and Vietnamese).
 * Do not fork a second array.
 */
export const LOCALES = videoLanguages;

export type Locale = VideoLanguage;

export const LOCALE_COOKIE = "xoomotion_locale";

export const ADMIN_LOCALES = ["en", "zh-CN", "zh-TW"] as const satisfies readonly Locale[];

type LocaleMeta = {
  /** Name shown in the language menu, in that language. */
  nativeName: string;
  htmlLang: string;
  ogLocale: string;
  /** BCP 47 tag used for hreflang. Matches the route prefix. */
  hreflang: string;
};

export const LOCALE_CATALOG: { [K in Locale]: LocaleMeta } = {
  en: { nativeName: "English", htmlLang: "en", ogLocale: "en_HK", hreflang: "en" },
  "zh-CN": { nativeName: "简体中文", htmlLang: "zh-Hans", ogLocale: "zh_CN", hreflang: "zh-CN" },
  "zh-TW": { nativeName: "繁體中文", htmlLang: "zh-Hant", ogLocale: "zh_TW", hreflang: "zh-TW" },
  ja: { nativeName: "日本語", htmlLang: "ja", ogLocale: "ja_JP", hreflang: "ja" },
  ko: { nativeName: "한국어", htmlLang: "ko", ogLocale: "ko_KR", hreflang: "ko" },
  th: { nativeName: "ไทย", htmlLang: "th", ogLocale: "th_TH", hreflang: "th" },
  vi: { nativeName: "Tiếng Việt", htmlLang: "vi", ogLocale: "vi_VN", hreflang: "vi" },
  es: { nativeName: "Español", htmlLang: "es", ogLocale: "es_ES", hreflang: "es" },
  pt: { nativeName: "Português", htmlLang: "pt", ogLocale: "pt_PT", hreflang: "pt" },
  ar: { nativeName: "العربية", htmlLang: "ar", ogLocale: "ar_SA", hreflang: "ar" },
  ru: { nativeName: "Русский", htmlLang: "ru", ogLocale: "ru_RU", hreflang: "ru" },
  sv: { nativeName: "Svenska", htmlLang: "sv", ogLocale: "sv_SE", hreflang: "sv" },
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function nativeName(locale: Locale) {
  return LOCALE_CATALOG[locale].nativeName;
}

/** Short label for the header trigger. The open list still uses nativeName. */
const LOCALE_SHORT: { [K in Locale]: string } = {
  en: "EN",
  "zh-CN": "简",
  "zh-TW": "繁",
  ja: "JA",
  ko: "KO",
  th: "TH",
  vi: "VI",
  es: "ES",
  pt: "PT",
  ar: "AR",
  ru: "RU",
  sv: "SV",
};

export function localeShort(locale: Locale) {
  return LOCALE_SHORT[locale];
}

export function htmlLang(locale: Locale) {
  return LOCALE_CATALOG[locale].htmlLang;
}

export function ogLocale(locale: Locale) {
  return LOCALE_CATALOG[locale].ogLocale;
}

export function hreflang(locale: Locale) {
  return LOCALE_CATALOG[locale].hreflang;
}

/** Arabic is the only right-to-left site locale. Matches videoLanguageProfiles. */
export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}

export function pickLocale(acceptLanguage: string | null): Locale {
  const ranked = parseAcceptLanguage(acceptLanguage);
  for (const tag of ranked) {
    const match = matchLanguageTag(tag);
    if (match) return match;
  }
  return "en";
}

function parseAcceptLanguage(header: string | null) {
  return (header ?? "")
    .split(",")
    .map((part) => {
      const [rawTag, ...params] = part.trim().split(";");
      const qParam = params.map((item) => item.trim()).find((item) => item.startsWith("q="));
      const q = qParam ? Number(qParam.slice(2)) : 1;
      return { tag: rawTag.trim().toLowerCase(), q: Number.isFinite(q) ? q : 0 };
    })
    .filter((item) => item.tag.length > 0 && item.q > 0)
    .sort((a, b) => b.q - a.q)
    .map((item) => item.tag);
}

function matchLanguageTag(tag: string): Locale | null {
  if (tag === "*") return null;
  if (tag === "zh-tw" || tag === "zh-hk" || tag === "zh-mo" || tag === "zh-hant" || tag.startsWith("zh-hant")) {
    return "zh-TW";
  }
  if (tag === "zh" || tag === "zh-cn" || tag === "zh-sg" || tag === "zh-hans" || tag.startsWith("zh-hans") || tag.startsWith("zh")) {
    return "zh-CN";
  }
  const primary = tag.split("-")[0] ?? tag;
  const found = LOCALES.find((locale) => locale.toLowerCase() === tag || locale.toLowerCase() === primary);
  return found ?? null;
}

export function localeSwitchPath(locale: Locale, path = "") {
  const next = `/${locale}${path.startsWith("/") || path.length === 0 ? path : `/${path}`}`;
  return `/api/locale?locale=${encodeURIComponent(locale)}&next=${encodeURIComponent(next)}`;
}
