import { en } from "@/lib/i18n/en";
import type { Dictionary } from "@/lib/i18n/types";
import { zhCN } from "@/lib/i18n/zh-CN";
import { zhTW } from "@/lib/i18n/zh-TW";
import { isLocale, type Locale } from "@/lib/locales";

const dictionaries: Record<Locale, Dictionary> = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};

export function getDictionary(locale: string): Dictionary {
  if (!isLocale(locale)) return en;
  return dictionaries[locale];
}
