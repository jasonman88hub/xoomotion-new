import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changeEmailIssue, deleteAccountIssue } from "@/lib/account-lifecycle";
import { leadNotifyRecipient, DEFAULT_LEAD_NOTIFY_EMAIL } from "@/lib/support/lead";

test("email change requires the current password and a different valid address", () => {
  assert.equal(changeEmailIssue({ email: "new@example.com", currentEmail: "ada@example.com", passwordOk: false }), "current");
  assert.equal(changeEmailIssue({ email: "not-an-email", currentEmail: "ada@example.com", passwordOk: true }), "email");
  assert.equal(changeEmailIssue({ email: "ada@example.com", currentEmail: "ada@example.com", passwordOk: true }), "same");
  assert.equal(changeEmailIssue({ email: "new@example.com", currentEmail: "ada@example.com", passwordOk: true }), null);
});

test("account deletion requires the password and an explicit confirmation", () => {
  assert.equal(deleteAccountIssue({ confirm: "DELETE", email: "ada@example.com", passwordOk: false }), "current");
  assert.equal(deleteAccountIssue({ confirm: "nope", email: "ada@example.com", passwordOk: true }), "confirm");
  assert.equal(deleteAccountIssue({ confirm: "DELETE", email: "ada@example.com", passwordOk: true }), null);
  assert.equal(deleteAccountIssue({ confirm: "ada@example.com", email: "ada@example.com", passwordOk: true }), null);
});

test("magic links no longer create accounts", () => {
  const verify = readFileSync(new URL("../app/api/auth/magic/verify/route.ts", import.meta.url), "utf8");
  assert.doesNotMatch(verify, /upsert/);
  assert.match(verify, /findUnique/);
  const magic = readFileSync(new URL("../app/api/auth/magic/route.ts", import.meta.url), "utf8");
  assert.match(magic, /if \(!user \|\| user\.disabled\) return generic/);
});

test("outreach webhook fails closed when the signing secret is missing", () => {
  const route = readFileSync(new URL("../app/api/outreach/resend/route.ts", import.meta.url), "utf8");
  assert.match(route, /RESEND_WEBHOOK_SECRET is not set/);
  assert.match(route, /status: 401/);
});

test("lead notify falls back to the administrator inbox", () => {
  const previousLead = process.env.LEAD_NOTIFY_EMAIL;
  const previousAdmin = process.env.ADMIN_ALERT_EMAIL;
  delete process.env.LEAD_NOTIFY_EMAIL;
  delete process.env.ADMIN_ALERT_EMAIL;
  try {
    assert.equal(DEFAULT_LEAD_NOTIFY_EMAIL, "jasonman88@gmail.com");
    assert.equal(leadNotifyRecipient(), "jasonman88@gmail.com");
  } finally {
    if (previousLead === undefined) delete process.env.LEAD_NOTIFY_EMAIL;
    else process.env.LEAD_NOTIFY_EMAIL = previousLead;
    if (previousAdmin === undefined) delete process.env.ADMIN_ALERT_EMAIL;
    else process.env.ADMIN_ALERT_EMAIL = previousAdmin;
  }
});
