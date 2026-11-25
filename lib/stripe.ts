import Stripe from "stripe";
import { readEnv } from "@/lib/env";
import { getPlan } from "@/lib/pricing";

export const STRIPE_API_VERSION = "2026-11-18.endive";

let client: Stripe | null = null;

export function getStripe() {
  const key = readEnv("STRIPE_SECRET_KEY");
  if (!key) return null;
  if (!client) client = new Stripe(key, { apiVersion: STRIPE_API_VERSION, typescript: true });
  return client;
}

export async function resolvePriceId(planId: string) {
  const stripe = getStripe();
  const plan = getPlan(planId);
  if (!stripe || !plan) return null;
  const fromEnv = readEnv(`STRIPE_PRICE_${plan.id.toUpperCase()}`);
  if (fromEnv) return fromEnv;
  const listed = await stripe.prices.list({
    lookup_keys: [plan.lookupKey],
    active: true,
    limit: 1,
  });
  return listed.data[0]?.id ?? null;
}

export function stripeId(value: string | { id: string } | null | undefined) {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}
