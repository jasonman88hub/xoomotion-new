import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { COMPANY, FOUNDER, SITE_NAME } from "@/lib/site";

export function SiteFooter({ locale }: { locale: Locale }) {
  const dictionary = getDictionary(locale);
  return (
    <footer className="border-t border-border bg-ink text-[#f4efe6]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1.4fr_1fr] md:px-6">
        <div>
          <p className="font-display text-3xl">{SITE_NAME}</p>
          <p className="mt-3 max-w-md text-sm text-[#d9d0c2]">{dictionary.footer.blurb}</p>
        </div>
        <div className="text-sm text-[#d9d0c2]">
          <p>{COMPANY}</p>
          <p className="mt-1">{dictionary.footer.company}</p>
          <p className="mt-1">{FOUNDER}</p>
          <a className="mt-3 inline-block underline" href={`mailto:${dictionary.footer.contact}`}>
            {dictionary.footer.contact}
          </a>
          <p className="mt-6 text-xs">{dictionary.footer.rights}</p>
        </div>
      </div>
    </footer>
  );
}
