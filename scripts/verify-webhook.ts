import Stripe from "stripe";
import { getPrisma } from "@/lib/prisma";
import { loadEnv } from "@/scripts/load-env";

loadEnv();

async function main() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!secret || !key) {
    console.log("STRIPE_WEBHOOK_SECRET or STRIPE_SECRET_KEY is missing. Skipping.");
    return;
  }
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set");
  const user = await prisma.user.findUnique({ where: { email: "demo@xoomotion.test" } });
  if (!user) throw new Error("Demo user is missing. Run npm run db:seed.");
  const before = user.credits;
  const stripe = new Stripe(key, { typescript: true });
  const event = {
    id: `evt_local_${Date.now()}`,
    object: "event",
    api_version: "2024-06-20",
    created: Math.floor(Date.now() / 1000),
    type: "checkout.session.completed",
    data: {
      object: {
        id: `cs_local_${Date.now()}`,
        object: "checkout.session",
        status: "complete",
        mode: "payment",
        amount_total: 900,
        currency: "usd",
        customer_email: user.email,
        customer_details: { email: user.email },
        metadata: { userId: user.id, planId: "single", locale: "en" },
        payment_intent: `pi_local_${Date.now()}`,
      },
    },
  };
  const payload = JSON.stringify(event);
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
  const response = await fetch("http://127.0.0.1:43123/api/stripe/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "stripe-signature": signature },
    body: payload,
  });
  const body = await response.text();
  console.log("webhook", response.status, body);
  const order = await prisma.order.findFirst({
    where: { email: user.email, planId: "single" },
    orderBy: { createdAt: "desc" },
  });
  const after = await prisma.user.findUnique({ where: { id: user.id } });
  console.log(
    JSON.stringify({
      orderId: order?.id,
      status: order?.status,
      amount: order?.amount,
      videosGranted: order?.videosGranted,
      creditsBefore: before,
      creditsAfter: after?.credits,
    }),
  );
  if (!response.ok || order?.status !== "paid" || (after?.credits ?? 0) !== before + 1) {
    process.exit(1);
  }
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
