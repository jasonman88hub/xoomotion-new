import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { currentUser } from "@/lib/auth";
import { isShowcaseMode } from "@/lib/env";
import { buyResumePath, startCheckout } from "@/lib/checkout";
import { isLocale, type Locale } from "@/lib/locales";
import { getPlan } from "@/lib/pricing";

export default function ResumePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ plan?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Resume params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Resume({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ plan?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  if (isShowcaseMode()) return <ComingSoon locale={locale} />;
  const query = await searchParams;
  const plan = query.plan ? getPlan(query.plan) : null;
  if (!plan) redirect(`/${locale}#pricing`);
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login?next=${encodeURIComponent(buyResumePath(locale, plan.id))}`);
  const result = await startCheckout({
    userId: user.id,
    email: user.email,
    planId: plan.id,
    locale,
    customerId: user.stripeCustomerId,
  });
  if (!result.ok) redirect(`/${locale}/checkout/cancel?error=${result.error}`);
  redirect(result.url);
  return null;
}
