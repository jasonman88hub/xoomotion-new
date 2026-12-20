import { Suspense } from "react";
import type { Metadata } from "next";
import { PasswordField } from "@/components/auth/password-field";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  return noIndexMetadata(locale, "login");
}

export default function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string; next?: string; magic?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <LoginForm params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string; next?: string; magic?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const next = query.next || `/${locale}/dashboard`;
  const showcase = isShowcaseMode();
  return (
    <>
      <SiteHeader locale={locale} path="/login" />
      <main className="mx-auto grid w-full max-w-md gap-8 px-4 py-16">
        <h1 className="font-display text-4xl">{dictionary.auth.loginTitle}</h1>
        {query.magic === "sent" ? <p className="text-sm text-slate-600">{dictionary.auth.magicSent}</p> : null}
        {query.error === "disabled" ? <p className="text-sm text-primary">{dictionary.auth.disabled}</p> : null}
        {query.error === "magic" || query.error === "verify" ? (
          <p className="text-sm text-primary">{dictionary.auth.magicInvalid}</p>
        ) : null}
        {query.error && query.error !== "disabled" && query.error !== "magic" && query.error !== "verify" ? (
          <p className="text-sm text-primary">{dictionary.auth.badLogin}</p>
        ) : null}
        <form action="/api/auth/login" method="post" className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="next" value={next} />
          <Label htmlFor="email">{dictionary.auth.email}</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" />
          <PasswordField
            id="password"
            name="password"
            label={dictionary.auth.password}
            showLabel={dictionary.auth.showPassword}
            hideLabel={dictionary.auth.hidePassword}
            autoComplete="current-password"
            required
          />
          <a className="text-sm text-[#2563EB] underline" href={`/${locale}/forgot`}>
            {dictionary.auth.forgotLink}
          </a>
          <Button type="submit" className="h-12 text-base">{dictionary.auth.loginCta}</Button>
        </form>
        {showcase ? null : (
          <form action="/api/auth/magic" method="post" className="grid gap-3 rounded-3xl border border-border bg-card p-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="next" value={next} />
            <p className="text-sm text-muted-foreground">{dictionary.auth.magicHint}</p>
            <Label htmlFor="magic-email">{dictionary.auth.email}</Label>
            <Input id="magic-email" name="email" type="email" required />
            <Button type="submit" variant="outline">
              {dictionary.auth.magicCta}
            </Button>
          </form>
        )}
        <p className="text-sm">
          {dictionary.auth.noAccount}{" "}
          <a className="text-primary underline" href={`/${locale}/signup?next=${encodeURIComponent(next)}`}>
            {dictionary.nav.signup}
          </a>
        </p>
      </main>
    </>
  );
}
