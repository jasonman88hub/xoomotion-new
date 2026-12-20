import { writeFile } from "node:fs/promises";
import Stripe from "stripe";
import { pricing } from "@/lib/pricing";
import { loadEnv } from "@/scripts/load-env";

loadEnv();

// Live prices already exist. Do not run this script with a live secret key.
// Production cutover is docs/stripe-live-cutover.md.

async function main() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    console.log("STRIPE_SECRET_KEY is not set. Skipping Stripe product setup.");
    return;
  }
  if (key.startsWith("sk_live_") || key.startsWith("rk_live_")) {
    console.error("Refusing to call Stripe with a live key. Live prices already exist. See docs/stripe-live-cutover.md.");
    process.exit(1);
  }
  const stripe = new Stripe(key, { typescript: true });
  const mode = "test";
  console.log("Creating XOOMOTION prices in Stripe test mode.");
  const ids: Record<string, string> = {};
  for (const plan of pricing.plans) {
    const existing = await stripe.prices.list({ lookup_keys: [plan.lookupKey], limit: 1 });
    if (existing.data[0]) {
      ids[plan.id] = existing.data[0].id;
      console.log(`${plan.id}: reusing ${existing.data[0].id} (${plan.lookupKey})`);
      continue;
    }
    const metadata = { brand: "xoomotion", planId: plan.id, videos: String(plan.videos) };
    const product = await stripe.products.create({
      name: `XOOMOTION ${plan.id}`,
      metadata,
    });
    const price = await stripe.prices.create({
      product: product.id,
      currency: pricing.currency,
      unit_amount: plan.unitAmount,
      lookup_key: plan.lookupKey,
      transfer_lookup_key: true,
      metadata,
    });
    ids[plan.id] = price.id;
    console.log(`${plan.id}: created ${price.id}`);
  }
  await writeFile("stripe.prices.json", JSON.stringify({ mode, ids }, null, 2));
  console.log("Wrote stripe.prices.json. Checkout finds prices by lookup key, so extra env vars are optional.");
  console.log("Optional:");
  for (const [planId, priceId] of Object.entries(ids)) {
    console.log(`STRIPE_PRICE_${planId.toUpperCase()}=${priceId}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
