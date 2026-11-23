import type { Prisma, PrismaClient } from "@prisma/client";
import { entitlementFor, type GrantReason } from "@/lib/pricing";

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
};

type Tx = Prisma.TransactionClient;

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
      reason: input.reason,
      orderId: input.orderId,
    },
  });
}

export async function grantPaidCheckout(prisma: PrismaClient, input: PaidCheckout) {
  const entitlement = entitlementFor(input.planId, "checkout");
  if (!entitlement) throw new Error(`Unknown plan ${input.planId}`);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { stripeCheckoutSessionId: input.sessionId },
    });
    if (existing?.status === "paid") return { orderId: existing.id, created: false };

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
            videosGranted: entitlement.videos,
            amount: input.amount,
            currency: input.currency,
            stripePaymentIntentId: input.paymentIntentId ?? undefined,
            stripeSubscriptionId: input.subscriptionId ?? undefined,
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
            videosGranted: entitlement.videos,
            stripeCheckoutSessionId: input.sessionId,
            stripePaymentIntentId: input.paymentIntentId ?? undefined,
            stripeSubscriptionId: input.subscriptionId ?? undefined,
            paidAt: new Date(),
          },
        });

    if (user && existing?.status !== "paid") {
      await applyGrant(tx, {
        userId: user.id,
        videos: entitlement.videos,
        tier: entitlement.tier,
        customBranding: entitlement.customBranding,
        reason: `checkout:${input.planId}`,
        orderId: order.id,
        customerId: input.customerId,
      });
    }

    return { orderId: order.id, created: !existing };
  });
}

export async function grantRenewal(
  prisma: PrismaClient,
  input: {
    invoiceId: string;
    subscriptionId: string;
    amount: number;
    currency: string;
    reason: GrantReason;
  },
) {
  return prisma.$transaction(async (tx) => {
    const duplicate = await tx.order.findUnique({
      where: { stripeInvoiceId: input.invoiceId },
    });
    if (duplicate) return { orderId: duplicate.id, created: false };

    const previous = await tx.order.findFirst({
      where: { stripeSubscriptionId: input.subscriptionId, status: "paid" },
      orderBy: { createdAt: "desc" },
    });
    if (!previous?.userId) return { orderId: null, created: false };
    const entitlement = entitlementFor(previous.planId, input.reason);
    if (!entitlement) return { orderId: null, created: false };

    const order = await tx.order.create({
      data: {
        userId: previous.userId,
        email: previous.email,
        planId: previous.planId,
        amount: input.amount,
        currency: input.currency,
        status: "paid",
        videosGranted: entitlement.videos,
        stripeSubscriptionId: input.subscriptionId,
        stripeInvoiceId: input.invoiceId,
        paidAt: new Date(),
      },
    });
    await applyGrant(tx, {
      userId: previous.userId,
      videos: entitlement.videos,
      tier: entitlement.tier,
      customBranding: entitlement.customBranding,
      reason: `renewal:${previous.planId}`,
      orderId: order.id,
    });
    return { orderId: order.id, created: true };
  });
}
