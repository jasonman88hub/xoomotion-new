import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { en } from "@/lib/i18n/en";
import {
  LOCALE_CATALOG,
  LOCALES,
  localeDirection,
  localeShort,
  nativeName,
} from "@/lib/locales";
import { formatMoney, withUsdPrices } from "@/lib/pricing";
import { videoLanguages } from "@/lib/script/types";

test("site locales are the shared video language list", () => {
  assert.deepEqual([...LOCALES], [...videoLanguages]);
  assert.deepEqual([...LOCALES], ["en", "zh-CN", "zh-TW", "ja", "ko", "th", "vi", "es", "pt", "ar", "ru", "sv"]);
});

test("every locale stores every dictionary key and a real translation", () => {
  const expected = paths(en);
  for (const locale of LOCALES) {
    const dictionary = getDictionary(locale);
    assert.deepEqual(paths(dictionary), expected, locale);
    walk(dictionary, locale);
    assert.match(dictionary.meta.title, /XOOMOTION/);
    assert.match(dictionary.hero.note, /\{pack1\}/);
    assert.match(dictionary.faq.items[8]?.a ?? "", /\{pack1\}/);
    assert.match(dictionary.faq.items[8]?.a ?? "", /\{pack6\}/);
    assert.equal(dictionary.faq.items.length, 11);
    assert.equal(dictionary.nav.language.length > 0, true);
    if (locale !== "en") {
      assert.notEqual(dictionary.hero.title, en.hero.title);
      assert.notEqual(dictionary.pricing.title, en.pricing.title);
      assert.notEqual(dictionary.auth.loginTitle, en.auth.loginTitle);
      assert.notEqual(dictionary.checkout.successTitle, en.checkout.successTitle);
      assert.notEqual(dictionary.email.magicSubject, en.email.magicSubject);
    }
    if (locale === "zh-CN" || locale === "zh-TW") {
      assert.notEqual(dictionary.admin.orders, en.admin.orders);
    } else if (locale !== "en") {
      assert.equal(dictionary.admin.orders, en.admin.orders);
    }
  }
  assert.match(getDictionary("th").hero.title, /[\u0e00-\u0e7f]/);
  assert.match(getDictionary("vi").hero.title, /video|Video|phim|kể|thuyết/i);
  assert.match(getDictionary("ar").nav.language, /[\u0600-\u06ff]/);
  assert.equal(localeDirection("ar"), "rtl");
  assert.equal(localeDirection("th"), "ltr");
  assert.equal(nativeName("th"), "ไทย");
  assert.equal(nativeName("vi"), "Tiếng Việt");
  assert.equal(nativeName("zh-TW"), "繁體中文");
  assert.equal(nativeName("zh-CN"), "简体中文");
  assert.equal(LOCALE_CATALOG.ja.nativeName, "日本語");
  assert.equal(localeShort("en"), "EN");
  assert.equal(localeShort("zh-CN"), "简");
  assert.equal(localeShort("zh-TW"), "繁");
  assert.equal(localeShort("ja"), "JA");
  assert.equal(localeShort("es"), "ES");
  for (const locale of LOCALES) assert.equal(localeShort(locale).length > 0, true, locale);
});

test("usd prices keep the amount and follow the locale's number format", () => {
  assert.equal(formatMoney(990), "$9.90");
  assert.equal(withUsdPrices("from {pack1}", "en"), "from $9.90");
  const swedish = formatMoney(990, "usd", "sv");
  assert.match(swedish, /9,90|9\.90/);
  assert.doesNotMatch(swedish, /THB|EUR|JPY|KRW/);
  assert.match(withUsdPrices(getDictionary("th").hero.note, "th"), /9[,.]90|\$/);
});

test("stored dictionaries are files, not a request-time translator", () => {
  const source = readFileSync(new URL("../lib/i18n/get-dictionary.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /translate\.google|openai|anthropic|llm/i);
  assert.match(source, /from "@\/lib\/i18n\/th"/);
});

function paths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((item, index) => paths(item, `${prefix}[${index}]`));
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .flatMap((key) => paths((value as Record<string, unknown>)[key], prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

function walk(value: unknown, path: string) {
  if (typeof value === "string") {
    assert.equal(value.trim().length > 0, true, path);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`);
  }
}
