/**
 * One-time credit packs. Change amounts here, then run `npm run stripe:setup`
 * so the Stripe lookup keys match. There are no subscriptions.
 */
export const MAX_VIDEO_SECONDS = 60;

export const pricing = {
  currency: "usd",
  plans: [
    {
      id: "pack1",
      mode: "payment",
      unitAmount: 990,
      videos: 1,
      perVideoAmount: 990,
      languages: 1,
      formats: ["16:9", "9:16"],
      customLogo: false,
      highlight: null,
      lookupKey: "xoomotion_pack_1",
    },
    {
      id: "pack3",
      mode: "payment",
      unitAmount: 2490,
      videos: 3,
      perVideoAmount: 830,
      languages: 1,
      formats: ["16:9", "9:16"],
      customLogo: false,
      highlight: "popular",
      lookupKey: "xoomotion_pack_3",
    },
    {
      id: "pack6",
      mode: "payment",
      unitAmount: 3990,
      videos: 6,
      perVideoAmount: 665,
      languages: 1,
      formats: ["16:9", "9:16"],
      customLogo: false,
      highlight: "value",
      lookupKey: "xoomotion_pack_6",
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
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(unitAmount / 100);
}

export function entitlementFor(planId: string) {
  const plan = getPlan(planId);
  if (!plan) return null;
  return {
    videos: plan.videos,
    tier: plan.id,
    customBranding: plan.customLogo,
  };
}
