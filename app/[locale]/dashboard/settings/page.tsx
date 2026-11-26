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
import { getCreditAccess } from "@/lib/tiers";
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
  const access = await getCreditAccess(user.id, user.credits);
  const brandOpen = access.languages === "all";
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
      <section id="brand" className="mt-8 max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{locale === "zh-CN" ? "品牌" : "Brand"}</h2>
        {brandOpen ? (
          <form action="/api/account/brand" method="post" encType="multipart/form-data" className="mt-4 grid gap-3">
            <input type="hidden" name="locale" value={locale} />
            {user.logoKey ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/api/account/brand" alt="" className="h-20 w-20 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] object-contain" />
            ) : (
              <p className="text-sm text-slate-500">{locale === "zh-CN" ? "还没有 Logo。" : "No logo yet."}</p>
            )}
            <Label htmlFor="logo">{locale === "zh-CN" ? "上传 Logo（PNG、JPG 或 SVG，小于 2MB）" : "Upload a logo (PNG, JPG, or SVG, under 2MB)"}</Label>
            <Input id="logo" name="logo" type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" />
            <Label htmlFor="brandColor">{locale === "zh-CN" ? "品牌色" : "Brand colour"}</Label>
            <Input id="brandColor" name="brandColor" type="color" defaultValue={user.brandColor ?? "#2563eb"} className="h-11 w-24" />
            <div className="flex gap-2">
              <Button type="submit">{user.logoKey ? (locale === "zh-CN" ? "替换" : "Replace") : locale === "zh-CN" ? "上传" : "Upload"}</Button>
              {user.logoKey ? (
                <Button type="submit" name="remove" value="1" variant="outline">
                  {locale === "zh-CN" ? "移除" : "Remove"}
                </Button>
              ) : null}
            </div>
          </form>
        ) : (
          <p className="mt-3 text-sm text-slate-600">
            {locale === "zh-CN" ? "上传自己的 Logo 和品牌色需要 $59.90 额度包。" : "A logo and brand colour need the $59.90 pack."}{" "}
            <a href={`/${locale}#pricing`} className="font-medium text-[#2563EB] underline">
              {dictionary.office.upgrade}
            </a>
          </p>
        )}
      </section>
    </AppShell>
  );
}
