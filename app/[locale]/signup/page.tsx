import { Suspense } from "react";
import type { Metadata } from "next";
import { PasswordField } from "@/components/auth/password-field";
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
  searchParams: Promise<{ next?: string; error?: string; sent?: string }>;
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
  searchParams: Promise<{ next?: string; error?: string; sent?: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const copy = dictionary.auth;
  const showcase = isShowcaseMode();
  const next = query.next || `/${locale}/dashboard`;
  const error = signupError(query.error, copy);
  return (
    <>
      <SiteHeader locale={locale} path="/signup" />
      <main className="mx-auto grid w-full max-w-md gap-6 px-4 py-16">
        <h1 className="font-display text-4xl">{copy.signupTitle}</h1>
        {showcase ? <p className="text-sm text-slate-600">{dictionary.common.comingSoonBody}</p> : null}
        {query.sent === "1" ? <p className="text-sm text-slate-600">{copy.signupSent}</p> : null}
        {error ? <p className="text-sm text-rose-700">{error}</p> : null}
        <form action={showcase ? undefined : "/api/auth/signup"} method="post" className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="next" value={next} />
          <Label htmlFor="email">{copy.email}</Label>
          <Input id="email" name="email" type="email" required={!showcase} autoComplete="email" disabled={showcase} />
          <PasswordField
            id="password"
            name="password"
            label={copy.password}
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            autoComplete="new-password"
            required={!showcase}
            minLength={10}
            disabled={showcase}
            hint={copy.passwordChangeShort}
          />
          <PasswordField
            id="confirm"
            name="confirm"
            label={copy.confirmPassword}
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            autoComplete="new-password"
            required={!showcase}
            minLength={10}
            disabled={showcase}
          />
          <Label htmlFor="name">{copy.nameOptional}</Label>
          <Input id="name" name="name" autoComplete="name" disabled={showcase} />
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input name="terms" type="checkbox" value="yes" required={!showcase} disabled={showcase} className="mt-1" />
            <span>
              {copy.agreeTerms}{" "}
              <a className="text-[#2563EB] underline" href={`/${locale}/terms`}>
                {dictionary.footer.terms}
              </a>
            </span>
          </label>
          <Button type={showcase ? "button" : "submit"} disabled={showcase}>
            {showcase ? dictionary.common.comingSoon : copy.signupCta}
          </Button>
        </form>
        <p className="text-sm">
          {copy.hasAccount}{" "}
          <a className="text-primary underline" href={`/${locale}/login?next=${encodeURIComponent(next)}`}>
            {dictionary.nav.login}
          </a>
        </p>
      </main>
    </>
  );
}
