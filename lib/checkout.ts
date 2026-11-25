import type { Dictionary } from "@/lib/i18n/types";
import type { Locale } from "@/lib/locales";
import { getPlan } from "@/lib/pricing";
import { siteUrl } from "@/lib/site";
import { getStripe, resolvePriceId } from "@/lib/stripe";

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

export async function startCheckout(input: { userId: string; email: string; planId: string; locale: Locale }) {
  const plan = getPlan(input.planId);
  if (!plan) return { ok: false as const, error: "price" as const };
  const stripe = getStripe();
  if (!stripe) return { ok: false as const, error: "stripe" as const };
  const origin = siteUrl();
  try {
    const priceId = await resolvePriceId(plan.id);
    if (!priceId) return { ok: false as const, error: "price" as const };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: input.email,
      client_reference_id: input.userId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${origin}/${input.locale}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/${input.locale}/checkout/cancel`,
      metadata: { userId: input.userId, planId: plan.id, locale: input.locale },
    });
    if (!session.url) return { ok: false as const, error: "session" as const };
    return { ok: true as const, url: session.url };
  } catch {
    return { ok: false as const, error: "session" as const };
  }
}
