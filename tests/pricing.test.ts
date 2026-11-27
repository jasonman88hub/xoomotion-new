import assert from "node:assert/strict";
import { test } from "node:test";
import { en } from "@/lib/i18n/en";
import { zhCN } from "@/lib/i18n/zh-CN";
import { zhTW } from "@/lib/i18n/zh-TW";
import { entitlementFor, formatMoney, pricing } from "@/lib/pricing";
import { pickLocale } from "@/lib/locales";
import { draftWithTemplate } from "@/lib/script/template";

test("prices match the published offer", () => {
  assert.equal(pricing.plans.find((plan) => plan.id === "pack1")?.unitAmount, 990);
  assert.equal(pricing.plans.find((plan) => plan.id === "pack3")?.unitAmount, 2490);
  assert.equal(pricing.plans.find((plan) => plan.id === "pack6")?.unitAmount, 5990);
  assert.equal(pricing.plans.find((plan) => plan.id === "pack3")?.perVideoAmount, 830);
  assert.equal(pricing.plans.find((plan) => plan.id === "pack6")?.perVideoAmount, 749);
  assert.equal(pricing.plans.every((plan) => plan.mode === "payment"), true);
  assert.equal(formatMoney(990), "$9.90");
  assert.equal(formatMoney(2490), "$24.90");
  assert.equal(formatMoney(5990), "$59.90");
  assert.equal(entitlementFor("pack3")?.videos, 3);
  assert.equal(entitlementFor("pack6")?.videos, 8);
  assert.equal(entitlementFor("missing"), null);
});

test("locale dictionaries share a shape and twelve FAQ answers", () => {
  assert.deepEqual(shape(en), shape(zhCN));
  assert.deepEqual(shape(en), shape(zhTW));
  assert.equal(en.faq.items.length, 12);
  assert.equal(zhCN.faq.items.length, 12);
  assert.equal(zhTW.faq.items.length, 12);
  assert.notEqual(en.hero.title, zhCN.hero.title);
  assert.notEqual(zhCN.hero.title, zhTW.hero.title);
});

test("accept-language picks a locale", () => {
  assert.equal(pickLocale("zh-TW,zh;q=0.8"), "zh-TW");
  assert.equal(pickLocale("zh-HK"), "zh-TW");
  assert.equal(pickLocale("zh-CN,en;q=0.5"), "zh-CN");
  assert.equal(pickLocale("en-US"), "en");
  assert.equal(pickLocale("th-TH,en;q=0.5"), "th");
  assert.equal(pickLocale("vi-VN"), "vi");
  assert.equal(pickLocale("ja-JP"), "ja");
  assert.equal(pickLocale("ar-SA"), "ar");
  assert.equal(pickLocale("sv-SE"), "sv");
  assert.equal(pickLocale("pt-BR,en;q=0.4"), "pt");
  assert.equal(pickLocale("en;q=0.2, ko;q=0.9"), "ko");
});

test("template script has scenes in the requested language", () => {
  const script = draftWithTemplate({
    sourceType: "url",
    language: "zh-CN",
    outline: {
      url: "https://example.com",
      title: "Lumen",
      description: "A kettle.",
      headings: ["Lumen", "Hold the heat", "Order the kettle"],
    },
  });
  assert.equal(script.language, "zh-CN");
  assert.ok(script.scenes.length >= 2);
  assert.match(script.scenes.map((scene) => scene.narration).join(" "), /Lumen/);
});

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => shape(item));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, shape((value as Record<string, unknown>)[key])]),
    );
  }
  return typeof value;
}
