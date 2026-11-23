import { Suspense } from "react";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { grantPaidCheckout } from "@/lib/billing";
import { getPrisma } from "@/lib/prisma";
import { getStripe, stripeId } from "@/lib/stripe";

export default function SuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <Success params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Success({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const stripe = getStripe();
  const prisma = getPrisma();
  let confirmed = false;
  if (stripe && prisma && query.session_id) {
    const session = await stripe.checkout.sessions.retrieve(query.session_id);
    if (session.status === "complete" && session.metadata?.planId) {
      await grantPaidCheckout(prisma, {
        sessionId: session.id,
        planId: session.metadata.planId,
        email: session.customer_details?.email || session.customer_email || "",
        userId: session.metadata.userId,
        amount: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
        paymentIntentId: stripeId(session.payment_intent),
        subscriptionId: stripeId(session.subscription),
        customerId: stripeId(session.customer),
      });
      confirmed = true;
    }
  }
  return (
    <>
      <SiteHeader locale={locale} path="/checkout/success" />
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="font-display text-5xl">{dictionary.checkout.successTitle}</h1>
        <p className="mt-4 text-muted-foreground">
          {confirmed ? dictionary.checkout.successBody : dictionary.checkout.stripeMissing}
        </p>
        <Button asChild className="mt-8">
          <a href={`/${locale}/dashboard`}>{dictionary.checkout.toDashboard}</a>
        </Button>
      </main>
    </>
  );
}
