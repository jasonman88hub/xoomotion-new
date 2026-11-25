import { Suspense } from "react";
import type { Metadata } from "next";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { SiteHeader } from "@/components/marketing/site-header";
import { isShowcaseMode } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { noIndexMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  return noIndexMetadata(locale, "magic");
}

export default function MagicPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; next?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <MagicNotice params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function MagicNotice({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; next?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  if (isShowcaseMode()) return <ComingSoon locale={locale} />;
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const href = query.token
    ? `/api/auth/magic/verify?token=${encodeURIComponent(query.token)}&locale=${locale}&next=${encodeURIComponent(query.next || `/${locale}/dashboard`)}`
    : `/${locale}/login`;
  return (
    <>
      <SiteHeader locale={locale} path="/magic" />
      <main className="mx-auto max-w-lg px-4 py-16">
        <h1 className="font-display text-4xl">{dictionary.auth.magicCta}</h1>
        <p className="mt-4 text-muted-foreground">{dictionary.auth.magicLocal}</p>
        <a className="mt-6 inline-block break-all text-primary underline" href={href}>
          {href}
        </a>
      </main>
    </>
  );
}
