import assert from "node:assert/strict";
import test from "node:test";
import { isShowcaseMode } from "../lib/env";
import { getDictionary } from "../lib/i18n/get-dictionary";
import { LOCALES } from "../lib/locales";

test("showcase is on when Stripe and the database are unset", () => {
  const previous = {
    mode: process.env.NEXT_PUBLIC_SHOWCASE_MODE,
    database: process.env.DATABASE_URL,
    stripe: process.env.STRIPE_SECRET_KEY,
  };
  delete process.env.NEXT_PUBLIC_SHOWCASE_MODE;
  delete process.env.DATABASE_URL;
  delete process.env.STRIPE_SECRET_KEY;
  try {
    assert.equal(isShowcaseMode(), true);
    process.env.NEXT_PUBLIC_SHOWCASE_MODE = "0";
    process.env.DATABASE_URL = "postgres://example";
    process.env.STRIPE_SECRET_KEY = "sk_test_example";
    assert.equal(isShowcaseMode(), false);
    process.env.NEXT_PUBLIC_SHOWCASE_MODE = "1";
    assert.equal(isShowcaseMode(), true);
  } finally {
    restore("NEXT_PUBLIC_SHOWCASE_MODE", previous.mode);
    restore("DATABASE_URL", previous.database);
    restore("STRIPE_SECRET_KEY", previous.stripe);
  }
});

test("every locale stores a Coming soon label", () => {
  assert.equal(getDictionary("zh-CN").common.comingSoon, "即将开放");
  assert.equal(getDictionary("en").common.comingSoon, "Coming soon");
  for (const locale of LOCALES) {
    const dictionary = getDictionary(locale);
    assert.equal(dictionary.common.comingSoon.trim().length > 0, true, locale);
    assert.equal(dictionary.common.comingSoonBody.trim().length > 0, true, locale);
    assert.equal(dictionary.common.comingSoon.includes("@"), false, locale);
  }
});

function restore(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
