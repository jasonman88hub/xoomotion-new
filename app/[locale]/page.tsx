import type { Metadata } from "next";
import { LandingPage } from "@/components/marketing/landing-page";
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
    title: { absolute: dictionary.meta.title },
    description: dictionary.meta.description,
    alternates,
    openGraph: {
      title: dictionary.meta.ogTitle,
      description: dictionary.meta.description,
      url: alternates.canonical,
      siteName: "XOOMOTION",
      locale: ogLocale(locale),
      type: "website",
      images: [ogImage],
    },
  };
}

export default async function LocaleHome({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  return <LandingPage locale={locale} />;
}
