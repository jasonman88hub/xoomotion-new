import type { PrismaClient } from "@prisma/client";
import { recordEvent } from "@/lib/events";
import { creditBalances, isCreditTier, type CreditTier } from "@/lib/tiers";

export function planClawback(input: { granted: number; tierBalance: number; userCredits: number }) {
  const granted = Math.max(0, Math.floor(input.granted));
  const available = Math.max(0, Math.min(Math.floor(input.tierBalance), Math.floor(input.userCredits)));
  const clawed = Math.min(granted, available);
  return { clawed, shortfall: granted - clawed };
}

export function refundLedgerNote(input: {
  clawed: number;
  shortfall: number;
  reason?: string | null;
  refundId?: string | null;
}) {
  const parts = [`Removed ${input.clawed}.`, `Shortfall ${input.shortfall}.`];
  const reason = input.reason?.trim();
  if (reason) parts.push(reason);
  if (input.refundId) parts.push(`id:${input.refundId}`);
  return parts.join(" ");
}

export function proportionalCredits(granted: number, refundedAmount: number, orderAmount: number) {
  if (granted <= 0 || orderAmount <= 0 || refundedAmount <= 0) return 0;
  const covered = Math.min(orderAmount, Math.max(0, refundedAmount));
  return Math.min(granted, Math.floor((granted * covered) / orderAmount));
}

type SettleInput = {
  orderId?: string;
  paymentIntentId?: string | null;
  stripeRefundId?: string | null;
  reason?: string | null;
  actorId?: string | null;
  kind?: "full" | "partial" | "dispute";
  amount?: number | null;
  disputeId?: string | null;
};

export async function settleOrderRefund(prisma: PrismaClient, input: SettleInput) {
  return prisma.$transaction(async (tx) => {
    const order = input.orderId
      ? await tx.order.findUnique({ where: { id: input.orderId } })
      : input.paymentIntentId
        ? await tx.order.findFirst({ where: { stripePaymentIntentId: input.paymentIntentId } })
        : null;
    if (!order) return { ok: false as const, reason: "missing" as const };

    const kind = input.kind ?? "full";
    if (input.stripeRefundId) {
      const seen = await tx.creditLedger.findFirst({
        where: { orderId: order.id, note: { contains: `id:${input.stripeRefundId}` } },
      });
      if (seen) {
        return {
          ok: true as const,
          already: true,
          orderId: order.id,
          shortfall: order.refundShortfall,
          clawed: 0,
        };
      }
    }

    if (order.status === "refunded" && kind !== "dispute") {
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

    if (order.status === "disputed" && kind === "dispute") {
      return {
        ok: true as const,
        already: true,
        orderId: order.id,
        shortfall: order.refundShortfall,
        clawed: 0,
      };
    }

    if (order.status === "refunded" && kind === "dispute") {
      await tx.order.update({
        where: { id: order.id },
        data: { status: "disputed", disputedAt: new Date(), stripeDisputeId: input.disputeId ?? undefined },
      });
      return { ok: true as const, already: false, orderId: order.id, shortfall: order.refundShortfall, clawed: 0 };
    }

    if (order.status !== "paid" && order.status !== "partially_refunded") {
      return { ok: false as const, reason: "status" as const };
    }

    const incoming = Math.max(0, input.amount ?? order.amount);
    const nextRefunded = Math.min(order.amount, order.refundedAmount + (kind === "dispute" ? 0 : incoming));
    const full = kind === "full" || kind === "dispute" || nextRefunded >= order.amount;
    const claimed = await tx.order.updateMany({
      where: { id: order.id, status: { in: ["paid", "partially_refunded"] } },
      data: {
        status: kind === "dispute" ? "disputed" : full ? "refunded" : "partially_refunded",
        refundedAt: kind === "dispute" ? order.refundedAt : new Date(),
        refundedAmount: kind === "dispute" ? order.refundedAmount : full ? order.amount : nextRefunded,
        ...(kind === "dispute" ? { disputedAt: new Date(), stripeDisputeId: input.disputeId ?? undefined } : {}),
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
    const prior = await tx.creditLedger.findMany({
      where: { orderId: order.id, reason: { in: ["refund", "dispute"] }, delta: { lt: 0 } },
    });
    const alreadyClawed = prior.reduce((sum, row) => sum + Math.abs(row.delta), 0);
    const targetTotal =
      kind === "dispute" || full ? granted : proportionalCredits(granted, nextRefunded, order.amount);
    const want = Math.max(0, targetTotal - alreadyClawed);

    let clawed = 0;
    let shortfall = want;
    if (order.userId) {
      const user = await tx.user.findUnique({ where: { id: order.userId } });
      if (user && want > 0) {
        const balances = await creditBalances(tx, user.id, user.credits);
        const planned = planClawback({
          granted: want,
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
              granted: want,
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
                shortfall = want;
              }
            }
          }
        }
      }
      if (user) {
        await tx.creditLedger.create({
          data: {
            userId: user.id,
            delta: -clawed,
            tier,
            reason: kind === "dispute" ? "dispute" : "refund",
            note: refundLedgerNote({ clawed, shortfall, reason: input.reason, refundId: input.stripeRefundId }),
            actorId: input.actorId ?? undefined,
            orderId: order.id,
          },
        });
      } else {
        shortfall = want;
      }
    }

    await tx.order.update({
      where: { id: order.id },
      data: { refundShortfall: shortfall },
    });

    await recordEvent({ type: "refund", userId: order.userId, meta: { orderId: order.id, clawed } });
    return { ok: true as const, already: false, orderId: order.id, shortfall, clawed };
  });
}
