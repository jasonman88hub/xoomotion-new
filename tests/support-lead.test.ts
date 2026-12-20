import assert from "node:assert/strict";
import test from "node:test";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES } from "@/lib/locales";
import { acceptLead, DEFAULT_LEAD_NOTIFY_EMAIL, hashLeadIp, leadIssue, leadNotifyRecipient, type CooperationType, type LeadDelivery, type LeadSave } from "@/lib/support/lead";
import { renderLeadConfirmation, renderLeadNotification } from "@/lib/support/lead-mail";

const good = {
  name: "Ada Lovelace",
  email: "Ada@Example.com",
  company: "Analytical Engines",
  phone: "+44 20 7946 0000",
  cooperation: ["buy", "api"],
  topic: "product",
  message: "We want an API integration for our catalog.",
  consent: true,
  locale: "zh-CN",
  page: "/zh-CN/pricing",
  honeypot: "",
};

const savedAt = new Date("2026-11-27T19:08:00.000Z");

function deps(saved: LeadSave[], mails: LeadDelivery[], recorded: { confirmSent: boolean; notifySent: boolean }[]) {
  return {
    origin: "https://xoomotion.com",
    recipient: () => "owner@xoomotion.test",
    save: async (row: LeadSave) => {
      saved.push(row);
      return { id: "lead_ref_1", createdAt: savedAt, reference: "AB12CD34" };
    },
    deliver: async (mail: LeadDelivery) => {
      mails.push(mail);
      if (mail.kind === "notify") throw new Error("mailbox down");
      return true;
    },
    record: async (_id: string, flags: { confirmSent: boolean; notifySent: boolean }) => {
      recorded.push(flags);
    },
  };
}

test("lead API saves the lead and still succeeds when notification mail fails", async () => {
  const saved: LeadSave[] = [];
  const mails: LeadDelivery[] = [];
  const recorded: { confirmSent: boolean; notifySent: boolean }[] = [];
  const result = await acceptLead(good, { ip: "203.0.113.10", userAgent: "TestAgent/1", rateOk: true }, deps(saved, mails, recorded));
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true, reference: "AB12CD34" });
  assert.equal(saved[0]?.topic, "product");
  assert.equal(saved.length, 1);
  assert.equal(mails.length, 2);
  const confirm = mails[0];
  const notify = mails[1];
  assert.equal(confirm?.kind, "confirm");
  assert.equal(confirm?.to, "ada@example.com");
  assert.equal(confirm?.replyTo, "owner@xoomotion.test");
  assert.match(confirm?.subject ?? "", /留言/);
  assert.match(confirm?.text ?? "", /1 个工作日内/);
  assert.match(confirm?.html ?? "", /购买视频/);
  assert.equal(notify?.kind, "notify");
  assert.equal(notify?.to, "owner@xoomotion.test");
  assert.equal(notify?.replyTo, "ada@example.com");
  assert.equal(notify?.subject, "[XOOMOTION 留言] Buy videos / API or technical integration - Ada Lovelace");
  assert.match(notify?.text ?? "", /https:\/\/xoomotion.com\/en\/admin\/leads/);
  assert.match(notify?.text ?? "", /https:\/\/xoomotion.com\/zh-CN\/pricing/);
  assert.equal(notify?.text.includes("203.0.113.10"), false);
  assert.deepEqual(recorded, [{ confirmSent: true, notifySent: false }]);
  assert.equal(saved[0]?.email, "ada@example.com");
  assert.equal(saved[0]?.ipHash, hashLeadIp("203.0.113.10"));
  assert.equal(saved[0]?.ipHash.includes("203.0.113.10"), false);
});

test("a rate limit blocks both emails", async () => {
  let mailed = 0;
  const result = await acceptLead(good, { ip: "203.0.113.10", userAgent: "", rateOk: false }, {
    origin: "https://xoomotion.com",
    recipient: () => "owner@xoomotion.test",
    save: async () => ({ id: "x", createdAt: savedAt, reference: "AB12CD34" }),
    deliver: async () => {
      mailed += 1;
      return true;
    },
    record: async () => undefined,
  });
  assert.equal(result.status, 429);
  assert.equal(mailed, 0);
});

