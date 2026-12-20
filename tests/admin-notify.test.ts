import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  adminNotifyRecipient,
  DEFAULT_ADMIN_NOTIFY_EMAIL,
  notifyAdminInquiry,
  notifyAdminPaidCheckout,
  renderInquiryAdminMail,
  renderPaidCheckoutAdminMail,
  type AdminMail,
  type PaidNotifyOrder,
} from "@/lib/admin-notify";
import { acceptLead, type LeadDelivery, type LeadSave } from "@/lib/support/lead";
import { acceptInquiry, type InquirySave, type SavedInquiryRow } from "@/lib/support/inquiry-submit";

const paidAt = new Date("2026-12-20T09:00:00.000Z");

function paidOrder(overrides: Partial<PaidNotifyOrder> = {}): PaidNotifyOrder {
  return {
    id: "ord_123",
    email: "buyer@example.com",
    planId: "pack3",
    amount: 2490,
    currency: "usd",
    videosGranted: 3,
    userId: "user_1",
    status: "paid",
    paidAt,
    stripeCheckoutSessionId: "cs_test_123",
    ...overrides,
  };
}

function memoryClaim() {
  const claimed = new Set<string>();
  return {
    claimed,
    claim: async (orderId: string) => {
      if (claimed.has(orderId)) return false;
      claimed.add(orderId);
      return true;
    },
    release: async (orderId: string) => {
      claimed.delete(orderId);
    },
  };
}

test("administrator alerts default to jasonman88@gmail.com when alert env vars are unset", () => {
  const previousAdmin = process.env.ADMIN_ALERT_EMAIL;
  const previousLead = process.env.LEAD_NOTIFY_EMAIL;
  delete process.env.ADMIN_ALERT_EMAIL;
  delete process.env.LEAD_NOTIFY_EMAIL;
  try {
    assert.equal(DEFAULT_ADMIN_NOTIFY_EMAIL, "jasonman88@gmail.com");
    assert.equal(adminNotifyRecipient(), "jasonman88@gmail.com");
  } finally {
    if (previousAdmin === undefined) delete process.env.ADMIN_ALERT_EMAIL;
    else process.env.ADMIN_ALERT_EMAIL = previousAdmin;
    if (previousLead === undefined) delete process.env.LEAD_NOTIFY_EMAIL;
    else process.env.LEAD_NOTIFY_EMAIL = previousLead;
  }
});

test("one admin email is sent when the webhook and the success page both finish the same paid checkout", async () => {
  const mails: AdminMail[] = [];
  const store = memoryClaim();
  const order = paidOrder();
  const deps = {
    ...store,
    send: async (mail: AdminMail) => {
      mails.push(mail);
      return true;
    },
    recipient: () => "jasonman88@gmail.com",
  };
  assert.equal(await notifyAdminPaidCheckout(order, deps), true);
  assert.equal(await notifyAdminPaidCheckout(order, deps), false);
  assert.equal(await notifyAdminPaidCheckout(order, deps), false);
  assert.equal(mails.length, 1);
  assert.equal(mails[0]?.to, "jasonman88@gmail.com");
  assert.match(mails[0]?.text ?? "", /Buyer email: buyer@example.com/);
  assert.match(mails[0]?.text ?? "", /Pack: pack3 \(3 videos\)/);
  assert.match(mails[0]?.text ?? "", /Amount: 2490 USD/);
  assert.match(mails[0]?.text ?? "", /Currency: USD/);
  assert.match(mails[0]?.text ?? "", /Credits added: 3/);
  assert.match(mails[0]?.text ?? "", /Order id: ord_123/);
  assert.match(mails[0]?.text ?? "", /Time: 2026-12-20 09:00 UTC/);
});

