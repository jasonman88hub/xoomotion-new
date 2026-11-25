import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { htmlLang, LOCALES, type Locale } from "@/lib/locales";
import { SITE_NAME } from "@/lib/site";

const labels: Record<Locale, string> = {
  en: "EN",
  "zh-CN": "简体",
  "zh-TW": "繁體",
};

export function SiteHeader({ locale, path = "" }: { locale: Locale; path?: string }) {
  const dictionary = getDictionary(locale);
  const links = [
    [`/${locale}/how`, dictionary.nav.how],
    [`/${locale}#demo`, dictionary.nav.samples],
    [`/${locale}#features`, dictionary.nav.features],
    [`/${locale}/pricing`, dictionary.nav.pricing],
    [`/${locale}/faq`, dictionary.nav.faq],
  ] as const;

  return (
    <header className="sticky top-0 z-20 border-b border-[#D6E2F5] bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <a href={`/${locale}`} className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#2563EB] text-[11px] font-semibold text-white">
            X
          </span>
          {SITE_NAME}
        </a>
        <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex" aria-label="Primary">
            {links.map(([href, label]) => (
            <a key={href} href={href} className="hover:text-foreground">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <nav aria-label="Language" className="flex items-center rounded-full border border-border bg-card p-1 text-xs">
            {LOCALES.map((item) => (
              <a
                key={item}
                href={`/${item}${path}`}
                hrefLang={htmlLang(item)}
                aria-current={item === locale ? "page" : undefined}
                className={
                  item === locale
                    ? "rounded-full bg-[#0f172a] px-2 py-1 text-white"
                    : "rounded-full px-2 py-1 text-muted-foreground"
                }
              >
                {labels[item]}
              </a>
            ))}
          </nav>
          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <a href={`/${locale}/login`}>{dictionary.nav.login}</a>
          </Button>
          <Button asChild size="sm">
            <a href={`/${locale}/dashboard`}>{dictionary.nav.dashboard}</a>
          </Button>
        </div>
      </div>
      <details className="border-t border-border px-4 py-2 md:hidden">
        <summary className="cursor-pointer text-sm text-muted-foreground">{dictionary.nav.how}</summary>
        <div className="flex flex-col gap-2 py-3 text-sm">
          {links.map(([href, label]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
          <a href={`/${locale}/login`}>{dictionary.nav.login}</a>
        </div>
      </details>
    </header>
  );
}
