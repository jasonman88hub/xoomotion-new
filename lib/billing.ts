import type { Prisma, PrismaClient } from "@prisma/client";
import { entitlementFor } from "@/lib/pricing";

export type PaidCheckout = {
  sessionId: string;
  planId: string;
  email: string;
  userId?: string | null;
  amount: number;
  currency: string;
  paymentIntentId?: string | null;
  subscriptionId?: string | null;
  customerId?: string | null;
  billingCountry?: string | null;
  videos?: number;
};

type Tx = Prisma.TransactionClient;

/**
 * Credits are granted once per Checkout Session. Only a missing order, or one that
 * never got paid, may be granted. paid, refunded, partially_refunded and disputed all
 * mean the grant already happened (and may have been clawed back), so a webhook retry
 * or a reload of /checkout/success must not grant again.
 */
const GRANTABLE_ORDER_STATUSES = new Set(["pending", "expired", "failed"]);

function creditCount(override: number | undefined, fallback: number) {
  if (override == null || !Number.isInteger(override) || override < 1) return fallback;
  return override;
}

export function shouldGrantCheckout(existingStatus: string | null | undefined) {
  return existingStatus == null || GRANTABLE_ORDER_STATUSES.has(existingStatus);
}

async function applyGrant(
  tx: Tx,
  input: {
    userId: string;
    videos: number;
    tier: string;
    customBranding: boolean;
    reason: string;
    orderId: string;
    customerId?: string | null;
  },
) {
  await tx.user.update({
    where: { id: input.userId },
    data: {
      credits: { increment: input.videos },
      tier: input.tier,
      customBranding: input.customBranding,
      ...(input.customerId ? { stripeCustomerId: input.customerId } : {}),
    },
  });
  await tx.creditLedger.create({
    data: {
      userId: input.userId,
      delta: input.videos,
      tier: input.tier,
      reason: input.reason,
      orderId: input.orderId,
    },
  });
}

export async function grantPaidCheckout(prisma: PrismaClient, input: PaidCheckout) {
  const entitlement = entitlementFor(input.planId);
  if (!entitlement) throw new Error(`Unknown plan ${input.planId}`);
  const videos = creditCount(input.videos, entitlement.videos);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { stripeCheckoutSessionId: input.sessionId },
    });
    if (existing && !shouldGrantCheckout(existing.status)) {
      return { orderId: existing.id, created: false, granted: false };
    }
    if (existing) {
      const priorGrant = await tx.creditLedger.findFirst({
        where: { orderId: existing.id, delta: { gt: 0 } },
      });
      if (priorGrant) return { orderId: existing.id, created: false, granted: false };
    }

    const user =
      (input.userId
        ? await tx.user.findUnique({ where: { id: input.userId } })
        : null) ?? (await tx.user.findUnique({ where: { email: input.email.toLowerCase() } }));

    const order = existing
      ? await tx.order.update({
          where: { id: existing.id },
          data: {
            status: "paid",
            paidAt: new Date(),
            videosGranted: videos,
            amount: input.amount,
            currency: input.currency,
            stripePaymentIntentId: input.paymentIntentId ?? undefined,
            stripeSubscriptionId: input.subscriptionId ?? undefined,
            billingCountry: input.billingCountry ?? undefined,
            userId: user?.id,
          },
        })
      : await tx.order.create({
          data: {
            userId: user?.id,
            email: input.email.toLowerCase(),
            planId: input.planId,
            amount: input.amount,
            currency: input.currency,
            status: "paid",
            videosGranted: videos,
            stripeCheckoutSessionId: input.sessionId,
            stripePaymentIntentId: input.paymentIntentId ?? undefined,
            stripeSubscriptionId: input.subscriptionId ?? undefined,
            billingCountry: input.billingCountry ?? undefined,
            paidAt: new Date(),
          },
        });

    if (!user) {
      // Marking the order paid without a user would make later retries skip the grant.
      throw new Error("Paid checkout has no matching account");
    }
    let granted = false;
    if (shouldGrantCheckout(existing?.status)) {
      await applyGrant(tx, {
        userId: user.id,
        videos,
        tier: entitlement.tier,
        customBranding: entitlement.customBranding,
        reason: `checkout:${input.planId}`,
        orderId: order.id,
        customerId: input.customerId,
      });
      granted = true;
    }

    return { orderId: order.id, created: !existing, granted };
  });
}

