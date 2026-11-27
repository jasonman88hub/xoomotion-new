/**
 * One-time credit packs. Change amounts here, then run `npm run stripe:setup`
 * so the Stripe lookup keys match. There are no subscriptions.
 */
export const MAX_VIDEO_SECONDS = 60;
export const MAX_VIDEO_SECONDS_PACK6 = 90;

/**
 * Tier key for durationBand, not the finished-file cap.
 * $9.90 and $24.90 target 60–70 seconds. $59.90 (90) targets 90–120 seconds.
 */
export function maxVideoSeconds(tier: string | null | undefined) {
  return tier === "pack6" ? MAX_VIDEO_SECONDS_PACK6 : MAX_VIDEO_SECONDS;
}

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
      unitAmount: 5990,
      videos: 8,
      perVideoAmount: 749,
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

export function formatMoney(unitAmount: number, currency = pricing.currency, locale = "en") {
  const tag = locale === "en" ? "en-US" : locale;
  return new Intl.NumberFormat(tag, {
    style: "currency",
    currency: currency.toUpperCase(),
    currencyDisplay: "narrowSymbol",
    numberingSystem: "latn",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(unitAmount / 100);
}

/** Stored copy uses {pack1} and friends. Amounts stay USD; only the market's number format changes. */
export function withUsdPrices(text: string, locale = "en") {
  const values: Record<string, string> = {
    pack1: formatMoney(990, pricing.currency, locale),
    pack3: formatMoney(2490, pricing.currency, locale),
    each3: formatMoney(830, pricing.currency, locale),
    pack6: formatMoney(5990, pricing.currency, locale),
    each6: formatMoney(749, pricing.currency, locale),
  };
  return text.replace(/\{(pack1|pack3|each3|pack6|each6)\}/g, (match, key: string) => values[key] ?? match);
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
