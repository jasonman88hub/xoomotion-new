import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assignedPassword, hashPassword, verifyPassword } from "@/lib/auth";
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

test("a required password change leaves only the password page and logout", () => {
  assert.equal(passwordChangeDestination("/en/admin", "en", false), null);
  assert.equal(passwordChangeDestination("/en/admin", "en", true), "/en/account/password");
  assert.equal(passwordChangeDestination("/en/dashboard", "en", true), "/en/account/password");
  assert.equal(passwordChangeDestination("/zh-CN", "zh-CN", true), "/zh-CN/account/password");
  assert.equal(passwordChangeDestination("/en/account/password", "en", true), null);
  assert.equal(passwordChangeDestination("/api/auth/logout", "en", true), null);
  assert.equal(passwordChangeDestination("/api/account/password", "en", true), null);
});

test("password change copy is translated and admin nav uses client links", () => {
  for (const locale of LOCALES) {
    const copy = getDictionary(locale).auth;
    assert.equal(copy.passwordChangeTitle.length > 0, true, locale);
    assert.equal(copy.passwordChangeShort.includes("10") || /10|十|١٠/.test(copy.passwordChangeShort), true, locale);
    if (locale !== "en") assert.notEqual(copy.passwordChangeTitle, en.auth.passwordChangeTitle, locale);
  }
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