test("a paid checkout with no matching account still emails the admin and says credits were not added", async () => {
  const mails: AdminMail[] = [];
  const store = memoryClaim();
  const order = paidOrder({ userId: null, videosGranted: 3 });
  const rendered = renderPaidCheckoutAdminMail(order);
  assert.match(rendered.subject, /credits not added/);
  assert.match(rendered.text, /credits were not added because no matching account was found/);
  assert.match(rendered.text, /Credits added: 0/);
  const deps = {
    ...store,
    send: async (mail: AdminMail) => {
      mails.push(mail);
      return true;
    },
  };
  assert.equal(await notifyAdminPaidCheckout(order, deps), true);
  assert.equal(await notifyAdminPaidCheckout(order, deps), false);
  assert.equal(mails.length, 1);
  assert.match(mails[0]?.text ?? "", /credits were not added/);
});

test("a failed admin payment email does not throw and can be retried", async () => {
  const store = memoryClaim();
  const order = paidOrder();
  const failed = await notifyAdminPaidCheckout(order, {
    ...store,
    send: async () => {
      throw new Error("mailbox down");
    },
  });
  assert.equal(failed, false);
  assert.equal(store.claimed.has(order.id), false);
  const mails: AdminMail[] = [];
  const retried = await notifyAdminPaidCheckout(order, {
    ...store,
    send: async (mail: AdminMail) => {
      mails.push(mail);
      return true;
    },
  });
  assert.equal(retried, true);
  assert.equal(mails.length, 1);
});

test("the support inquiry form emails the admin and still succeeds when mail fails", async () => {
  const saved: InquirySave[] = [];
  const mails: AdminMail[] = [];
  const createdAt = new Date("2026-12-20T10:15:00.000Z");
  const previousAdmin = process.env.ADMIN_ALERT_EMAIL;
  const previousLead = process.env.LEAD_NOTIFY_EMAIL;
  delete process.env.ADMIN_ALERT_EMAIL;
  delete process.env.LEAD_NOTIFY_EMAIL;
  const result = await acceptInquiry(
    {
      name: "Lin",
      email: "Lin@Example.com",
      company: "Northwind",
      topic: "pricing",
      message: "Need a quote for 20 videos.",
      locale: "zh-CN",
      page: "/zh-CN/pricing",
      conversationId: "conv_1",
    },
    { rateOk: true },
    {
      save: async (row) => {
        saved.push(row);
        const stored: SavedInquiryRow = {
          id: "inq_1",
          reference: "AB12CD34",
          createdAt,
          conversationId: row.conversationId ?? null,
          ...row,
        };
        return stored;
      },
      send: async (mail) => {
        mails.push(mail);
        throw new Error("mailbox down");
      },
    },
  );
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true, reference: "AB12CD34" });
  assert.equal(saved.length, 1);
  assert.equal(saved[0]?.email, "lin@example.com");
  assert.equal(mails.length, 1);
  assert.equal(mails[0]?.to, "jasonman88@gmail.com");
  assert.match(mails[0]?.text ?? "", /Name: Lin/);
  assert.match(mails[0]?.text ?? "", /Email: lin@example.com/);
  assert.match(mails[0]?.text ?? "", /Message: Need a quote for 20 videos./);
  assert.match(mails[0]?.text ?? "", /Company: Northwind/);
  assert.match(mails[0]?.text ?? "", /Topic: Pricing/);
  assert.match(mails[0]?.text ?? "", /Locale: zh-CN/);
  assert.match(mails[0]?.text ?? "", /Page: \/zh-CN\/pricing/);
  assert.match(mails[0]?.text ?? "", /Reference: AB12CD34/);
  assert.match(mails[0]?.text ?? "", /Conversation: conv_1/);
  assert.match(mails[0]?.text ?? "", /Time: 2026-12-20 10:15 UTC/);
  assert.match(mails[0]?.text ?? "", /Support inquiry form/);
  if (previousAdmin === undefined) delete process.env.ADMIN_ALERT_EMAIL;
  else process.env.ADMIN_ALERT_EMAIL = previousAdmin;
  if (previousLead === undefined) delete process.env.LEAD_NOTIFY_EMAIL;
  else process.env.LEAD_NOTIFY_EMAIL = previousLead;
});

