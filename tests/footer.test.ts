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
});

test("public copy does not name a person or publish a contact address", () => {
  for (const [locale, dictionary] of dictionaries) {
    const blob = JSON.stringify(dictionary);
    assert.equal(/jason wan|尹維安|尹维安/i.test(blob), false, locale);
    assert.equal(blob.includes("hello@xoomotion.com"), false, locale);
  }
});
