export const LOCALES = ["en", "zh-CN", "zh-TW"] as const;

export type Locale = (typeof LOCALES)[number];

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function htmlLang(locale: Locale): string {
  switch (locale) {
    case "en":
      return "en";
    case "zh-CN":
      return "zh-Hans";
    case "zh-TW":
      return "zh-Hant";
    default: {
      const exhaustive: never = locale;
      return exhaustive;
    }
  }
}

export function ogLocale(locale: Locale): string {
  switch (locale) {
    case "en":
      return "en_HK";
    case "zh-CN":
      return "zh_CN";
    case "zh-TW":
      return "zh_TW";
    default: {
      const exhaustive: never = locale;
      return exhaustive;
    }
  }
}

export function pickLocale(acceptLanguage: string | null): Locale {
  const header = (acceptLanguage ?? "").toLowerCase();
  if (header.includes("zh-tw") || header.includes("zh-hk") || header.includes("zh-hant")) {
    return "zh-TW";
  }
  if (header.includes("zh")) return "zh-CN";
  return "en";
}
