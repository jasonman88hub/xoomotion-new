import type { Metadata } from "next";
import { FaqSection } from "@/components/marketing/landing-page";
import { MarketingFrame } from "@/components/marketing/marketing-frame";
import { isLocale, type Locale } from "@/lib/locales";
import { publicMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  return publicMetadata(locale, "faq");
}

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  return (
    <MarketingFrame locale={locale} page="faq">
      <FaqSection locale={locale} showHeading={false} />
    </MarketingFrame>
  );
}
