import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, LOCALE_COOKIE, pickLocale } from "@/lib/locales";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-lg px-6 py-24">
          <p className="text-xs tracking-[0.18em] text-secondary uppercase">XOOMOTION</p>
          <h1 className="mt-3 font-display text-5xl">That page is not here.</h1>
        </main>
      }
    >
      <MissingPage />
    </Suspense>
  );
}

async function MissingPage() {
  const jar = await cookies();
  const saved = jar.get(LOCALE_COOKIE)?.value;
  const locale = saved && isLocale(saved) ? saved : pickLocale((await headers()).get("accept-language"));
  const dictionary = getDictionary(locale);
  return (
    <main className="mx-auto max-w-lg px-6 py-24" lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <p className="text-xs tracking-[0.18em] text-secondary uppercase">XOOMOTION</p>
      <h1 className="mt-3 font-display text-5xl">{dictionary.notFound.title}</h1>
      <p className="mt-4 text-muted-foreground">{dictionary.notFound.body}</p>
      <a href={`/${locale}`} className="mt-6 inline-block text-primary underline">
        {dictionary.notFound.home}
      </a>
    </main>
  );
}
