import { SiteHeader } from "@/components/marketing/site-header";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";

export function ComingSoon({ locale }: { locale: Locale }) {
  const dictionary = getDictionary(locale);
  return (
    <>
      <SiteHeader locale={locale} />
      <main className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="font-display text-4xl">{dictionary.common.comingSoon}</h1>
        <p className="mt-4 text-muted-foreground">{dictionary.common.comingSoonBody}</p>
      </main>
    </>
  );
}
