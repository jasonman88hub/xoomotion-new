import assert from "node:assert/strict";
import { test } from "node:test";
import { shouldGrantCheckout } from "@/lib/billing";
import { buyResumePath, checkoutFailure, checkoutFailureCopy, signInToBuyPath } from "@/lib/checkout";
import { en } from "@/lib/i18n/en";
import { zhCN } from "@/lib/i18n/zh-CN";
import { zhTW } from "@/lib/i18n/zh-TW";
import { safePath } from "@/lib/redirects";
import { csvCell, orderWhere, ordersCsv, pageWindow, parseOrderFilters, userWhere } from "@/lib/orders";
import { planClawback, refundLedgerNote } from "@/lib/refunds";
import { outputObjectKey, readR2Config, storageBackend } from "@/lib/storage";

test("refund clawback never goes below zero and records the shortfall", () => {
  assert.deepEqual(planClawback({ granted: 6, tierBalance: 6, userCredits: 6 }), { clawed: 6, shortfall: 0 });
  assert.deepEqual(planClawback({ granted: 6, tierBalance: 2, userCredits: 2 }), { clawed: 2, shortfall: 4 });
  assert.deepEqual(planClawback({ granted: 3, tierBalance: 0, userCredits: 5 }), { clawed: 0, shortfall: 3 });
  assert.deepEqual(planClawback({ granted: 3, tierBalance: 3, userCredits: 1 }), { clawed: 1, shortfall: 2 });
  assert.deepEqual(planClawback({ granted: 3, tierBalance: -4, userCredits: -1 }), { clawed: 0, shortfall: 3 });
  assert.equal(refundLedgerNote({ clawed: 1, shortfall: 2, reason: "Asked" }), "Removed 1. Shortfall 2. Asked");
});

test("a refunded checkout is not granted again", () => {
  assert.equal(shouldGrantCheckout(undefined), true);
  assert.equal(shouldGrantCheckout("pending"), true);
  assert.equal(shouldGrantCheckout("paid"), false);
  assert.equal(shouldGrantCheckout("refunded"), false);
});

test("order pages walk past the old 50 row cap", () => {
  const page = pageWindow(4, 120);
  assert.equal(page.skip, 60);
  assert.equal(page.take, 20);
  assert.ok(page.skip + page.take > 50);
  assert.equal(pageWindow(99, 30).page, 2);
  const filters = parseOrderFilters({
    status: "refunded",
    pack: "pack6",
    from: "2026-11-01",
    to: "2026-11-25",
    q: "  mina@xoomotion.test  ",
    page: "0",
  });
  assert.equal(filters.status, "refunded");
  assert.equal(filters.pack, "pack6");
  assert.equal(filters.q, "mina@xoomotion.test");
  assert.equal(filters.from?.toISOString(), "2026-11-01T00:00:00.000Z");
  assert.equal(filters.to?.toISOString(), "2026-11-25T23:59:59.999Z");
  const ignored = parseOrderFilters({ status: "nope", from: "2026-02-31", q: "   " });
  assert.equal(ignored.status, undefined);
  assert.equal(ignored.from, undefined);
  assert.equal(ignored.q, undefined);
  const where = orderWhere(filters);
  assert.equal(where.status, "refunded");
  assert.equal(where.planId, "pack6");
  assert.equal(where.OR?.length, 2);
  assert.deepEqual(userWhere(" Mina "), {
    OR: [
      { email: { contains: "Mina", mode: "insensitive" } },
      { name: { contains: "Mina", mode: "insensitive" } },
    ],
  });
});

test("order csv keeps commas and formula characters inside cells", () => {
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell("=cmd"), "'=cmd");
  const csv = ordersCsv([
    {
      id: "ord_1",
      email: "a@example.com",
      planId: "pack1",
      amount: 990,
      currency: "usd",
      status: "refunded",
      videosGranted: 1,
      refundShortfall: 1,
      stripeCheckoutSessionId: "cs_test",
      stripePaymentIntentId: "pi_test",
      stripeRefundId: null,
      createdAt: new Date("2026-11-01T00:00:00.000Z"),
      paidAt: new Date("2026-11-01T00:00:00.000Z"),
      refundedAt: null,
    },
  ]);
  assert.match(csv, /ord_1,a@example.com,pack1,990,usd,refunded,1,1,cs_test,pi_test,/);
});

test("checkout errors are explained in each language and sign-in returns to the pack", () => {
  for (const dictionary of [en, zhCN, zhTW]) {
    for (const code of ["stripe", "price", "session"] as const) {
      const copy = checkoutFailureCopy(code, dictionary.checkout);
      assert.equal(copy.title, dictionary.checkout.errorTitle);
      assert.ok(copy.body.length > 8);
    }
  }
  assert.notEqual(en.checkout.errorStripe, zhCN.checkout.errorStripe);
  assert.notEqual(zhCN.checkout.signInToBuy, zhTW.checkout.signInToBuy);
  assert.equal(en.checkout.paymentsSoon.length > 0, true);
  assert.equal(checkoutFailure("stripe"), "stripe");
  assert.equal(checkoutFailure("other"), null);
  const next = buyResumePath("zh-TW", "pack3");
  assert.equal(safePath("zh-TW", next), next);
  assert.match(signInToBuyPath("en", "pack1"), /login\?next=/);
  assert.match(decodeURIComponent(signInToBuyPath("en", "pack1")), /plan=pack1/);
});

test("r2 is selected only when the bucket settings are complete", () => {
  const keys = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_BASE_URL"] as const;
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    for (const key of keys) delete process.env[key];
    assert.equal(storageBackend(), "local");
    assert.equal(readR2Config(), null);
    process.env.R2_ACCOUNT_ID = "acct";
    process.env.R2_ACCESS_KEY_ID = "key";
    process.env.R2_SECRET_ACCESS_KEY = "secret";
    assert.equal(storageBackend(), "local");
    process.env.R2_BUCKET = "videos";
    assert.equal(storageBackend(), "r2-signed");
    process.env.R2_PUBLIC_BASE_URL = "https://videos.example/";
    assert.equal(storageBackend(), "r2-public");
    assert.equal(readR2Config()?.publicBaseUrl, "https://videos.example");
    assert.equal(outputObjectKey("job_1", "landscape-en.mp4"), "jobs/job_1/landscape-en.mp4");
    assert.throws(() => outputObjectKey("../job", "a.mp4"));
    assert.throws(() => outputObjectKey("job", "../a.mp4"));
  } finally {
    for (const key of keys) {
      const value = previous[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
