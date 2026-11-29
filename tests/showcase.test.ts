import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { isShowcaseMode } from "../lib/env";
import { getDictionary } from "../lib/i18n/get-dictionary";
import { LOCALES } from "../lib/locales";
import { isShowcaseApiAllowed, showcaseBlocksApi } from "../lib/showcase-api";
import { proxy } from "../proxy";

const ALLOWED = [
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/session",
  "/api/account/password",
  "/api/auth/forgot",
  "/api/auth/reset",
  "/api/locale",
  "/api/admin",
  "/api/admin/users/status",
  "/api/admin/outreach/export",
  "/api/social/drafts",
  "/api/voices/sample",
  "/api/music/preview",
  "/api/support/chat",
  "/api/support/inquiry",
  "/api/support/lookup",
];

const BLOCKED = [
  "/api/auth/signup",
  "/api/auth/magic",
  "/api/auth/magic/verify",
  "/api/auth/login-extra",
  "/api/adminfoo",
  "/api/checkout",
  "/api/stripe/webhook",
  "/api/billing/portal",
  "/api/jobs",
  "/api/jobs/job_1/render",
  "/api/account",
  "/api/outreach/c",
  "/api/outreach/u",
  "/api/cron/outreach",
];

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

test("showcase keeps password login and admin APIs open and blocks the rest", async () => {
  const previous = process.env.NEXT_PUBLIC_SHOWCASE_MODE;
  process.env.NEXT_PUBLIC_SHOWCASE_MODE = "1";
  try {
    assert.equal(isShowcaseMode(), true);
    for (const path of ALLOWED) {
      assert.equal(isShowcaseApiAllowed(path), true, path);
      assert.equal(showcaseBlocksApi(path, true), false, path);
      const response = proxy(new NextRequest(new URL(path, "https://xoomotion.com")));
      assert.notEqual(response.status, 503, path);
    }
    for (const path of BLOCKED) {
      assert.equal(isShowcaseApiAllowed(path), false, path);
      assert.equal(showcaseBlocksApi(path, true), true, path);
      const response = proxy(new NextRequest(new URL(path, "https://xoomotion.com"), { method: "POST" }));
      assert.equal(response.status, 503, path);
      assert.deepEqual(await response.json(), { error: "coming_soon" });
    }
    const loginPage = proxy(new NextRequest(new URL("/en/login", "https://xoomotion.com")));
    assert.notEqual(loginPage.status, 503);
    process.env.NEXT_PUBLIC_SHOWCASE_MODE = "0";
    assert.equal(showcaseBlocksApi("/api/checkout", isShowcaseMode()), false);
    assert.notEqual(proxy(new NextRequest(new URL("/api/auth/signup", "https://xoomotion.com"))).status, 503);
  } finally {
    restore("NEXT_PUBLIC_SHOWCASE_MODE", previous);
  }
});
