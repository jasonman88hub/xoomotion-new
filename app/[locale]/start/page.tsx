import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { isShowcaseMode } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/locales";
import { noIndexMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  return noIndexMetadata(locale, "start");
}

export default function StartPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <Start params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Start({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  if (isShowcaseMode()) return <ComingSoon locale={locale} />;
  const query = await searchParams;
  const search = new URLSearchParams();
  if (query.url) search.set("url", query.url);
  if (query.mode) search.set("mode", query.mode);
  if (query.error) search.set("error", query.error);
  const suffix = search.size > 0 ? `?${search.toString()}` : "";
  redirect(`/${locale}/dashboard/new${suffix}`);
  return null;
}