test("the contact and lead form emails the administrator with every collected field", async () => {
  const saved: LeadSave[] = [];
  const mails: LeadDelivery[] = [];
  const previousAdmin = process.env.ADMIN_ALERT_EMAIL;
  const previousLead = process.env.LEAD_NOTIFY_EMAIL;
  delete process.env.ADMIN_ALERT_EMAIL;
  delete process.env.LEAD_NOTIFY_EMAIL;
  try {
    const result = await acceptLead(
      {
        name: "Ada Lovelace",
        email: "Ada@Example.com",
        company: "Analytical Engines",
        phone: "+44 20 7946 0000",
        cooperation: ["buy", "api"],
        topic: "product",
        message: "We want an API integration for our catalog.",
        consent: true,
        locale: "en",
        page: "/en/contact",
      },
      { ip: "203.0.113.10", userAgent: "TestAgent/1", rateOk: true },
      {
        origin: "https://xoomotion.com",
        recipient: adminNotifyRecipient,
        save: async (row) => {
          saved.push(row);
          return { id: "lead_1", createdAt: paidAt, reference: "LEAD1234" };
        },
        deliver: async (mail) => {
          mails.push(mail);
          return true;
        },
        record: async () => undefined,
      },
    );
    assert.equal(result.status, 200);
    assert.equal(saved.length, 1);
    const notify = mails.find((mail) => mail.kind === "notify");
    assert.equal(notify?.to, "jasonman88@gmail.com");
    assert.match(notify?.text ?? "", /Ada Lovelace/);
    assert.match(notify?.text ?? "", /ada@example.com/);
    assert.match(notify?.text ?? "", /We want an API integration for our catalog./);
    assert.match(notify?.text ?? "", /Analytical Engines/);
    assert.match(notify?.text ?? "", /\+44 20 7946 0000/);
    assert.match(notify?.text ?? "", /2026-12-20 09:00 UTC/);
  } finally {
    if (previousAdmin === undefined) delete process.env.ADMIN_ALERT_EMAIL;
    else process.env.ADMIN_ALERT_EMAIL = previousAdmin;
    if (previousLead === undefined) delete process.env.LEAD_NOTIFY_EMAIL;
    else process.env.LEAD_NOTIFY_EMAIL = previousLead;
  }
});

test("inquiry mail includes the visitor fields and escapes HTML", async () => {
  const rendered = renderInquiryAdminMail({
    source: "inquiry",
    name: "Ada <script>",
    email: "ada@example.com",
    message: "Hello\n<script>alert(1)</script>",
    createdAt: paidAt,
    company: 'A & "B"',
  });
  assert.match(rendered.html, /Ada &lt;script&gt;/);
  assert.equal(rendered.html.includes("<script>alert"), false);
  const sent = await notifyAdminInquiry(
    {
      source: "lead",
      name: "Ada",
      email: "ada@example.com",
      message: "Hi",
      createdAt: paidAt,
    },
    {
      send: async () => true,
      recipient: () => "jasonman88@gmail.com",
    },
  );
  assert.equal(sent, true);
});

test("webhook and checkout success both notify the administrator after a paid grant", () => {
  const webhook = readFileSync(new URL("../app/api/stripe/webhook/route.ts", import.meta.url), "utf8");
  const success = readFileSync(new URL("../app/[locale]/checkout/success/page.tsx", import.meta.url), "utf8");
  assert.match(webhook, /notifyAdminPaidOrder/);
  assert.match(success, /notifyAdminPaidOrder/);
  assert.match(webhook, /notifyAdminUnmatchedCheckout/);
  assert.match(success, /notifyAdminUnmatchedCheckout/);
  assert.match(webhook, /grantPaidCheckout/);
  assert.match(success, /grantPaidCheckout/);
});
