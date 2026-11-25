import { Suspense } from "react";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { SiteHeader } from "@/components/marketing/site-header";
import { isShowcaseMode } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { checkoutFailure, checkoutFailureCopy } from "@/lib/checkout";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";

export default function CancelPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Cancel params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Cancel({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  if (isShowcaseMode()) return <ComingSoon locale={locale} />;
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const failure = checkoutFailure(query.error);
  const copy = failure
    ? checkoutFailureCopy(failure, dictionary.checkout)
    : { title: dictionary.checkout.cancelTitle, body: dictionary.checkout.cancelBody };
  return (
    <>
      <SiteHeader locale={locale} path="/checkout/cancel" />
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="font-display text-5xl">{copy.title}</h1>
        <p className="mt-4 text-muted-foreground">{copy.body}</p>
        <Button asChild variant="secondary" className="mt-8">
          <a href={`/${locale}#pricing`}>{dictionary.checkout.backPricing}</a>
        </Button>
      </main>
    </>
  );
}
