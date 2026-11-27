import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { InquiryForm } from "@/components/support/inquiry-form";
import { LeadForm } from "@/components/support/lead-form";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  const alternates = localeAlternates(locale, "/contact");
  return { title: copy.contactTitle, description: copy.contactIntro, alternates, robots: { index: true, follow: true } };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const copy = getDictionary(locale).support;
  return (
    <>
      <SiteHeader locale={locale} path="/contact" />
      <main className="mx-auto w-full max-w-xl px-4 py-10">
        <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.contactTitle}</h1>
        <p className="mt-3 text-[15px] font-normal leading-6 text-slate-600">{copy.contactIntro}</p>
        <p className="mt-2 text-[15px] font-normal leading-6 text-slate-600">{copy.replyWithin}</p>
        <p className="mt-3">
          <a className="text-[15px] text-[#2563EB]" href="#leave-message">
            {copy.leaveMessage}
          </a>
        </p>
        <div className="mt-6 rounded-[12px] border border-[#EEE] bg-white p-4">
          <InquiryForm locale={locale} copy={copy} page={`/${locale}/contact`} />
        </div>
        <p className="mt-4">
          <a className="text-[15px] text-[#2563EB]" href={`/${locale}/contact/lookup`}>
            {copy.lookupLink}
          </a>
        </p>
        <h2 id="leave-message" className="mt-10 font-display text-2xl font-semibold text-slate-900">
          {copy.leaveMessage}
        </h2>
        <p className="mt-2 text-[15px] font-normal leading-6 text-slate-600">{copy.leadsIntro}</p>
        <div className="mt-4 rounded-[12px] border border-[#EEE] bg-white p-4">
          <LeadForm locale={locale} copy={copy} page={`/${locale}/contact`} />
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
