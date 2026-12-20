import type { PrismaClient } from "@prisma/client";
import { connection } from "next/server";
import type Stripe from "stripe";
import { notifyAdminPaidOrder, notifyAdminUnmatchedCheckout, UNMATCHED_ACCOUNT_ERROR } from "@/lib/admin-notify";
import { grantPaidCheckout } from "@/lib/billing";
import { recordEvent } from "@/lib/events";
import { rememberBillingCountry } from "@/lib/geo";
import { sendPurchaseEmail } from "@/lib/email";
import { readEnv } from "@/lib/env";
import { entitlementFor } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";
import { settleOrderRefund } from "@/lib/refunds";
import { getStripe, stripeId, videosForPaidSession } from "@/lib/stripe";

// Node route handlers are the default. `runtime` and `dynamic` cannot be set while
// cacheComponents is on, so `connection()` keeps this handler on the request.
// Preview deployments behind Vercel Deployment Protection accept Stripe when the
// endpoint URL includes ?x-vercel-protection-bypass=<automation bypass secret>.
// The signature is still checked on the raw body. The query is not part of that check.

export async function POST(request: Request) {
  await connection();
  const stripe = getStripe();
  const secret = readEnv("STRIPE_WEBHOOK_SECRET");
  const prisma = getPrisma();
  if (!stripe || !secret || !prisma) {
    return Response.json({ error: "Stripe or the database is not configured" }, { status: 503 });
  }
  const payload = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    await prisma.stripeEvent.create({ data: { id: event.id, type: event.type } });
  } catch {
    return Response.json({ received: true, duplicate: true });
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await grantSession(prisma, stripe, event.data.object);
    } else if (event.type === "checkout.session.async_payment_failed") {
      await markSession(prisma, event.data.object.id, "failed");
    } else if (event.type === "checkout.session.expired") {
      await markSession(prisma, event.data.object.id, "expired");
    } else if (event.type === "invoice.paid") {
      // Packs are one-time Checkout payments. A subscription invoice does not add credits.
    } else if (event.type === "charge.refunded" || event.type === "refund.created") {
      await handleRefundEvent(prisma, event);
    } else if (event.type === "charge.dispute.created") {
      const dispute = event.data.object;
      await settleOrderRefund(prisma, {
        paymentIntentId: stripeId(dispute.payment_intent),
        stripeRefundId: dispute.id,
        disputeId: dispute.id,
        reason: "dispute",
        kind: "dispute",
      });
    }
  } catch (error) {
    await prisma.stripeEvent.delete({ where: { id: event.id } }).catch(() => undefined);
    const message = error instanceof Error ? error.message : "Handler failed";
    return Response.json({ error: message }, { status: 500 });
  }

  return Response.json({ received: true });
}

async function grantSession(prisma: PrismaClient, stripe: Stripe, session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid") return;
  const planId = session.metadata?.planId;
  const email = session.customer_details?.email || session.customer_email;
  if (!planId || !email) return;
  const grant = await videosForPaidSession(stripe, session.id, planId);
  const videos = grant?.videos ?? entitlementFor(planId)?.videos ?? 0;
  let result;
  try {
    result = await grantPaidCheckout(prisma, {
      sessionId: session.id,
      planId,
      email,
      userId: session.metadata?.userId,
      amount: session.amount_total ?? 0,
      currency: session.currency ?? "usd",
      paymentIntentId: stripeId(session.payment_intent),
      subscriptionId: stripeId(session.subscription),
      customerId: stripeId(session.customer),
      billingCountry: session.customer_details?.address?.country ?? null,
      videos,
    });
  } catch (error) {
    if (error instanceof Error && error.message === UNMATCHED_ACCOUNT_ERROR) {
      await notifyAdminUnmatchedCheckout(prisma, {
        sessionId: session.id,
        email,
        planId,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
        videos,
      }).catch(() => undefined);
    }
    throw error;
  }
  await notifyAdminPaidOrder(prisma, result.orderId).catch(() => undefined);
  if (!result.granted) return;
  const userId = session.metadata?.userId;
  if (userId) await rememberBillingCountry(userId, session.customer_details?.address?.country ?? null);
  await recordEvent({ type: "purchase", userId, meta: { planId, videos } });
  await sendPurchaseEmail({ to: email, videos, locale: session.metadata?.locale }).catch(() => undefined);
}

async function markSession(prisma: PrismaClient, sessionId: string, status: "failed" | "expired") {
  const order = await prisma.order.findUnique({ where: { stripeCheckoutSessionId: sessionId } });
  if (!order || order.status === "paid" || order.status === "refunded" || order.status === "disputed") return;
  await prisma.order.update({ where: { id: order.id }, data: { status } });
}

async function handleRefundEvent(
  prisma: PrismaClient,
  event: Extract<Stripe.Event, { type: "charge.refunded" | "refund.created" }>,
) {
  switch (event.type) {
    case "charge.refunded": {
      const charge = event.data.object;
      if (!charge.refunded) return;
      const paymentIntentId = stripeId(charge.payment_intent);
      if (!paymentIntentId) return;
      await settleOrderRefund(prisma, {
        paymentIntentId,
        stripeRefundId: charge.refunds?.data[0]?.id ?? null,
        kind: "full",
        amount: charge.amount_refunded,
      });
      return;
    }
    case "refund.created": {
      const refund = event.data.object;
      if (refund.status === "failed" || refund.status === "canceled") return;
      const paymentIntentId = stripeId(refund.payment_intent);
      if (!paymentIntentId) return;
      const order = await prisma.order.findFirst({ where: { stripePaymentIntentId: paymentIntentId } });
      if (!order) return;
      await settleOrderRefund(prisma, {
        paymentIntentId,
        stripeRefundId: refund.id,
        reason: refund.reason,
        amount: refund.amount,
        kind: refund.amount >= order.amount ? "full" : "partial",
      });
      return;
    }
    default: {
      const ignored: never = event;
      return ignored;
    }
  }
}
