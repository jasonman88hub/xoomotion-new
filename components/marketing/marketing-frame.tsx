import { JsonLd } from "@/components/marketing/json-ld";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { publicPath, type PublicPage } from "@/lib/seo/pages";
import { jsonLdFor } from "@/lib/seo/schema";

export function MarketingFrame({
  locale,
  page,
  children,
}: {
  locale: Locale;
  page: Exclude<PublicPage, "home">;
  children: React.ReactNode;
}) {
  const copy = getDictionary(locale).pages[page];
  return (
    <>
      <JsonLd data={jsonLdFor(locale, page)} />
      <SiteHeader locale={locale} path={publicPath(page)} />
      <main>
        <nav aria-label="Breadcrumb" className="mx-auto max-w-6xl px-4 pt-8 md:px-6">
          <ol className="flex items-center gap-2 text-sm text-slate-500">
            <li>
              <a href={`/${locale}`} className="hover:text-slate-900">
                {getDictionary(locale).pages.homeCrumb}
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li className="text-slate-900">{copy.crumb}</li>
          </ol>
        </nav>
        <header className="mx-auto max-w-6xl px-4 pt-6 md:px-6">
          <h1 className="max-w-3xl font-display text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
            {copy.title}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">{copy.intro}</p>
        </header>
        {children}
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
