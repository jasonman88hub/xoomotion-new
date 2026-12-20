import { Suspense } from "react";
import type { Metadata } from "next";
import { PasswordField } from "@/components/auth/password-field";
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
  return noIndexMetadata(locale, "reset");
}

export default function ResetPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Reset params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Reset({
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
  const pending = query.token ? await peekAuthToken("reset", query.token) : null;
  const error =
    query.error === "short"
      ? copy.passwordChangeShort
      : query.error === "mismatch"
        ? copy.errorMismatch
        : query.error === "rate"
          ? copy.errorRate
          : query.error || !pending
            ? copy.resetInvalid
            : null;
  return (
    <>
      <SiteHeader locale={locale} path="/reset" />
      <main className="mx-auto grid w-full max-w-md gap-6 px-4 py-16">
        <h1 className="font-display text-4xl">{copy.resetTitle}</h1>
        <p className="text-sm text-slate-600">{copy.resetIntro}</p>
        {error ? <p className="text-sm text-rose-700">{error}</p> : null}
        {pending && query.token ? (
          <form action="/api/auth/reset" method="post" className="grid gap-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="token" value={query.token} />
            <PasswordField
              id="password"
              name="password"
              label={copy.newPassword}
              showLabel={copy.showPassword}
              hideLabel={copy.hidePassword}
              autoComplete="new-password"
              required
              minLength={10}
              hint={copy.passwordChangeShort}
            />
            <PasswordField
              id="confirm"
              name="confirm"
              label={copy.confirmPassword}
              showLabel={copy.showPassword}
              hideLabel={copy.hidePassword}
              autoComplete="new-password"
              required
              minLength={10}
            />
            <Button type="submit">{copy.resetCta}</Button>
          </form>
        ) : (
          <a className="text-sm text-[#2563EB] underline" href={`/${locale}/forgot`}>
            {copy.forgotLink}
          </a>
        )}
      </main>
    </>
  );
}
