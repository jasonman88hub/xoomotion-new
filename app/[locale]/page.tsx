import type { Metadata } from "next";
import { LandingPage } from "@/components/marketing/landing-page";
import { isLocale, type Locale } from "@/lib/locales";
import { publicMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  return publicMetadata(locale, "home");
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
