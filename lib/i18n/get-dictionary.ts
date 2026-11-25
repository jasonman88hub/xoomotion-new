import { ar } from "@/lib/i18n/ar";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { ja } from "@/lib/i18n/ja";
import { ko } from "@/lib/i18n/ko";
import { pt } from "@/lib/i18n/pt";
import { ru } from "@/lib/i18n/ru";
import { sv } from "@/lib/i18n/sv";
import { th } from "@/lib/i18n/th";
import type { Dictionary } from "@/lib/i18n/types";
import { vi } from "@/lib/i18n/vi";
import { zhCN } from "@/lib/i18n/zh-CN";
import { zhTW } from "@/lib/i18n/zh-TW";
import { isLocale, type Locale } from "@/lib/locales";

const dictionaries: Record<Locale, Dictionary> = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  ja,
  ko,
  th,
  vi,
  es,
  pt,
  ar,
  ru,
  sv,
};

export function getDictionary(locale: string): Dictionary {
  if (!isLocale(locale)) return en;
  return dictionaries[locale];
}

export function loadingLine(locale: string) {
  return getDictionary(locale).common.loading;
}
