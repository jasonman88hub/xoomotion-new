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
import { LogoFrames } from "@/components/brand/logo-frames";
import { brandCopy } from "@/lib/brand-copy";
import { readBrandLogo } from "@/lib/brand-store";
import { publishCopy } from "@/lib/publish-flow";
import { logoPixelSize } from "@/worker/logo";
import { LanguageMenu } from "@/components/marketing/language-menu";
import { mobileCopy } from "@/lib/mobile-copy";
import { getCreditAccess } from "@/lib/tiers";
import { isAdmin } from "@/lib/roles";

export default function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ saved?: string; email?: string; error?: string }>;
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
  searchParams: Promise<{ saved?: string; email?: string; error?: string }>;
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
  const brand = brandCopy(locale);
  const flow = publishCopy(locale);
  const logoBytes = user.logoKey ? await readBrandLogo(user.logoKey) : null;
  const logoPixels = logoBytes?.byteLength ? await logoPixelSize(logoBytes) : null;
  const logoSrc = user.logoKey ? `/api/account/brand?v=${user.updatedAt.getTime()}` : null;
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
      <article className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 md:hidden">
        <p className="font-display text-4xl font-semibold text-[#2563EB]">{user.credits}</p>
        <p className="mt-1 text-sm font-semibold text-slate-900">{dictionary.office.creditsRemaining}</p>
      </article>
      <nav className="mt-4 grid rounded-2xl border border-[#E2E8F0] bg-white md:hidden">
        <a className="flex min-h-12 flex-col justify-center border-b border-[#F1F5F9] px-4 py-3 text-sm font-semibold" href={`/${locale}/dashboard/orders`}>
          {dictionary.office.orders}
          <span className="mt-0.5 block text-xs font-normal text-slate-500">{dictionary.office.ordersIntro}</span>
        </a>
        <a className="flex min-h-12 items-center border-b border-[#F1F5F9] px-4 py-3 text-sm font-semibold" href={`/${locale}/dashboard/guide`}>
          {dictionary.studio.guideLink}
        </a>
        <div className="flex min-h-12 items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm font-semibold text-slate-900">{dictionary.nav.language}</span>
          <LanguageMenu locale={locale} path="/dashboard/settings" label={dictionary.nav.language} />
        </div>
        {isAdmin(user) ? (
          <a className="border-t border-[#F1F5F9] px-4 py-3 text-sm font-semibold" href={`/${locale}/admin`}>
            {dictionary.office.adminLink}
          </a>
        ) : null}
      </nav>
      <p className="mt-2 max-w-xl text-sm text-slate-600">{dictionary.office.settingsIntro}</p>
      <p className="mt-2 text-sm text-slate-500 md:hidden">{mobileCopy(locale).lengthNote}</p>
      <p className="mt-2 text-sm text-slate-500">
        {dictionary.office.memberSince.replace("{date}", formatWhen(user.createdAt, locale))}
      </p>
      {query.saved ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.office.saved}</p> : null}
      {query.email === "sent" ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.auth.emailChangeSent}</p> : null}
      {query.email === "changed" ? <p className="mt-4 text-sm text-[#1D4ED8]">{dictionary.auth.emailChangeDone}</p> : null}
      {query.error ? <p className="mt-4 text-sm text-rose-700">{dictionary.auth.accountActionError}</p> : null}
      <form action="/api/auth/logout" method="post" className="mt-4 md:hidden">
        <input type="hidden" name="locale" value={locale} />
        <button type="submit" className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-[#BFDBFE] text-sm font-semibold text-[#1D4ED8]">
          {dictionary.office.logout}
        </button>
      </form>
      <form action="/api/account" method="post" className="mt-8 grid max-w-lg gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <input type="hidden" name="locale" value={locale} />
        <Label htmlFor="name">{dictionary.auth.name}</Label>
        <Input id="name" name="name" defaultValue={user.name ?? ""} required maxLength={80} />
        <Label htmlFor="email">{dictionary.auth.email}</Label>
        <Input id="email" value={user.email} readOnly />
        {user.pendingEmail ? <p className="text-sm text-slate-600">{dictionary.auth.emailChangePending.replace("{email}", user.pendingEmail)}</p> : null}
        <Button type="submit" className="w-fit">
          {dictionary.office.saveName}
        </Button>
      </form>
      <form action="/api/account/email" method="post" className="mt-8 grid max-w-lg gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <input type="hidden" name="locale" value={locale} />
        <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.auth.emailChangeTitle}</h2>
        <p className="text-sm text-slate-600">{dictionary.auth.emailChangeIntro}</p>
        <Label htmlFor="new-email">{dictionary.auth.emailChangeNew}</Label>
        <Input id="new-email" name="email" type="email" required autoComplete="email" />
        <Label htmlFor="email-password">{dictionary.auth.currentPassword}</Label>
        <Input id="email-password" name="password" type="password" required autoComplete="current-password" />
        <Button type="submit" className="w-fit">{dictionary.auth.emailChangeCta}</Button>
      </form>
      <form action="/api/account/delete" method="post" className="mt-8 grid max-w-lg gap-4 rounded-2xl border border-[#FECACA] bg-white p-5">
        <input type="hidden" name="locale" value={locale} />
        <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.auth.deleteTitle}</h2>
        <p className="text-sm text-slate-600">{dictionary.auth.deleteIntro}</p>
        <Label htmlFor="delete-confirm">{dictionary.auth.deleteConfirm}</Label>
        <Input id="delete-confirm" name="confirm" required />
        <Label htmlFor="delete-password">{dictionary.auth.currentPassword}</Label>
        <Input id="delete-password" name="password" type="password" required autoComplete="current-password" />
        <Button type="submit" variant="outline" className="w-fit">{dictionary.auth.deleteCta}</Button>
      </form>
      <section id="brand" className="mt-8 max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <h2 className="font-display text-2xl font-semibold text-slate-900">{brand.title}</h2>
        {brandOpen ? (
          <form action="/api/account/brand" method="post" encType="multipart/form-data" className="mt-4 grid gap-3">
            <input type="hidden" name="locale" value={locale} />
            {user.logoKey ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoSrc ?? "/api/account/brand"} alt="" className="h-20 w-20 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] object-contain" />
            ) : (
              <p className="text-sm text-slate-500">{brand.empty}</p>
            )}
            <Label htmlFor="logo">{brand.logo}</Label>
            <Input id="logo" name="logo" type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" />
            <Label htmlFor="brandColor">{brand.color}</Label>
            <Input id="brandColor" name="brandColor" type="color" defaultValue={user.brandColor ?? "#2563eb"} className="h-11 w-24" />
            {logoSrc && logoPixels ? (
              <LogoFrames src={logoSrc} wide={flow.wide} tall={flow.tall} logoWidth={logoPixels.width} logoHeight={logoPixels.height} />
            ) : null}
            <p className="text-xs text-slate-500">{flow.fixed}</p>
            <div className="flex gap-2">
              <Button type="submit">{user.logoKey ? brand.replace : brand.upload}</Button>
              {user.logoKey ? (
                <Button type="submit" name="remove" value="1" variant="outline">
                  {brand.remove}
                </Button>
              ) : null}
            </div>
          </form>
        ) : (
          <p className="mt-3 text-sm text-slate-600">
            {brand.locked}{" "}
            <a href={`/${locale}#pricing`} className="font-medium text-[#2563EB] underline">
              {dictionary.office.upgrade}
            </a>
          </p>
        )}
      </section>
    </AppShell>
  );
}
