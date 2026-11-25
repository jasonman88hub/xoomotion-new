import type { PrismaClient } from "@prisma/client";
import { creditBalances, isCreditTier, type CreditTier } from "@/lib/tiers";

export function planClawback(input: { granted: number; tierBalance: number; userCredits: number }) {
  const granted = Math.max(0, Math.floor(input.granted));
  const available = Math.max(0, Math.min(Math.floor(input.tierBalance), Math.floor(input.userCredits)));
  const clawed = Math.min(granted, available);
  return { clawed, shortfall: granted - clawed };
}

export function refundLedgerNote(input: { clawed: number; shortfall: number; reason?: string | null }) {
  const parts = [`Removed ${input.clawed}.`, `Shortfall ${input.shortfall}.`];
  const reason = input.reason?.trim();
  if (reason) parts.push(reason);
  return parts.join(" ");
}

type SettleInput = {
  orderId?: string;
  paymentIntentId?: string | null;
  stripeRefundId?: string | null;
  reason?: string | null;
  actorId?: string | null;
};

export async function settleOrderRefund(prisma: PrismaClient, input: SettleInput) {
  return prisma.$transaction(async (tx) => {
    const order = input.orderId
      ? await tx.order.findUnique({ where: { id: input.orderId } })
      : input.paymentIntentId
        ? await tx.order.findFirst({ where: { stripePaymentIntentId: input.paymentIntentId } })
        : null;
    if (!order) return { ok: false as const, reason: "missing" as const };

    if (order.status === "refunded") {
      if (input.reason || input.actorId || input.stripeRefundId) {
        await tx.order.update({
          where: { id: order.id },
          data: {
            ...(input.reason ? { refundReason: input.reason.slice(0, 500) } : {}),
            ...(input.actorId ? { refundActorId: input.actorId } : {}),
            ...(input.stripeRefundId ? { stripeRefundId: input.stripeRefundId } : {}),
          },
        });
      }
      return {
        ok: true as const,
        already: true,
        orderId: order.id,
        shortfall: order.refundShortfall,
        clawed: Math.max(0, order.videosGranted - order.refundShortfall),
      };
    }

    if (order.status !== "paid") return { ok: false as const, reason: "status" as const };

    const claimed = await tx.order.updateMany({
      where: { id: order.id, status: "paid" },
      data: {
        status: "refunded",
        refundedAt: new Date(),
        ...(input.reason ? { refundReason: input.reason.slice(0, 500) } : {}),
        ...(input.actorId ? { refundActorId: input.actorId } : {}),
        ...(input.stripeRefundId ? { stripeRefundId: input.stripeRefundId } : {}),
      },
    });
    if (claimed.count === 0) {
      const fresh = await tx.order.findUnique({ where: { id: order.id } });
      return {
        ok: true as const,
        already: true,
        orderId: order.id,
        shortfall: fresh?.refundShortfall ?? 0,
        clawed: Math.max(0, (fresh?.videosGranted ?? 0) - (fresh?.refundShortfall ?? 0)),
      };
    }

    const grants = await tx.creditLedger.findMany({
      where: { orderId: order.id, delta: { gt: 0 } },
    });
    const granted = grants.reduce((sum, row) => sum + row.delta, 0);
    const grantTier = grants[0]?.tier;
    const tier: CreditTier = isCreditTier(grantTier) ? grantTier : isCreditTier(order.planId) ? order.planId : "pack1";

    let clawed = 0;
    let shortfall = 0;
    if (order.userId && granted > 0) {
      const user = await tx.user.findUnique({ where: { id: order.userId } });
      if (user) {
        const balances = await creditBalances(tx, user.id, user.credits);
        const planned = planClawback({
          granted,
          tierBalance: balances[tier],
          userCredits: user.credits,
        });
        clawed = planned.clawed;
        shortfall = planned.shortfall;
        if (clawed > 0) {
          const taken = await tx.user.updateMany({
            where: { id: user.id, credits: { gte: clawed } },
            data: { credits: { decrement: clawed } },
          });
          if (taken.count === 0) {
            const fresh = await tx.user.findUnique({ where: { id: user.id } });
            const again = await creditBalances(tx, user.id, fresh?.credits ?? 0);
            const retry = planClawback({
              granted,
              tierBalance: again[tier],
              userCredits: fresh?.credits ?? 0,
            });
            clawed = retry.clawed;
            shortfall = retry.shortfall;
            if (clawed > 0) {
              const second = await tx.user.updateMany({
                where: { id: user.id, credits: { gte: clawed } },
                data: { credits: { decrement: clawed } },
              });
              if (second.count === 0) {
                clawed = 0;
                shortfall = granted;
              }
            }
          }
        }
        await tx.creditLedger.create({
          data: {
            userId: user.id,
            delta: -clawed,
            tier,
            reason: "refund",
            note: refundLedgerNote({ clawed, shortfall, reason: input.reason }),
            actorId: input.actorId ?? undefined,
            orderId: order.id,
          },
        });
      } else {
        shortfall = granted;
      }
    }

    await tx.order.update({
      where: { id: order.id },
      data: { refundShortfall: shortfall },
    });

    return { ok: true as const, already: false, orderId: order.id, shortfall, clawed };
  });
}
