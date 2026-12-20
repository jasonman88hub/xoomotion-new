import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  allowHit,
  applyPasswordReset,
  canPurchaseOrRender,
  forgotPublicResult,
  PASSWORD_MIN,
  RATE_WINDOW_MS,
  RESET_TTL_MS,
  signupIssue,
  VERIFY_TTL_MS,
} from "@/lib/account-access";
import { verifyPassword } from "@/lib/auth";
import { renderResetEmail } from "@/lib/email-links";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { signupError } from "@/lib/i18n/errors";
import { LOCALES } from "@/lib/locales";
import { isShowcaseApiAllowed } from "@/lib/showcase-api";

test("signup asks for a 10 character password, a match, and the terms", () => {
  assert.equal(PASSWORD_MIN, 10);
  assert.equal(signupIssue({ email: "not-an-email", password: "long-enough", confirm: "long-enough", terms: true }), "email");
  assert.equal(signupIssue({ email: "ada@example.com", password: "short", confirm: "short", terms: true }), "short");
  assert.equal(signupIssue({ email: "ada@example.com", password: "long-enough", confirm: "other-value", terms: true }), "mismatch");
  assert.equal(signupIssue({ email: "ada@example.com", password: "long-enough", confirm: "long-enough", terms: false }), "terms");
  assert.equal(signupIssue({ email: "ada@example.com", password: "long-enough", confirm: "long-enough", terms: true }), null);
  const copy = getDictionary("en").auth;
  assert.equal(signupError("exists", copy), copy.errorExists);
  const signup = readFileSync(new URL("../app/api/auth/signup/route.ts", import.meta.url), "utf8");
  assert.doesNotMatch(signup, /error=exists/);
  assert.match(signup, /signup\?sent=1/);
  assert.equal(signupError("rate", copy), copy.errorRate);
  assert.match(copy.passwordChangeShort, /10/);
  assert.match(getDictionary("zh-CN").auth.forgotSent, /24 小时/);
  assert.match(getDictionary("zh-TW").auth.verifyBanner, /草稿|起草/);
});

test("forgot password always returns the same public result", () => {
  assert.deepEqual(forgotPublicResult(), { code: "sent" });
  assert.equal(allowHit(4, 5), true);
  assert.equal(allowHit(5, 5), false);
});

const DAY_MS = 24 * 60 * 60 * 1000;

test("password reset links stay valid for 24 hours and remain single-use", () => {
  assert.equal(RESET_TTL_MS, DAY_MS);
  assert.equal(VERIFY_TTL_MS, DAY_MS);
  assert.equal(RATE_WINDOW_MS, 60 * 60 * 1000);
  const access = readFileSync(new URL("../lib/account-access.ts", import.meta.url), "utf8");
  assert.match(access, /tokenHash: hashToken\(token\)/);
  assert.match(access, /usedAt: null/);
  assert.match(access, /row\.usedAt \|\| row\.expiresAt/);
  const forgot = readFileSync(new URL("../app/api/auth/forgot/route.ts", import.meta.url), "utf8");
  assert.match(forgot, /ttlMs: RESET_TTL_MS/);
  const magic = readFileSync(new URL("../app/api/auth/magic/route.ts", import.meta.url), "utf8");
  assert.match(magic, /30 \* 60 \* 1000/);
  assert.doesNotMatch(magic, /RESET_TTL_MS/);
  const email = renderResetEmail("en", "reset-token", "https://xoomotion.com");
  assert.match(email.text, /expires in 24 hours and works once/);
  assert.match(email.text, /链接 24 小时后失效，并且只能使用一次/);
  assert.match(email.html, /expires in 24 hours and works once/);
  assert.doesNotMatch(`${email.text}\n${email.html}`, /60 minutes|60 分钟/);
  for (const locale of LOCALES) {
    const copy = getDictionary(locale);
    assert.match(copy.email.resetBody, /24/, locale);
    assert.match(copy.email.resetBody, /\{link\}/, locale);
    assert.match(copy.auth.forgotSent, /24/, locale);
    assert.match(copy.email.resetBody, /24/, locale);
    assert.doesNotMatch(`${copy.email.resetBody}\n${copy.auth.forgotSent}`, /60 minutes|60 分钟|60 分鐘/, locale);
  }
});

test("a reset stores bcrypt cost 10, clears the assigned-password flag, and replaces sessions", async () => {
  const saved: { hash?: string; verified?: boolean; mustChange?: boolean } = {};
  let replaced = 0;
  const weak = await applyPasswordReset({ password: "short", confirm: "short" }, {
    async save() {
      throw new Error("should not save");
    },
    async replaceSessions() {
      throw new Error("should not replace");
    },
  });
  assert.deepEqual(weak, { ok: false, issue: "short" });
  const ok = await applyPasswordReset(
    { password: "brand-new-1", confirm: "brand-new-1" },
    {
      async save(hash) {
        saved.hash = hash;
        saved.verified = true;
        saved.mustChange = false;
      },
      async replaceSessions() {
        replaced += 1;
        return { token: "fresh", expiresAt: new Date("2026-12-01T00:00:00.000Z") };
      },
    },
  );
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.token, "fresh");
  assert.equal(replaced, 1);
  assert.equal(saved.mustChange, false);
  assert.equal(saved.verified, true);
  assert.match(saved.hash ?? "", /^\$2[ab]\$10\$/);
  assert.equal(verifyPassword("brand-new-1", saved.hash ?? ""), true);
});

test("an unverified account can draft but cannot buy or render", () => {
  assert.equal(canPurchaseOrRender({ emailVerified: false }), false);
  assert.equal(canPurchaseOrRender({ emailVerified: true, disabled: true }), false);
  assert.equal(canPurchaseOrRender({ emailVerified: true, disabled: false }), true);
  const checkout = readFileSync(new URL("../app/api/checkout/route.ts", import.meta.url), "utf8");
  const jobs = readFileSync(new URL("../lib/jobs.ts", import.meta.url), "utf8");
  assert.match(checkout, /canPurchaseOrRender/);
  assert.match(jobs, /emailVerified/);
});

test("showcase allows forgot and reset and still blocks signup", () => {
  assert.equal(isShowcaseApiAllowed("/api/auth/forgot"), true);
  assert.equal(isShowcaseApiAllowed("/api/auth/reset"), true);
  assert.equal(isShowcaseApiAllowed("/api/auth/signup"), false);
  assert.equal(isShowcaseApiAllowed("/api/auth/verify"), false);
});

test("password fields expose an eye toggle and account mail never returns the link", () => {
  const field = readFileSync(new URL("../components/auth/password-field.tsx", import.meta.url), "utf8");
  assert.match(field, /type="button"/);
  assert.match(field, /aria-label/);
  assert.match(field, /aria-pressed/);
  const mail = readFileSync(new URL("../lib/account-access.ts", import.meta.url), "utf8");
  assert.match(mail, /console\.info/);
  assert.doesNotMatch(mail, /\$\{input\.link\}/);
  assert.doesNotMatch(mail, /redirect\(.*link/);
  const forgot = readFileSync(new URL("../app/[locale]/forgot/page.tsx", import.meta.url), "utf8");
  assert.match(forgot, /forgotSent/);
  assert.doesNotMatch(forgot, /token/);
});
