import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getStripe } from "@/lib/stripe";
import { siteUrl } from "@/lib/site";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login`), 303);
  const stripe = getStripe();
  if (!stripe || !user.stripeCustomerId) {
    return NextResponse.redirect(absolute(`/${locale}/dashboard`), 303);
  }
  const portal = await stripe.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${siteUrl()}/${locale}/dashboard`,
  });
  return NextResponse.redirect(portal.url, 303);
}
