import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isShowcaseMode } from "@/lib/env";
import { signupError } from "@/lib/i18n/errors";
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
  return noIndexMetadata(locale, "signup");
}

export default function SignupPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      <SignupForm params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SignupForm({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const showcase = isShowcaseMode();
  const next = query.next || `/${locale}/dashboard`;
  return (
    <>
      <SiteHeader locale={locale} path="/signup" />
      <main className="mx-auto grid w-full max-w-md gap-6 px-4 py-16">
        <h1 className="font-display text-4xl">{dictionary.auth.signupTitle}</h1>
        {query.error ? <p className="text-sm text-primary">{signupError(query.error, dictionary.auth)}</p> : null}
        <form action={showcase ? undefined : "/api/auth/signup"} method="post" className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="next" value={next} />
          <Label htmlFor="name">{dictionary.auth.name}</Label>
          <Input id="name" name="name" autoComplete="name" disabled={showcase} />
          <Label htmlFor="email">{dictionary.auth.email}</Label>
          <Input id="email" name="email" type="email" required={!showcase} autoComplete="email" disabled={showcase} />
          <Label htmlFor="password">{dictionary.auth.password}</Label>
          <Input id="password" name="password" type="password" required={!showcase} minLength={8} autoComplete="new-password" disabled={showcase} />
          <p className="text-xs text-muted-foreground">{dictionary.auth.passwordRule}</p>
          <Button type={showcase ? "button" : "submit"} disabled={showcase}>
            {showcase ? dictionary.common.comingSoon : dictionary.auth.signupCta}
          </Button>
        </form>
        <p className="text-sm">
          {dictionary.auth.hasAccount}{" "}
          <a className="text-primary underline" href={`/${locale}/login?next=${encodeURIComponent(next)}`}>
            {dictionary.nav.login}
          </a>
        </p>
      </main>
    </>
  );
}
