import { randomUUID } from "node:crypto";
import type { Dictionary } from "@/lib/i18n/types";
import type { Locale } from "@/lib/locales";
import { getPlan } from "@/lib/pricing";
import { siteUrl } from "@/lib/site";
import { getStripe, resolvePriceId } from "@/lib/stripe";
import type Stripe from "stripe";

export type CheckoutFailure = "stripe" | "price" | "session";

export function checkoutFailure(value: string | undefined): CheckoutFailure | null {
  if (value === "stripe" || value === "price" || value === "session") return value;
  return null;
}

export function checkoutFailureCopy(failure: CheckoutFailure, checkout: Dictionary["checkout"]) {
  switch (failure) {
    case "stripe":
      return { title: checkout.errorTitle, body: checkout.errorStripe };
    case "price":
      return { title: checkout.errorTitle, body: checkout.errorPrice };
    case "session":
      return { title: checkout.errorTitle, body: checkout.errorSession };
    default: {
      const exhaustive: never = failure;
      return exhaustive;
    }
  }
}

export function buyResumePath(locale: Locale, planId: string) {
  return `/${locale}/checkout/resume?plan=${planId}`;
}

export function signInToBuyPath(locale: Locale, planId: string) {
  return `/${locale}/login?next=${encodeURIComponent(buyResumePath(locale, planId))}`;
}

const stripeCheckoutLocales = {
  en: "en",
  "zh-CN": "zh",
  "zh-TW": "zh-TW",
  ja: "ja",
  ko: "ko",
  th: "th",
  vi: "vi",
  es: "es",
  pt: "pt",
  ar: "auto",
  ru: "ru",
  sv: "sv",
} as const satisfies Record<Locale, Stripe.Checkout.SessionCreateParams.Locale>;

export function stripeCheckoutLocale(locale: Locale): Stripe.Checkout.SessionCreateParams.Locale {
  return stripeCheckoutLocales[locale];
}

export function checkoutSessionParams(input: {
  userId: string;
  email: string;
  planId: string;
  locale: Locale;
  priceId: string;
  customerId?: string | null;
  origin?: string;
  returnTo?: string | null;
}): Stripe.Checkout.SessionCreateParams {
  const origin = input.origin ?? siteUrl();
  const next = input.returnTo ? `&next=${encodeURIComponent(input.returnTo)}` : "";
  const customer = input.customerId
    ? { customer: input.customerId }
    : { customer_email: input.email, customer_creation: "always" as const };
  return {
    mode: "payment",
    locale: stripeCheckoutLocale(input.locale),
    client_reference_id: input.userId,
    line_items: [{ price: input.priceId, quantity: 1 }],
    success_url: `${origin}/${input.locale}/checkout/success?session_id={CHECKOUT_SESSION_ID}${next}`,
    cancel_url: `${origin}/${input.locale}/checkout/cancel`,
    metadata: { userId: input.userId, planId: input.planId, locale: input.locale },
    payment_intent_data: {
      metadata: { userId: input.userId, planId: input.planId },
    },
    invoice_creation: { enabled: true },
    ...customer,
  };
}

export async function startCheckout(input: {
  userId: string;
  email: string;
  planId: string;
  locale: Locale;
  customerId?: string | null;
  returnTo?: string | null;
}) {
  const plan = getPlan(input.planId);
  if (!plan) return { ok: false as const, error: "price" as const };
  const stripe = getStripe();
  if (!stripe) return { ok: false as const, error: "stripe" as const };
  try {
    const priceId = await resolvePriceId(plan.id);
    if (!priceId) return { ok: false as const, error: "price" as const };
    const session = await stripe.checkout.sessions.create(checkoutSessionParams({ ...input, priceId }), {
      idempotencyKey: `checkout_${input.userId}_${plan.id}_${randomUUID()}`,
    });
    if (!session.url) return { ok: false as const, error: "session" as const };
    return { ok: true as const, url: session.url };
  } catch {
    return { ok: false as const, error: "session" as const };
  }
}
