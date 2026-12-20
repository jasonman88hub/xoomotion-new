import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  return noIndexMetadata(locale, "forgot");
}

export default function ForgotPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Forgot params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Forgot({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const copy = getDictionary(locale).auth;
  return (
    <>
      <SiteHeader locale={locale} path="/forgot" />
      <main className="mx-auto grid w-full max-w-md gap-6 px-4 py-16">
        <h1 className="font-display text-4xl">{copy.forgotTitle}</h1>
        <p className="text-sm text-slate-600">{query.sent === "1" ? copy.forgotSent : copy.forgotIntro}</p>
        <form action="/api/auth/forgot" method="post" className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <Label htmlFor="email">{copy.email}</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" />
          <Button type="submit">{copy.forgotCta}</Button>
        </form>
        <a className="text-sm text-[#2563EB] underline" href={`/${locale}/login`}>
          {copy.loginTitle}
        </a>
      </main>
    </>
  );
}
