import type { PrismaClient } from "@prisma/client";
import type Stripe from "stripe";
import { grantPaidCheckout } from "@/lib/billing";
import { readEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { settleOrderRefund } from "@/lib/refunds";
import { getStripe, stripeId } from "@/lib/stripe";

export async function POST(request: Request) {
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
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const planId = session.metadata?.planId;
      const email = session.customer_details?.email || session.customer_email;
      if (planId && email) {
        await grantPaidCheckout(prisma, {
          sessionId: session.id,
          planId,
          email,
          userId: session.metadata?.userId,
          amount: session.amount_total ?? 0,
          currency: session.currency ?? "usd",
          paymentIntentId: stripeId(session.payment_intent),
          subscriptionId: stripeId(session.subscription),
          customerId: stripeId(session.customer),
        });
      }
    } else if (event.type === "invoice.paid") {
      // Packs are one-time Checkout payments. A subscription invoice does not add credits.
    } else if (event.type === "charge.refunded" || event.type === "refund.created") {
      await handleRefundEvent(prisma, event);
    }
  } catch (error) {
    await prisma.stripeEvent.delete({ where: { id: event.id } }).catch(() => undefined);
    const message = error instanceof Error ? error.message : "Handler failed";
    return Response.json({ error: message }, { status: 500 });
  }

  return Response.json({ received: true });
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
      });
      return;
    }
    case "refund.created": {
      const refund = event.data.object;
      if (refund.status === "failed" || refund.status === "canceled") return;
      const paymentIntentId = stripeId(refund.payment_intent);
      if (!paymentIntentId) return;
      const order = await prisma.order.findFirst({ where: { stripePaymentIntentId: paymentIntentId } });
      if (!order || refund.amount < order.amount) return;
      await settleOrderRefund(prisma, {
        paymentIntentId,
        stripeRefundId: refund.id,
        reason: refund.reason,
      });
      return;
    }
    default: {
      const ignored: never = event;
      return ignored;
    }
  }
}
