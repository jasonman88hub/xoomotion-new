import { Suspense } from "react";
import type { Metadata } from "next";
import { ComingSoon } from "@/components/marketing/coming-soon";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { isShowcaseMode } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { hashToken } from "@/lib/tokens";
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
  const next = query.next || `/${locale}/dashboard`;
  const prisma = getPrisma();
  const link = query.token && prisma ? await prisma.magicLink.findUnique({ where: { tokenHash: hashToken(query.token) } }) : null;
  const pending = Boolean(link && !link.usedAt && link.expiresAt.getTime() >= Date.now());
  return (
    <>
      <SiteHeader locale={locale} path="/magic" />
      <main className="mx-auto grid w-full max-w-md gap-6 px-4 py-16">
        <h1 className="font-display text-4xl">{dictionary.auth.magicCta}</h1>
        <p className="text-sm text-slate-600">{pending ? dictionary.auth.magicIntro : dictionary.auth.magicInvalid}</p>
        {pending && query.token ? (
          <form action="/api/auth/magic/verify" method="post" className="grid gap-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="token" value={query.token} />
            <input type="hidden" name="next" value={next} />
            <Button type="submit">{dictionary.auth.magicContinue}</Button>
          </form>
        ) : (
          <a className="text-sm text-[#2563EB] underline" href={`/${locale}/login`}>
            {dictionary.auth.loginTitle}
          </a>
        )}
      </main>
    </>
  );
}
