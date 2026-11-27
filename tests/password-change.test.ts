import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assignedPassword, expiredSessionCookieOptions, hashPassword, sessionCookieOptions, verifyPassword } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { en } from "@/lib/i18n/en";
import { LOCALES } from "@/lib/locales";
import { applyPasswordChange, passwordChangeDestination, passwordChangeIssue } from "@/lib/password-change";

test("a new password must be 10 characters, confirmed, and different", () => {
  assert.equal(passwordChangeIssue({ current: "old-password", next: "short", confirm: "short" }), "short");
  assert.equal(passwordChangeIssue({ current: "old-password", next: "long-enough", confirm: "other-value" }), "mismatch");
  assert.equal(passwordChangeIssue({ current: "old-password", next: "old-password", confirm: "old-password" }), "same");
  assert.equal(passwordChangeIssue({ current: "old-password", next: "brand-new-1", confirm: "brand-new-1" }), null);
});

test("assigned passwords are bcrypt cost 10 and require a change", () => {
  const assigned = assignedPassword("Xoomotion-admin-1");
  assert.equal(assigned.mustChangePassword, true);
  assert.match(assigned.passwordHash, /^\$2[ab]\$10\$/);
  assert.equal(verifyPassword("Xoomotion-admin-1", assigned.passwordHash), true);
  assert.match(hashPassword("another-secret"), /^\$2[ab]\$10\$/);
});

test("changing a password clears the flag and replaces every session", async () => {
  const hash = hashPassword("current-pass");
  const saved: { hash?: string } = {};
  let replaced = 0;
  const wrong = await applyPasswordChange(
    { userId: "user_1", passwordHash: hash, current: "nope", next: "brand-new-1", confirm: "brand-new-1" },
    {
      async save() {
        throw new Error("should not save");
      },
      async replaceSessions() {
        throw new Error("should not rotate");
      },
    },
  );
  assert.deepEqual(wrong, { ok: false, issue: "current" });

  const ok = await applyPasswordChange(
    { userId: "user_1", passwordHash: hash, current: "current-pass", next: "brand-new-1", confirm: "brand-new-1" },
    {
      async save(_id, passwordHash) {
        saved.hash = passwordHash;
      },
      async replaceSessions() {
        replaced += 1;
        return { token: "next-token", expiresAt: new Date("2026-12-01T00:00:00.000Z") };
      },
    },
  );
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.token, "next-token");
  assert.equal(replaced, 1);
  assert.match(saved.hash ?? "", /^\$2[ab]\$10\$/);
  assert.equal(verifyPassword("brand-new-1", saved.hash ?? ""), true);
  assert.equal(verifyPassword("current-pass", saved.hash ?? ""), false);
});

test("a required password change gates dashboard, account, and admin only", () => {
  assert.equal(passwordChangeDestination("/en/admin", "en", false), null);
  assert.equal(passwordChangeDestination("/en/admin", "en", true), "/en/account/password");
  assert.equal(passwordChangeDestination("/en/admin/users", "en", true), "/en/account/password");
  assert.equal(passwordChangeDestination("/en/dashboard", "en", true), "/en/account/password");
  assert.equal(passwordChangeDestination("/en/dashboard/settings", "en", true), "/en/account/password");
  assert.equal(passwordChangeDestination("/en/dashboard/", "en", true), "/en/account/password");
  assert.equal(passwordChangeDestination("/zh-CN/dashboard", "zh-CN", true), "/zh-CN/account/password");
  assert.equal(passwordChangeDestination("/en/account/billing", "en", true), "/en/account/password");
  assert.equal(passwordChangeDestination("/en/account/password", "en", true), null);
  assert.equal(passwordChangeDestination("/en/account/password/", "en", true), null);
  assert.equal(passwordChangeDestination("/en/account/password?error=current", "en", true), null);

  for (const path of [
    "/en",
    "/zh-CN",
    "/en/pricing",
    "/en/faq",
    "/en/contact",
    "/en/contact/lookup",
    "/en/privacy",
    "/en/terms",
    "/en/how",
    "/sv/pricing",
    "/en/login",
    "/en/signup",
    "/en/forgot",
    "/en/forgot?sent=1",
    "/en/reset",
    "/ar/reset",
    "/en/start",
    "/en/checkout/success",
    "/en/dashboarding",
  ]) {
    const locale = path.split("/").filter(Boolean)[0] ?? "en";
    assert.equal(passwordChangeDestination(path, locale, true), null, path);
  }

  assert.equal(passwordChangeDestination("/api/auth/logout", "en", true), null);
  assert.equal(passwordChangeDestination("/api/account/password", "en", true), null);
  assert.equal(passwordChangeDestination("/api/auth/forgot", "en", true), null);
  assert.equal(passwordChangeDestination("/api/auth/reset", "en", true), null);
});

