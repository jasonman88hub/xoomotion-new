import assert from "node:assert/strict";
import { test } from "node:test";
import { grantPaidCheckout } from "@/lib/billing";
import { purchaseStyles, queueRender } from "@/lib/jobs";
import { getPrisma } from "@/lib/prisma";
import { settleOrderRefund } from "@/lib/refunds";
import { loadEnv } from "@/scripts/load-env";

loadEnv();

const script = (title: string) => ({
  provider: "template",
  versions: [
    {
      title,
      language: "en",
      scenes: [{ id: "scene-1", narration: "A short line.", caption: "Short", zoom: true }],
      endCard: { headline: "Hi", url: "https://example.com", contact: "a@example.com", logoText: "X" },
    },
  ],
});

async function fixtureUser(credits: number) {
  const prisma = getPrisma()!;
  const user = await prisma.user.create({
    data: { email: `gating-${Date.now()}-${Math.random().toString(36).slice(2)}@xoomotion.test`, credits },
  });
  if (credits > 0) {
    await prisma.creditLedger.create({ data: { userId: user.id, delta: credits, tier: "pack1", reason: "fixture" } });
  }
  return user;
}

async function cleanup(userId: string) {
  const prisma = getPrisma()!;
  await prisma.order.deleteMany({ where: { userId } });
  await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
}

test("parallel style purchases cannot spend one credit twice", async (t) => {
  const prisma = getPrisma();
  if (!prisma) return t.skip("DATABASE_URL is not set");
  const user = await fixtureUser(1);
  try {
    const jobs = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        prisma.job.create({
          data: {
            userId: user.id,
            title: `j${i}`,
            sourceType: "url",
            sourceUrl: "https://example.com",
            languages: '["en"]',
            status: "choosing",
            variantsJson: JSON.stringify({ professional: script("p"), friendly: script("f"), storytelling: script("s") }),
          },
        }),
      ),
    );
    await Promise.allSettled(jobs.map((job) => purchaseStyles(job.id, user.id, ["professional"])));
    const queued = await prisma.job.count({ where: { userId: user.id, status: "queued" } });
    const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    assert.equal(queued, 1);
    assert.equal(fresh.credits, 0);
    // Leave nothing queued for a live worker to pick up.
    await prisma.job.updateMany({ where: { userId: user.id }, data: { status: "canceled" } });
  } finally {
    await cleanup(user.id);
  }
});

test("parallel re-renders cannot spend one credit twice", async (t) => {
  const prisma = getPrisma();
  if (!prisma) return t.skip("DATABASE_URL is not set");
  const user = await fixtureUser(1);
  try {
    const jobs = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        prisma.job.create({
          data: {
            userId: user.id,
            title: `r${i}`,
            sourceType: "url",
            sourceUrl: "https://example.com",
            languages: '["en"]',
            status: "script_ready",
            style: "professional",
            musicId: "tech",
            scriptJson: JSON.stringify(script("r")),
          },
        }),
      ),
    );
    await Promise.allSettled(jobs.map((job) => queueRender(job.id, user.id)));
    const queued = await prisma.job.count({ where: { userId: user.id, status: "queued" } });
    const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    assert.equal(queued, 1);
    assert.equal(fresh.credits, 0);
    await prisma.job.updateMany({ where: { userId: user.id }, data: { status: "canceled" } });
  } finally {
    await cleanup(user.id);
  }
});

test("reloading the success page after a dispute or partial refund grants nothing", async (t) => {
  const prisma = getPrisma();
  if (!prisma) return t.skip("DATABASE_URL is not set");
  for (const kind of ["dispute", "partial"] as const) {
    const user = await fixtureUser(0);
    try {
      const input = {
        sessionId: `cs_test_${user.id}`,
        planId: "pack6",
        email: user.email,
        userId: user.id,
        amount: 3990,
        currency: "usd",
        paymentIntentId: `pi_${user.id}`,
      };
      assert.equal((await grantPaidCheckout(prisma, input)).granted, true);
      await settleOrderRefund(prisma, {
        paymentIntentId: input.paymentIntentId,
        stripeRefundId: `${kind}_${user.id}`,
        disputeId: kind === "dispute" ? `dp_${user.id}` : undefined,
        kind,
        amount: kind === "partial" ? 1000 : undefined,
      });
      const beforeReload: { credits: number } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      const again = await grantPaidCheckout(prisma, input);
      const afterReload: { credits: number } = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
      assert.equal(again.granted, false, kind);
      assert.equal(afterReload.credits, beforeReload.credits, kind);
    } finally {
      await cleanup(user.id);
    }
  }
});
