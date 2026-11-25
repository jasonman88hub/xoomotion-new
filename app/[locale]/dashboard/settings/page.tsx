import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, formatWhen, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";

export default function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Settings params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Settings({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const gate = await requireCustomer(locale, `/${locale}/dashboard/settings`);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const user = gate.user;
  return (
    <AppShell
      locale={locale}
      path="/dashboard/settings"
      section="customer"
      name={displayName(user)}
      email={user.email}
      isAdmin={isAdmin(user)}
    >
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.office.settingsTitle}</h1>
      <p className="mt-2 max-w-xl text-sm text-slate-600">{dictionary.office.settingsIntro}</p>
      <p className="mt-2 text-sm text-slate-500">
        {dictionary.office.memberSince.replace("{date}", formatWhen(user.createdAt, locale))}
      </p>
      {query.saved ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.office.saved}</p> : null}
      <form action="/api/account" method="post" className="mt-8 grid max-w-lg gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <input type="hidden" name="locale" value={locale} />
        <Label htmlFor="name">{dictionary.auth.name}</Label>
        <Input id="name" name="name" defaultValue={user.name ?? ""} required maxLength={80} />
        <Label htmlFor="email">{dictionary.auth.email}</Label>
        <Input id="email" value={user.email} readOnly />
        <Button type="submit" className="w-fit">
          {dictionary.office.saveName}
        </Button>
      </form>
    </AppShell>
  );
}
