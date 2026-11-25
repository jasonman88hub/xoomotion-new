import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { SITE_NAME, XOOCITY_URL } from "@/lib/site";

export function SiteFooter({ locale }: { locale: Locale }) {
  const dictionary = getDictionary(locale);
  const columns = [
    {
      title: dictionary.footer.columns.product,
      links: [
        { href: `/${locale}#pricing`, label: dictionary.nav.pricing },
        { href: `/${locale}#how`, label: dictionary.nav.how },
        { href: `/${locale}#demo`, label: dictionary.nav.samples },
        { href: `/${locale}#features`, label: dictionary.nav.features },
      ],
    },
    {
      title: dictionary.footer.columns.account,
      links: [
        { href: `/${locale}/login`, label: dictionary.nav.login },
        { href: `/${locale}/signup`, label: dictionary.nav.signup },
      ],
    },
    {
      title: dictionary.footer.columns.resources,
      links: [{ href: `/${locale}#faq`, label: dictionary.nav.faq }],
    },
    {
      title: dictionary.footer.columns.company,
      links: [
        { href: `/${locale}/terms`, label: dictionary.footer.terms },
        { href: `/${locale}/privacy`, label: dictionary.footer.privacy },
      ],
    },
  ];

  return (
    <footer className="bg-[#0F172A] py-12 text-gray-300">
      <div className="mx-auto w-full max-w-6xl px-4 md:px-6">
        <div className="mb-10 flex flex-col justify-between gap-10 lg:flex-row lg:gap-12">
          <div className="max-w-sm shrink-0">
            <a href={`/${locale}`} className="inline-flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#2563EB] text-xs font-semibold text-white">
                X
              </span>
              <span className="text-lg font-semibold tracking-tight text-white">{SITE_NAME}</span>
            </a>
            <p className="mt-4 text-sm leading-relaxed text-gray-400">{dictionary.footer.blurb}</p>
          </div>
          <nav
            aria-label={dictionary.footer.navLabel}
            className="grid flex-1 grid-cols-2 gap-8 sm:grid-cols-4 lg:max-w-3xl"
          >
            {columns.map((column) => (
              <div key={column.title}>
                <p className="mb-4 font-semibold text-white">{column.title}</p>
                <ul className="space-y-3">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <a href={link.href} className="text-sm text-gray-400 transition-colors hover:text-white">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="flex flex-col items-start gap-3 border-t border-gray-800 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <a
            href={XOOCITY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-gray-400 transition-colors hover:text-white"
          >
            {dictionary.footer.member}
          </a>
          <p className="text-xs text-gray-500">{dictionary.footer.rights}</p>
        </div>
      </div>
    </footer>
  );
}
