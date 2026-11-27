import { BrandLockup } from "@/components/brand-lockup";
import { LanguageMenu } from "@/components/marketing/language-menu";
import { PhoneMenu } from "@/components/marketing/phone-menu";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";

export function SiteHeader({ locale, path = "" }: { locale: Locale; path?: string }) {
  const dictionary = getDictionary(locale);
  const links = [
    [`/${locale}/how`, dictionary.nav.how],
    [`/${locale}#demo`, dictionary.nav.samples],
    [`/${locale}#features`, dictionary.nav.features],
    [`/${locale}/pricing`, dictionary.nav.pricing],
    [`/${locale}/faq`, dictionary.nav.faq],
    [`/${locale}/login`, dictionary.nav.login],
    [`/${locale}/dashboard`, dictionary.nav.dashboard],
  ] as const;

  return (
    <header className="sticky top-0 z-20 border-b border-[#D6E2F5] bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 md:px-6 md:py-3">
        <a href={`/${locale}`} className="inline-flex shrink-0 items-center">
          <BrandLockup tone="light" className="h-7 w-auto sm:h-8 md:h-10" />
        </a>
        <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex" aria-label="Primary">
          {links.slice(0, 5).map(([href, label]) => (
            <a key={href} href={href} className="hover:text-foreground">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageMenu locale={locale} path={path} label={dictionary.nav.language} />
          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <a href={`/${locale}/login`}>{dictionary.nav.login}</a>
          </Button>
          <Button asChild size="sm" className="hidden md:inline-flex">
            <a href={`/${locale}/dashboard`}>{dictionary.nav.dashboard}</a>
          </Button>
          <PhoneMenu label={dictionary.office.menu} links={links} />
        </div>
      </div>
    </header>
  );
}
