import type Stripe from "stripe";
import { grantPaidCheckout, grantRenewal } from "@/lib/billing";
import { readEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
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
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionId = invoiceSubscriptionId(invoice);
      if (invoice.billing_reason === "subscription_cycle" && subscriptionId && invoice.id) {
        await grantRenewal(prisma, {
          invoiceId: invoice.id,
          subscriptionId,
          amount: invoice.amount_paid ?? 0,
          currency: invoice.currency ?? "usd",
          reason: "renewal",
        });
      }
    }
  } catch (error) {
    await prisma.stripeEvent.delete({ where: { id: event.id } }).catch(() => undefined);
    const message = error instanceof Error ? error.message : "Handler failed";
    return Response.json({ error: message }, { status: 500 });
  }

  return Response.json({ received: true });
}

function invoiceSubscriptionId(invoice: Stripe.Invoice) {
  const loose = invoice as unknown as {
    subscription?: string | { id: string } | null;
    parent?: {
      subscription_details?: { subscription?: string | { id: string } | null } | null;
    } | null;
  };
  return (
    stripeId(loose.subscription) ??
    stripeId(loose.parent?.subscription_details?.subscription ?? null)
  );
}
