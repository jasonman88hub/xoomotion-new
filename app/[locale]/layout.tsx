import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { htmlLang, isLocale, LOCALES, ogLocale, type Locale } from "@/lib/locales";
import { ogImage } from "@/lib/brand";
import { localeAlternates, siteUrl } from "@/lib/site";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const origin = siteUrl();
  return {
    title: { default: dictionary.meta.title, template: "%s · XOOMOTION" },
    description: dictionary.meta.description,
    alternates: localeAlternates(locale),
    openGraph: {
      title: dictionary.meta.ogTitle,
      description: dictionary.meta.description,
      url: `${origin}/${locale}`,
      siteName: "XOOMOTION",
      locale: ogLocale(locale),
      type: "website",
      images: [ogImage],
    },
    robots: { index: true, follow: true },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div lang={htmlLang(locale)} className="flex min-h-full flex-col">
      {children}
    </div>
  );
}
