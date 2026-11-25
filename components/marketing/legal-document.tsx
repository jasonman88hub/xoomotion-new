import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import type { Locale } from "@/lib/locales";

export function LegalDocument({
  locale,
  path,
  title,
  paragraphs,
}: {
  locale: Locale;
  path: string;
  title: string;
  paragraphs: string[];
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader locale={locale} path={path} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16 md:px-6">
        <h1 className="font-display text-4xl font-semibold">{title}</h1>
        <div className="mt-8 space-y-4 text-sm leading-7 text-slate-600">
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
