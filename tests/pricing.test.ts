import assert from "node:assert/strict";
import { test } from "node:test";
import { en } from "@/lib/i18n/en";
import { zhCN } from "@/lib/i18n/zh-CN";
import { zhTW } from "@/lib/i18n/zh-TW";
import { entitlementFor, formatMoney, pricing } from "@/lib/pricing";
import { pickLocale } from "@/lib/locales";
import { draftWithTemplate } from "@/lib/script/template";

test("prices match the published offer", () => {
  assert.equal(pricing.plans.find((plan) => plan.id === "single")?.unitAmount, 900);
  assert.equal(pricing.plans.find((plan) => plan.id === "starter")?.unitAmount, 1900);
  assert.equal(pricing.plans.find((plan) => plan.id === "pro")?.unitAmount, 3900);
  assert.equal(formatMoney(900), "$9");
  assert.equal(entitlementFor("pro", "renewal")?.videos, 20);
  assert.equal(entitlementFor("single", "renewal"), null);
  assert.equal(entitlementFor("starter", "checkout")?.customBranding, false);
  assert.equal(entitlementFor("pro", "checkout")?.customBranding, true);
});

test("locale dictionaries share a shape and ten FAQ answers", () => {
  assert.deepEqual(shape(en), shape(zhCN));
  assert.deepEqual(shape(en), shape(zhTW));
  assert.equal(en.faq.items.length, 10);
  assert.equal(zhCN.faq.items.length, 10);
  assert.equal(zhTW.faq.items.length, 10);
  assert.notEqual(en.hero.title, zhCN.hero.title);
  assert.notEqual(zhCN.hero.title, zhTW.hero.title);
});

test("accept-language picks a locale", () => {
  assert.equal(pickLocale("zh-TW,zh;q=0.8"), "zh-TW");
  assert.equal(pickLocale("zh-HK"), "zh-TW");
  assert.equal(pickLocale("zh-CN,en;q=0.5"), "zh-CN");
  assert.equal(pickLocale("en-US"), "en");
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
  assert.ok(script.scenes.length >= 3);
  assert.match(script.scenes[0]?.narration ?? "", /Lumen/);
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
