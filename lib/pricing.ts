/**
 * Single source of truth for prices. Change amounts here, then re-run
 * `npm run stripe:setup` so Stripe price lookup keys match.
 */
export const pricing = {
  currency: "usd",
  plans: [
    {
      id: "single",
      mode: "payment",
      unitAmount: 900,
      videos: 1,
      languages: 1,
      formats: ["16:9", "9:16"],
      customLogo: false,
      lookupKey: "xoomotion_single",
    },
    {
      id: "starter",
      mode: "subscription",
      interval: "month",
      unitAmount: 1900,
      videos: 5,
      languages: 1,
      formats: ["16:9", "9:16"],
      customLogo: false,
      lookupKey: "xoomotion_starter_monthly",
    },
    {
      id: "pro",
      mode: "subscription",
      interval: "month",
      unitAmount: 3900,
      videos: 20,
      languages: 2,
      formats: ["16:9", "9:16"],
      customLogo: true,
      lookupKey: "xoomotion_pro_monthly",
    },
  ],
} as const;

export type Plan = (typeof pricing.plans)[number];
export type PlanId = Plan["id"];

export function getPlan(id: string): Plan | null {
  return pricing.plans.find((plan) => plan.id === id) ?? null;
}

export function formatMoney(unitAmount: number, currency = pricing.currency) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 0,
  }).format(unitAmount / 100);
}

export type GrantReason = "checkout" | "renewal";

export function entitlementFor(planId: string, reason: GrantReason) {
  const plan = getPlan(planId);
  if (!plan) return null;
  if (reason === "renewal" && plan.mode !== "subscription") return null;
  return {
    videos: plan.videos,
    tier: plan.id,
    customBranding: plan.customLogo,
  };
}
