import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { htmlLang, isLocale, LOCALES, localeDirection, type Locale } from "@/lib/locales";
import { recordVisit } from "@/lib/events";
import { passwordChangeDestination } from "@/lib/password-change";
import { SupportSlot } from "@/components/support/slot";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  return {
    title: { default: dictionary.meta.title, template: "%s · XOOMOTION" },
    description: dictionary.meta.description,
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <div lang={htmlLang(locale)} dir={localeDirection(locale)} className="flex min-h-full flex-col">
      <Suspense fallback={null}>
        <PasswordGate locale={locale} />
      </Suspense>
      {children}
      <SupportSlot locale={locale} />
    </div>
  );
}

async function PasswordGate({ locale }: { locale: Locale }) {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const user = await currentUser();
  const destination = passwordChangeDestination(pathname, locale, Boolean(user?.mustChangePassword));
  if (destination) redirect(destination);
  if (user) await recordVisit(user.id);
  return null;
}
