import type { Metadata } from "next";
import { LegalDocument } from "@/components/marketing/legal-document";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, ogLocale, type Locale } from "@/lib/locales";
import { ogImage } from "@/lib/brand";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const alternates = localeAlternates(locale);
  return {
    title: dictionary.legal.termsTitle,
    description: dictionary.legal.terms[0],
    alternates: {
      canonical: `${alternates.canonical}/terms`,
      languages: Object.fromEntries(
        Object.entries(alternates.languages).map(([key, url]) => [key, `${url}/terms`]),
      ),
    },
    openGraph: {
      title: dictionary.legal.termsTitle,
      description: dictionary.legal.terms[0],
      url: `${alternates.canonical}/terms`,
      siteName: "XOOMOTION",
      locale: ogLocale(locale),
      type: "website",
      images: [ogImage],
    },
  };
}

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  return (
    <LegalDocument
      locale={locale}
      path="/terms"
      title={dictionary.legal.termsTitle}
      paragraphs={dictionary.legal.terms}
    />
  );
}
