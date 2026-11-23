import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPlan } from "@/lib/pricing";
import { getStripe, resolvePriceId } from "@/lib/stripe";
import { siteUrl } from "@/lib/site";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const plan = getPlan(String(form.get("planId") ?? ""));
  if (!plan) return NextResponse.redirect(absolute(`/${locale}#pricing`), 303);
  const user = await currentUser();
  if (!user) {
    return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}%23pricing`), 303);
  }
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.redirect(absolute(`/${locale}/checkout/cancel?error=stripe`), 303);
  }
  const priceId = await resolvePriceId(plan.id);
  if (!priceId) {
    return NextResponse.redirect(absolute(`/${locale}/checkout/cancel?error=price`), 303);
  }
  const origin = siteUrl();
  const session = await stripe.checkout.sessions.create({
    mode: plan.mode,
    customer_email: user.email,
    client_reference_id: user.id,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${origin}/${locale}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/${locale}/checkout/cancel`,
    metadata: { userId: user.id, planId: plan.id, locale },
    ...(plan.mode === "subscription"
      ? { subscription_data: { metadata: { userId: user.id, planId: plan.id } } }
      : {}),
  });
  if (!session.url) {
    return NextResponse.redirect(absolute(`/${locale}/checkout/cancel?error=session`), 303);
  }
  return NextResponse.redirect(session.url, 303);
}
