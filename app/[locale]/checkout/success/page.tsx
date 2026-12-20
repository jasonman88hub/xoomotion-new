import { Suspense } from "react";
import { connection } from "next/server";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { SiteHeader } from "@/components/marketing/site-header";
import { isShowcaseMode } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { currentUser } from "@/lib/auth";
import { notifyAdminPaidOrder, notifyAdminUnmatchedCheckout, UNMATCHED_ACCOUNT_ERROR } from "@/lib/admin-notify";
import { grantPaidCheckout } from "@/lib/billing";
import { sendPurchaseEmail } from "@/lib/email";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { entitlementFor } from "@/lib/pricing";
import { safeJobReturn } from "@/lib/publish-flow";
import { getPrisma } from "@/lib/prisma";
import { getStripe, stripeId, videosForPaidSession } from "@/lib/stripe";

export default function SuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ session_id?: string; next?: string }>;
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
  searchParams: Promise<{ session_id?: string; next?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  if (isShowcaseMode()) return <ComingSoon locale={locale} />;
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const stripe = getStripe();
  const prisma = getPrisma();
  const user = await currentUser();
  let detail = dictionary.checkout.stripeMissing;
  if (stripe && prisma && query.session_id && !user) {
    const session = await stripe.checkout.sessions.retrieve(query.session_id);
    detail = session.payment_status === "paid" ? dictionary.checkout.signInForCredits : dictionary.checkout.unpaid;
  } else if (stripe && prisma && query.session_id && user) {
    const session = await stripe.checkout.sessions.retrieve(query.session_id);
    const sessionUser = session.metadata?.userId;
    if (session.payment_status !== "paid") {
      detail = dictionary.checkout.unpaid;
    } else if (!sessionUser || sessionUser !== user.id || !session.metadata?.planId) {
      detail = dictionary.checkout.wrongAccount;
    } else {
      const email = session.customer_details?.email || session.customer_email || user.email;
      const grant = await videosForPaidSession(stripe, session.id, session.metadata.planId);
      const videos = grant?.videos ?? entitlementFor(session.metadata.planId)?.videos ?? 0;
      let result;
      try {
        result = await grantPaidCheckout(prisma, {
          sessionId: session.id,
          planId: session.metadata.planId,
          email,
          userId: sessionUser,
          amount: session.amount_total ?? 0,
          currency: session.currency ?? "usd",
          paymentIntentId: stripeId(session.payment_intent),
          subscriptionId: stripeId(session.subscription),
          customerId: stripeId(session.customer),
          videos,
        });
      } catch (error) {
        if (error instanceof Error && error.message === UNMATCHED_ACCOUNT_ERROR) {
          await notifyAdminUnmatchedCheckout(prisma, {
            sessionId: session.id,
            email,
            planId: session.metadata.planId,
            amount: session.amount_total ?? 0,
            currency: session.currency ?? "usd",
            videos,
          }).catch(() => undefined);
        }
        throw error;
      }
      await notifyAdminPaidOrder(prisma, result.orderId).catch(() => undefined);
      if (result.granted) {
        await sendPurchaseEmail({ to: email, videos, locale }).catch(() => undefined);
      }
      detail = dictionary.checkout.successBody;
    }
  }
  return (
    <>
      <SiteHeader locale={locale} path="/checkout/success" />
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="font-display text-5xl">{dictionary.checkout.successTitle}</h1>
        <p className="mt-4 text-muted-foreground">{detail}</p>
        <Button asChild className="mt-8">
          <a href={safeJobReturn(locale, query.next) ?? `/${locale}/dashboard`}>{dictionary.checkout.toDashboard}</a>
        </Button>
      </main>
    </>
  );
}
