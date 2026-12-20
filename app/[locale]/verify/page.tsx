import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { peekAuthToken } from "@/lib/account-access";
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
  return noIndexMetadata(locale, "verify");
}

export default function VerifyPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Verify params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Verify({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const copy = getDictionary(locale).auth;
  const token = query.token ?? "";
  const pending = token ? await peekAuthToken("verify", token) : null;
  const invalid = Boolean(query.error) || !pending;
  return (
    <>
      <SiteHeader locale={locale} path="/verify" />
      <main className="mx-auto grid w-full max-w-md gap-6 px-4 py-16">
        <h1 className="font-display text-4xl">{copy.verifyTitle}</h1>
        <p className="text-sm text-slate-600">{invalid ? copy.verifyInvalid : copy.verifyIntro}</p>
        {invalid ? (
          <a className="text-sm text-[#2563EB] underline" href={`/${locale}/login`}>
            {copy.loginTitle}
          </a>
        ) : (
          <form action="/api/auth/verify" method="post" className="grid gap-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="token" value={token} />
            <Button type="submit">{copy.verifyCta}</Button>
          </form>
        )}
      </main>
    </>
  );
}
