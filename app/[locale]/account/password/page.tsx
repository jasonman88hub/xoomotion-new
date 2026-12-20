import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PasswordField } from "@/components/auth/password-field";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { currentUser } from "@/lib/auth";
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
  return noIndexMetadata(locale, "login");
}

export default function PasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <PasswordForm params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PasswordForm({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const user = await currentUser();
  if (!user) redirect(`/${locale}/login?next=/${locale}/account/password`);
  const copy = dictionary.auth;
  const error =
    query.error === "current"
      ? copy.passwordChangeCurrent
      : query.error === "short"
        ? copy.passwordChangeShort
        : query.error === "mismatch"
          ? copy.passwordChangeMismatch
          : query.error === "same"
            ? copy.passwordChangeSame
            : query.error === "rate"
              ? copy.errorRate
              : query.error
                ? copy.errorConfig
                : null;
  return (
    <>
      <SiteHeader locale={locale} path="/account/password" />
      <main className="mx-auto grid w-full max-w-md gap-6 px-4 py-12">
        <h1 className="font-display text-3xl font-semibold text-slate-900">{copy.passwordChangeTitle}</h1>
        <p className="text-sm text-slate-600">{copy.passwordChangeIntro}</p>
        {error ? <p className="text-sm text-rose-700">{error}</p> : null}
        <form action="/api/account/password" method="post" className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <PasswordField
            id="current"
            name="current"
            label={copy.currentPassword}
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            autoComplete="current-password"
            required
          />
          <PasswordField
            id="next"
            name="next"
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
          <Button type="submit">{copy.passwordChangeCta}</Button>
        </form>
        <div className="grid gap-3">
          <form action="/api/auth/logout" method="post">
            <input type="hidden" name="locale" value={locale} />
            <Button type="submit" variant="outline" className="w-full">
              {dictionary.office.logout}
            </Button>
          </form>
          <a className="text-sm text-[#2563EB] underline" href={`/${locale}`}>
            {copy.passwordChangeHome}
          </a>
          <a className="text-sm text-[#2563EB] underline" href={`/${locale}/forgot`}>
            {copy.passwordChangeForgot}
          </a>
        </div>
      </main>
    </>
  );
}
