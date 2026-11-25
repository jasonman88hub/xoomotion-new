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
    title: dictionary.legal.privacyTitle,
    description: dictionary.legal.privacy[0],
    alternates: {
      canonical: `${alternates.canonical}/privacy`,
      languages: Object.fromEntries(
        Object.entries(alternates.languages).map(([key, url]) => [key, `${url}/privacy`]),
      ),
    },
    openGraph: {
      title: dictionary.legal.privacyTitle,
      description: dictionary.legal.privacy[0],
      url: `${alternates.canonical}/privacy`,
      siteName: "XOOMOTION",
      locale: ogLocale(locale),
      type: "website",
      images: [ogImage],
    },
  };
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  return (
    <LegalDocument
      locale={locale}
      path="/privacy"
      title={dictionary.legal.privacyTitle}
      paragraphs={dictionary.legal.privacy}
    />
  );
}
