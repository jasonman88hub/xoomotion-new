import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";

export default async function CancelPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  return (
    <>
      <SiteHeader locale={locale} path="/checkout/cancel" />
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="font-display text-5xl">{dictionary.checkout.cancelTitle}</h1>
        <p className="mt-4 text-muted-foreground">{dictionary.checkout.cancelBody}</p>
        <Button asChild variant="secondary" className="mt-8">
          <a href={`/${locale}#pricing`}>{dictionary.checkout.backPricing}</a>
        </Button>
      </main>
    </>
  );
}
