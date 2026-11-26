import assert from "node:assert/strict";
import test from "node:test";
import { en } from "../lib/i18n/en";
import { zhCN } from "../lib/i18n/zh-CN";
import { zhTW } from "../lib/i18n/zh-TW";
import { XOOCITY_URL } from "../lib/site";

const dictionaries = [
  ["en", en],
  ["zh-CN", zhCN],
  ["zh-TW", zhTW],
] as const;

test("footer keeps the membership line, XOOMOTION copyright, and no personal contact", () => {
  assert.equal(XOOCITY_URL, "https://www.xoocity.com");
  for (const [locale, dictionary] of dictionaries) {
    const footer = JSON.stringify(dictionary.footer);
    assert.equal(footer.includes("@"), false, locale);
    assert.equal(/jason|尹維安|尹维安/i.test(footer), false, locale);
    assert.match(dictionary.footer.rights, /XOOMOTION/);
    assert.match(dictionary.footer.member, /XOOCITY/);
    assert.equal(dictionary.footer.member.includes("Meta Technology"), false);
    assert.ok(dictionary.footer.terms.length > 0);
    assert.ok(dictionary.footer.privacy.length > 0);
  }
  assert.equal(en.footer.member, "a XOOCITY Member");
  assert.equal(en.footer.rights, "© 2026 XOOMOTION");
  const words = en.footer.blurb.trim().split(/\s+/);
  const sentences = en.footer.blurb.split(/[.!?]/).filter((part) => part.trim().length > 0);
  assert.ok(words.length >= 50 && words.length <= 80, `en blurb is ${words.length} words`);
  assert.ok(sentences.length >= 2 && sentences.length <= 4, `en blurb has ${sentences.length} sentences`);
  assert.match(en.footer.blurb, /multilingual AI video platform/);
  assert.match(en.footer.blurb, /AI explainer video generator/);
  assert.match(en.footer.blurb, /website\u2011to\u2011video/);
  assert.match(en.footer.blurb, /AI voiceover/);
  assert.match(en.footer.blurb, /product demo videos/);
  assert.match(en.footer.blurb, /startup explainer videos/);
  assert.match(en.footer.blurb, /marketing videos for SMBs and brands/);
  assert.match(en.footer.blurb, /English, Simplified Chinese, Traditional Chinese, Japanese, Korean, Spanish, Portuguese, Arabic, Russian, Swedish, Thai, and Vietnamese/);
  assert.match(en.footer.blurb, /fast turnaround/);
  assert.doesNotMatch(en.footer.blurb, /\d/);
  assert.match(zhCN.footer.blurb, /多语言 AI 视频平台/);
  assert.match(zhCN.footer.blurb, /AI 解说视频/);
  assert.match(zhCN.footer.blurb, /网站转视频/);
  assert.match(zhCN.footer.blurb, /AI 配音/);
  assert.match(zhCN.footer.blurb, /产品演示视频/);
  assert.match(zhCN.footer.blurb, /企业宣传视频/);
  assert.match(zhTW.footer.blurb, /多語言 AI 影片平台/);
  assert.match(zhTW.footer.blurb, /網站轉影片/);
  assert.match(zhTW.footer.blurb, /企業宣傳影片/);
  assert.doesNotMatch(zhCN.footer.blurb, /\d/);
  assert.doesNotMatch(zhTW.footer.blurb, /\d/);
});

test("public copy does not name a person or publish a contact address", () => {
  for (const [locale, dictionary] of dictionaries) {
    const blob = JSON.stringify(dictionary);
    assert.equal(/jason wan|尹維安|尹维安/i.test(blob), false, locale);
    assert.equal(blob.includes("hello@xoomotion.com"), false, locale);
  }
});
