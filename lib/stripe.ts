import Stripe from "stripe";
import { readEnv } from "@/lib/env";
import { getPlan, grantVideos, type PlanId } from "@/lib/pricing";

export const STRIPE_API_VERSION = "2026-11-18.endive";

let client: Stripe | null = null;

export function getStripe() {
  const key = readEnv("STRIPE_SECRET_KEY");
  if (!key) return null;
  if (!client) client = new Stripe(key, { apiVersion: STRIPE_API_VERSION, typescript: true });
  return client;
}

export function stripePriceEnvName(planId: PlanId) {
  switch (planId) {
    case "pack1":
      return "STRIPE_PRICE_PACK1";
    case "pack3":
      return "STRIPE_PRICE_PACK3";
    case "pack6":
      return "STRIPE_PRICE_PACK6";
    default: {
      const exhaustive: never = planId;
      return exhaustive;
    }
  }
}

export async function resolvePriceId(planId: string) {
  const stripe = getStripe();
  const plan = getPlan(planId);
  if (!stripe || !plan) return null;
  const fromEnv = readEnv(stripePriceEnvName(plan.id));
  if (fromEnv) return fromEnv;
  const listed = await stripe.prices.list({
    lookup_keys: [plan.lookupKey],
    active: true,
    limit: 1,
  });
  return listed.data[0]?.id ?? null;
}

export async function videosForPaidSession(stripe: Stripe, sessionId: string, planId: string) {
  try {
    const items = await stripe.checkout.sessions.listLineItems(sessionId, {
      limit: 1,
      expand: ["data.price.product"],
    });
    const price = items.data[0]?.price;
    if (!price || typeof price === "string") return grantVideos({ planId });
    const product = price.product;
    const productMetadata =
      product && typeof product === "object" && !("deleted" in product && product.deleted) ? product.metadata : null;
    return grantVideos({ planId, priceMetadata: price.metadata, productMetadata });
  } catch {
    return grantVideos({ planId });
  }
}

export function stripeId(value: string | { id: string } | null | undefined) {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}
