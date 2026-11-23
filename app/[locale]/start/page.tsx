import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { currentUser } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";

const languageOptions = [
  { value: "en", label: "English" },
  { value: "zh-CN", label: "简体中文" },
  { value: "zh-TW", label: "繁體中文" },
] as const;

export default function StartPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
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
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  if (!isDatabaseConfigured()) return <NotConfigured locale={locale} />;
  const user = await currentUser();
  const next = `/${locale}/start${query.url ? `?url=${encodeURIComponent(query.url)}` : query.mode === "upload" ? "?mode=upload" : ""}`;
  if (!user) redirect(`/${locale}/signup?next=${encodeURIComponent(next)}`);
  const uploadFirst = query.mode === "upload";
  return (
    <>
      <SiteHeader locale={locale} path="/start" />
      <main className="mx-auto grid w-full max-w-xl gap-8 px-4 py-12">
        <div>
          <h1 className="font-display text-5xl">{dictionary.start.title}</h1>
          <p className="mt-3 text-muted-foreground">{dictionary.start.intro}</p>
          <p className="mt-2 text-sm text-muted-foreground">{dictionary.start.languageHint}</p>
        </div>
        {query.error ? <p className="text-sm text-primary">{query.error}</p> : null}
        <div className={uploadFirst ? "order-2" : "order-1"}>
          <form action="/api/jobs" method="post" className="grid gap-4 rounded-3xl border border-border bg-card p-5">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="sourceType" value="url" />
            <Label htmlFor="url">{dictionary.start.urlLabel}</Label>
            <Input id="url" name="url" type="url" required defaultValue={query.url ?? ""} placeholder="https://" />
            <LanguageFields locale={locale} tier={user.tier} label={dictionary.start.languages} />
            <Button type="submit">{dictionary.start.submit}</Button>
          </form>
        </div>
        <div className={uploadFirst ? "order-1" : "order-2"}>
          <form
            action="/api/jobs"
            method="post"
            encType="multipart/form-data"
            className="grid gap-4 rounded-3xl border border-border bg-card p-5"
          >
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="sourceType" value="upload" />
            <Label htmlFor="file">{dictionary.start.fileLabel}</Label>
            <Input id="file" name="file" type="file" required accept=".ppt,.pptx,.pdf,application/pdf" />
            <LanguageFields locale={locale} tier={user.tier} label={dictionary.start.languages} />
            <Button type="submit" variant="secondary">
              {dictionary.start.submit}
            </Button>
          </form>
        </div>
      </main>
    </>
  );
}

function LanguageFields({
  locale,
  tier,
  label,
}: {
  locale: Locale;
  tier: string;
  label: string;
}) {
  const multiple = tier === "pro";
  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-medium">{label}</legend>
      {languageOptions.map((option) => (
        <label key={option.value} className="flex items-center gap-2 text-sm">
          <input
            type={multiple ? "checkbox" : "radio"}
            name="languages"
            value={option.value}
            defaultChecked={option.value === (locale === "en" ? "en" : locale)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