test("lead API rejects a missing email and does not save", async () => {
  let saved = 0;
  const result = await acceptLead({ ...good, email: "" }, { ip: "203.0.113.10", userAgent: "", rateOk: true }, {
    save: async () => {
      saved += 1;
      return { id: "x", createdAt: savedAt, reference: "AB12CD34" };
    },
    recipient: () => "owner@xoomotion.test",
    deliver: async () => true,
    record: async () => undefined,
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
      return { id: "x", createdAt: savedAt, reference: "AB12CD34" };
    },
    recipient: () => "owner@xoomotion.test",
    deliver: async () => {
      mailed += 1;
      return true;
    },
    record: async () => undefined,
  });
  assert.equal(leadIssue({ ...good, honeypot: "https://spam.example" }), "honeypot");
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true, ignored: true });
  assert.equal(saved, 0);
  assert.equal(mailed, 0);
});

test("lead emails escape input and stay in the visitor locale", () => {
  const fields = {
    id: "lead_<id>",
    reference: "AB12CD34",
    topic: "product" as const,
    createdAt: savedAt,
    name: "Ada <script>",
    email: "ada@example.com",
    company: 'A & "B"',
    phone: "+1 202",
    cooperation: ["buy", "api"] as CooperationType[],
    message: "Line one\n<script>alert(1)</script>",
    locale: "zh-CN" as const,
    page: "/zh-CN/pricing",
    origin: "https://xoomotion.com",
  };
  const zh = renderLeadConfirmation(fields);
  const en = renderLeadConfirmation({ ...fields, locale: "en", name: "Ada <b>" });
  const note = renderLeadNotification(fields);
  assert.match(zh.html, /我们已收到你的留言，会在 1 个工作日内回复/);
  assert.match(zh.html, /Ada &lt;script&gt;/);
  assert.match(zh.html, /A &amp; &quot;B&quot;/);
  assert.equal(zh.html.includes("<script>"), false);
  assert.match(zh.html, /xoomotion-logo-horizontal\.png/);
  assert.match(zh.text, /2026-11-27 19:08 UTC/);
  assert.match(zh.text, /AB12CD34/);
  assert.match(zh.text, /产品/);
  assert.match(en.subject, /We received your XOOMOTION message/);
  assert.match(en.html, /will reply within 1 business day/);
  assert.match(en.html, /Ada &lt;b&gt;/);
  assert.match(note.html, /https:\/\/xoomotion.com\/en\/admin\/leads/);
  assert.match(note.text, /Locale: zh-CN/);
  assert.equal(note.html.includes("<script>alert"), false);
  const english = renderLeadConfirmation({ ...fields, locale: "en" }).subject;
  for (const locale of LOCALES) {
    const message = renderLeadConfirmation({ ...fields, locale });
    assert.equal(message.subject.length > 0, true, locale);
    assert.match(message.html, /数字魔动/);
    if (locale !== "en") assert.notEqual(message.subject, english, locale);
  }
});

test("lead notify uses the administrator inbox when alert env vars are unset", () => {
  const previousLead = process.env.LEAD_NOTIFY_EMAIL;
  const previousAdmin = process.env.ADMIN_ALERT_EMAIL;
  delete process.env.LEAD_NOTIFY_EMAIL;
  delete process.env.ADMIN_ALERT_EMAIL;
  try {
    assert.equal(leadNotifyRecipient(), DEFAULT_LEAD_NOTIFY_EMAIL);
    assert.equal(DEFAULT_LEAD_NOTIFY_EMAIL, "jasonman88@gmail.com");
  } finally {
    if (previousLead === undefined) delete process.env.LEAD_NOTIFY_EMAIL;
    else process.env.LEAD_NOTIFY_EMAIL = previousLead;
    if (previousAdmin === undefined) delete process.env.ADMIN_ALERT_EMAIL;
    else process.env.ADMIN_ALERT_EMAIL = previousAdmin;
  }
  process.env.LEAD_NOTIFY_EMAIL = "desk@example.com";
  delete process.env.ADMIN_ALERT_EMAIL;
  try {
    assert.equal(leadNotifyRecipient(), "jasonman88@gmail.com");
  } finally {
    if (previousLead === undefined) delete process.env.LEAD_NOTIFY_EMAIL;
    else process.env.LEAD_NOTIFY_EMAIL = previousLead;
    if (previousAdmin === undefined) delete process.env.ADMIN_ALERT_EMAIL;
    else process.env.ADMIN_ALERT_EMAIL = previousAdmin;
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