function setNodeEnv(value: string | undefined) {
  Reflect.set(process.env, "NODE_ENV", value);
}

test("logout expires the session cookie with the same flags it was set with", () => {
  const previous = process.env.NODE_ENV;
  try {
    setNodeEnv("production");
    const set = sessionCookieOptions(new Date("2026-12-01T00:00:00.000Z"));
    const clear = expiredSessionCookieOptions();
    assert.equal(clear.path, "/");
    assert.equal(clear.path, set.path);
    assert.equal(clear.httpOnly, set.httpOnly);
    assert.equal(clear.sameSite, set.sameSite);
    assert.equal(clear.secure, true);
    assert.equal(set.secure, true);
    assert.equal(clear.maxAge, 0);
    assert.equal(clear.expires.getTime(), 0);
    setNodeEnv("test");
    assert.equal(expiredSessionCookieOptions().secure, false);
  } finally {
    setNodeEnv(previous);
  }
  const logout = readFileSync(new URL("../app/api/auth/logout/route.ts", import.meta.url), "utf8");
  const auth = readFileSync(new URL("../lib/auth.ts", import.meta.url), "utf8");
  assert.match(logout, /expiredSessionCookieOptions/);
  assert.doesNotMatch(logout, /cookies\.delete/);
  assert.match(auth, /jar\.set\(SESSION_COOKIE, "", expiredSessionCookieOptions\(\)\)/);
  const office = readFileSync(new URL("../lib/office.ts", import.meta.url), "utf8");
  assert.match(office, /user\?\.mustChangePassword\) redirect\(`\/\$\{locale\}\/account\/password`\)/);
  const reset = readFileSync(new URL("../lib/account-access.ts", import.meta.url), "utf8");
  const store = reset.slice(reset.indexOf("export function prismaResetStore"), reset.indexOf("export async function deliverAccountLink"));
  assert.match(store, /mustChangePassword:\s*false/);
});

test("password change copy is translated and admin nav uses client links", () => {
  for (const locale of LOCALES) {
    const copy = getDictionary(locale).auth;
    assert.equal(copy.passwordChangeTitle.length > 0, true, locale);
    assert.equal(copy.passwordChangeShort.includes("10") || /10|十|١٠/.test(copy.passwordChangeShort), true, locale);
    assert.equal(copy.passwordChangeHome.length > 0, true, locale);
    assert.equal(copy.passwordChangeForgot.length > 0, true, locale);
    if (locale !== "en") {
      assert.notEqual(copy.passwordChangeTitle, en.auth.passwordChangeTitle, locale);
      assert.notEqual(copy.passwordChangeHome, en.auth.passwordChangeHome, locale);
      assert.notEqual(copy.passwordChangeForgot, en.auth.passwordChangeForgot, locale);
    }
  }
  assert.equal(en.auth.passwordChangeHome, "Back to home");
  assert.equal(en.auth.passwordChangeForgot, "Forgot your current password?");
  assert.equal(en.office.logout, "Log out");
  const page = readFileSync(new URL("../app/[locale]/account/password/page.tsx", import.meta.url), "utf8");
  assert.match(page, /action="\/api\/auth\/logout"/);
  assert.match(page, /passwordChangeHome/);
  assert.match(page, /passwordChangeForgot/);
  assert.match(page, /href=\{`\/\$\{locale\}`\}/);
  assert.match(page, /href=\{`\/\$\{locale\}\/forgot`\}/);
  const shell = readFileSync(new URL("../components/app/shell.tsx", import.meta.url), "utf8");
  const layout = readFileSync(new URL("../app/[locale]/admin/layout.tsx", import.meta.url), "utf8");
  const loading = readFileSync(new URL("../app/[locale]/admin/loading.tsx", import.meta.url), "utf8");
  assert.match(shell, /from "next\/link"/);
  assert.match(shell, /md:grid-cols-\[220px_minmax\(0,1fr\)\]/);
  assert.match(shell, /max-w-screen-2xl/);
  assert.match(shell, /app-dense/);
  assert.doesNotMatch(shell, /<a[\s>]/);
  assert.match(layout, /AppShell/);
  assert.match(loading, /Loading/);
});
