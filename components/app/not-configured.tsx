import { SiteHeader } from "@/components/marketing/site-header";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";

export function NotConfigured({ locale }: { locale: Locale }) {
  const dictionary = getDictionary(locale);
  return (
    <>
      <SiteHeader locale={locale} path="/dashboard" />
      <main className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="font-display text-4xl">{dictionary.app.notConfiguredTitle}</h1>
        <p className="mt-4 text-muted-foreground">{dictionary.app.notConfiguredBody}</p>
      </main>
    </>
  );
}
