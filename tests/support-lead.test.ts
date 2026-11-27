import assert from "node:assert/strict";
import test from "node:test";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES } from "@/lib/locales";
import { acceptLead, DEFAULT_LEAD_NOTIFY_EMAIL, hashLeadIp, leadIssue, leadNotifyRecipient, type LeadMail, type LeadSave } from "@/lib/support/lead";

const good = {
  name: "Ada Lovelace",
  email: "Ada@Example.com",
  company: "Analytical Engines",
  phone: "+44 20 7946 0000",
  cooperation: ["buy", "api"],
  message: "We want an API integration for our catalog.",
  consent: true,
  locale: "zh-CN",
  page: "/zh-CN/pricing",
  honeypot: "",
};

test("lead API accepts a complete submission and still succeeds if mail fails", async () => {
  const saved: LeadSave[] = [];
  let mailed: LeadMail | null = null;
  const result = await acceptLead(good, { ip: "203.0.113.10", userAgent: "TestAgent/1", rateOk: true }, {
    save: async (row) => {
      saved.push(row);
    },
    recipient: () => "owner@xoomotion.test",
    notify: async (mail) => {
      mailed = mail;
      throw new Error("mailbox down");
    },
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(saved.length, 1);
  assert.ok(mailed);
  const mail = mailed as LeadMail;
  assert.equal(mail.to, "owner@xoomotion.test");
  assert.equal(mail.replyTo, "ada@example.com");
  assert.equal(mail.subject, "[XOOMOTION 留言] Buy videos / API or technical integration - Ada Lovelace");
  assert.match(mail.text, /Name: Ada Lovelace/);
  assert.match(mail.text, /Company: Analytical Engines/);
  assert.match(mail.text, /Email: ada@example.com/);
  assert.match(mail.text, /Phone: \+44 20 7946 0000/);
  assert.match(mail.text, /Cooperation: Buy videos; API or technical integration/);
  assert.match(mail.text, /We want an API integration/);
  assert.match(mail.text, /Locale: zh-CN/);
  assert.match(mail.text, /Page: \/zh-CN\/pricing/);
  assert.match(mail.text, /Consent: yes/);
  assert.match(mail.text, /Status: new/);
  assert.match(mail.text, /User agent: TestAgent\/1/);
  assert.match(mail.text, /IP hash: [a-f0-9]{64}/);
  assert.equal(mail.text.includes("203.0.113.10"), false);
  assert.equal(saved[0]?.email, "ada@example.com");
  assert.equal(saved[0]?.consent, true);
  assert.deepEqual(saved[0]?.cooperation, ["buy", "api"]);
  assert.equal(saved[0]?.ipHash, hashLeadIp("203.0.113.10"));
  assert.equal(saved[0]?.ipHash.includes("203.0.113.10"), false);
});

test("lead API rejects a missing email and does not save", async () => {
  let saved = 0;
  const result = await acceptLead({ ...good, email: "" }, { ip: "203.0.113.10", userAgent: "", rateOk: true }, {
    save: async () => {
      saved += 1;
    },
    recipient: () => "owner@xoomotion.test",
    notify: async () => undefined,
  });
  assert.equal(leadIssue({ ...good, email: " " }), "email");
  assert.equal(result.status, 400);
  assert.deepEqual(result.body, { error: "email" });
  assert.equal(saved, 0);
});

test("lead API honeypot pretends to succeed and does not save", async () => {
  let saved = 0;
  let mailed = 0;
  const result = await acceptLead({ ...good, fax: "https://spam.example" }, { ip: "203.0.113.10", userAgent: "", rateOk: true }, {
    save: async () => {
      saved += 1;
    },
    recipient: () => "owner@xoomotion.test",
    notify: async () => {
      mailed += 1;
    },
  });
  assert.equal(leadIssue({ ...good, honeypot: "https://spam.example" }), "honeypot");
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true, ignored: true });
  assert.equal(saved, 0);
  assert.equal(mailed, 0);
});

test("lead notify uses the owner inbox when LEAD_NOTIFY_EMAIL is unset", () => {
  const previous = process.env.LEAD_NOTIFY_EMAIL;
  delete process.env.LEAD_NOTIFY_EMAIL;
  try {
    assert.equal(leadNotifyRecipient(), DEFAULT_LEAD_NOTIFY_EMAIL);
    assert.equal(DEFAULT_LEAD_NOTIFY_EMAIL, "jason@xoocity.com");
  } finally {
    if (previous === undefined) delete process.env.LEAD_NOTIFY_EMAIL;
    else process.env.LEAD_NOTIFY_EMAIL = previous;
  }
  process.env.LEAD_NOTIFY_EMAIL = "desk@example.com";
  try {
    assert.equal(leadNotifyRecipient(), "desk@example.com");
  } finally {
    if (previous === undefined) delete process.env.LEAD_NOTIFY_EMAIL;
    else process.env.LEAD_NOTIFY_EMAIL = previous;
  }
});

test("lead copy is present in every locale", () => {
  const english = getDictionary("en").support;
  for (const locale of LOCALES) {
    const copy = getDictionary(locale).support;
    assert.equal(copy.suggestionsLabel.length > 0, true, locale);
    assert.equal(copy.coopBuy.length > 0, true, locale);
    assert.equal(copy.coopEnterprise.length > 0, true, locale);
    assert.equal(copy.coopAgency.length > 0, true, locale);
    assert.equal(copy.coopApi.length > 0, true, locale);
    assert.equal(copy.coopMedia.length > 0, true, locale);
    assert.equal(copy.coopOther.length > 0, true, locale);
    assert.equal(copy.consentBefore.length > 0, true, locale);
    assert.equal(copy.privacyLink.length > 0, true, locale);
    assert.equal(copy.leaveMessage.length > 0, true, locale);
    assert.equal(copy.leadSentTitle.length > 0, true, locale);
    if (locale === "en") continue;
    assert.notEqual(copy.suggestionsLabel, english.suggestionsLabel, locale);
    assert.notEqual(copy.coopBuy, english.coopBuy, locale);
    assert.notEqual(copy.consentBefore, english.consentBefore, locale);
    assert.notEqual(copy.leadSentTitle, english.leadSentTitle, locale);
    assert.notEqual(copy.leadIntro, english.leadIntro, locale);
    assert.notEqual(copy.leaveShort, english.leaveShort, locale);
    assert.notEqual(copy.navLeads, english.navLeads, locale);
  }
});
