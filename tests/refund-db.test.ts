import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword } from "@/lib/auth";
import { setAccountDisabled } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";
import { settleOrderRefund } from "@/lib/refunds";
import { loadEnv } from "@/scripts/load-env";

loadEnv();

test("refund settlement claws credits once and disable signs the account out", async (t) => {
  const prisma = getPrisma();
  if (!prisma) {
    t.skip("DATABASE_URL is not set");
    return;
  }
  const email = `refund-${Date.now()}@xoomotion.test`;
  const user = await prisma.user.create({
    data: {
      email,
      name: "Refund Fixture",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 2,
      role: "customer",
    },
  });
  const order = await prisma.order.create({
    data: {
      userId: user.id,
      email,
      planId: "pack3",
      amount: 2490,
      currency: "usd",
      status: "paid",
      videosGranted: 3,
      stripeCheckoutSessionId: `cs_${user.id}`,
      stripePaymentIntentId: `pi_${user.id}`,
      paidAt: new Date(),
    },
  });
  await prisma.creditLedger.create({
    data: { userId: user.id, delta: 3, tier: "pack3", reason: "checkout:pack3", orderId: order.id },
  });
  await prisma.session.create({
    data: { userId: user.id, tokenHash: `hash_${user.id}`, expiresAt: new Date(Date.now() + 86400000) },
  });
  try {
    const first = await settleOrderRefund(prisma, {
      orderId: order.id,
      stripeRefundId: `re_${user.id}`,
      reason: "Customer changed their mind",
      actorId: user.id,
    });
    assert.equal(first.ok, true);
    if (first.ok) {
      assert.equal(first.already, false);
      assert.equal(first.clawed, 2);
      assert.equal(first.shortfall, 1);
    }
    const saved = await prisma.order.findUnique({ where: { id: order.id } });
    const after = await prisma.user.findUnique({ where: { id: user.id } });
    assert.equal(saved?.status, "refunded");
    assert.equal(saved?.refundShortfall, 1);
    assert.equal(saved?.refundReason, "Customer changed their mind");
    assert.equal(after?.credits, 0);
    const ledger = await prisma.creditLedger.findMany({ where: { orderId: order.id, reason: "refund" } });
    assert.equal(ledger.length, 1);
    assert.equal(ledger[0]?.delta, -2);
    assert.match(ledger[0]?.note ?? "", /Shortfall 1/);

    const second = await settleOrderRefund(prisma, { paymentIntentId: `pi_${user.id}`, reason: "again" });
    assert.equal(second.ok, true);
    if (second.ok) assert.equal(second.already, true);
    const ledgerAfter = await prisma.creditLedger.count({ where: { orderId: order.id, reason: "refund" } });
    assert.equal(ledgerAfter, 1);
    const still = await prisma.user.findUnique({ where: { id: user.id } });
    assert.equal(still?.credits, 0);

    const disabled = await setAccountDisabled({ actorId: "someone-else", userId: user.id, disabled: true });
    assert.equal(disabled.ok, true);
    const blocked = await prisma.user.findUnique({ where: { id: user.id } });
    const sessions = await prisma.session.count({ where: { userId: user.id } });
    assert.equal(blocked?.disabled, true);
    assert.equal(sessions, 0);
    const self = await setAccountDisabled({ actorId: user.id, userId: user.id, disabled: true });
    assert.equal(self.ok, false);
    if (!self.ok) assert.equal(self.reason, "self");
  } finally {
    await prisma.creditLedger.deleteMany({ where: { userId: user.id } });
    await prisma.session.deleteMany({ where: { userId: user.id } });
    await prisma.order.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
});
