"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BottomTabs } from "@/components/app/bottom-tabs";
import { MobileNav } from "@/components/app/mobile-nav";
import { HeaderLockup } from "@/components/brand-lockup";
import { LanguageMenu } from "@/components/marketing/language-menu";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/locales";
import { adminNavIds, type AdminNavId } from "@/lib/roles";

function navActive(match: "exact" | "prefix" | "videos", path: string, bare: string) {
  switch (match) {
    case "exact":
      return path === bare;
    case "prefix":
      return path === bare || path.startsWith(`${bare}/`);
    case "videos":
      return path.startsWith("/dashboard/videos") || path.startsWith("/dashboard/jobs");
    default: {
      const exhaustive: never = match;
      return exhaustive;
    }
  }
}

export function AppShell({
  locale,
  section,
  name,
  email,
  isAdmin,
  superadmin = false,
  children,
}: {
  locale: Locale;
  path?: string;
  section: "customer" | "admin";
  name: string;
  email: string;
  isAdmin: boolean;
  superadmin?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const prefix = `/${locale}`;
  const path = pathname.startsWith(prefix) ? pathname.slice(prefix.length) || "/" : pathname;
  const dictionary = getDictionary(locale);
  const customer = [
    { href: `/${locale}/dashboard`, label: dictionary.office.overview, match: "exact" as const },
    { href: `/${locale}/dashboard/videos`, label: dictionary.office.videos, match: "videos" as const },
    { href: `/${locale}/dashboard/new`, label: dictionary.office.newVideo, match: "exact" as const },
    { href: `/${locale}/dashboard/guide`, label: dictionary.studio.guideLink, match: "exact" as const },
    { href: `/${locale}/dashboard/orders`, label: dictionary.office.orders, match: "exact" as const },
    { href: `/${locale}/dashboard/settings`, label: dictionary.office.settings, match: "exact" as const },
  ];
  const adminLinks: Record<AdminNavId, { href: string; label: string; match: "exact" | "prefix" }> = {
    overview: { href: `/${locale}/admin`, label: dictionary.admin.overview, match: "exact" },
    orders: { href: `/${locale}/admin/orders`, label: dictionary.admin.orders, match: "prefix" },
    users: { href: `/${locale}/admin/users`, label: dictionary.admin.users, match: "prefix" },
    jobs: { href: `/${locale}/admin/jobs`, label: dictionary.admin.jobs, match: "prefix" },
    music: { href: `/${locale}/admin/music`, label: dictionary.admin.music, match: "prefix" },
    insights: { href: `/${locale}/admin/insights`, label: dictionary.admin.insights, match: "prefix" },
    outreach: { href: `/${locale}/admin/outreach`, label: dictionary.admin.outreach, match: "prefix" },
    social: { href: `/${locale}/admin/social`, label: dictionary.admin.social, match: "prefix" },
    kb: { href: `/${locale}/admin/kb`, label: dictionary.support.navKb, match: "prefix" },
    inquiries: { href: `/${locale}/admin/leads?tab=archive`, label: dictionary.support.archiveTab, match: "prefix" },
    leads: { href: `/${locale}/admin/leads`, label: dictionary.support.navLeads, match: "prefix" },
  };
  const admin = adminNavIds(superadmin).map((id) => adminLinks[id]);
  const items = (section === "admin" ? admin : customer).map((item) => ({
    href: item.href,
    label: item.label,
    active: navActive(item.match, path, item.href.replace(`/${locale}`, "")),
  }));
  if (section === "customer" && isAdmin) {
    items.push({ href: `/${locale}/admin`, label: dictionary.office.adminLink, active: false });
  }
  if (section === "admin") {
    items.push({ href: `/${locale}/dashboard`, label: dictionary.office.customerLink, active: path.startsWith("/dashboard") });
  }

  return (
    <div
      className={
        section === "customer"
          ? "phone-app app-canvas min-h-screen overflow-x-hidden md:grid md:grid-cols-[220px_minmax(0,1fr)]"
          : "app-canvas min-h-screen overflow-x-hidden md:grid md:grid-cols-[220px_minmax(0,1fr)]"
      }
      data-locale={locale}
    >
      <aside className="hidden min-h-screen w-[220px] flex-col bg-[#1E3A8A] text-white md:flex">
        <Link href={`/${locale}/dashboard`} className="inline-flex px-4 py-4">
          <HeaderLockup tone="dark" />
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5 px-2" aria-label="Account">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                item.active
                  ? "rounded-lg bg-white/15 px-2.5 py-1.5 text-sm font-medium text-white"
                  : "rounded-lg px-2.5 py-1.5 text-sm text-white/75 hover:bg-white/10 hover:text-white"
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-white/15 px-4 py-3">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-xs text-white/60">{email}</p>
          <form action="/api/auth/logout" method="post" className="mt-2">
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="text-xs text-white/80 underline">
              {dictionary.office.logout}
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="relative sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-3 py-2 md:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link href={`/${locale}/dashboard`} className="inline-flex shrink-0 md:hidden">
              <HeaderLockup tone="light" />
            </Link>
            <p className="hidden truncate text-sm text-slate-500 md:block">{section === "admin" ? dictionary.admin.kicker : name}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {section === "admin" ? <MobileNav label={dictionary.office.menu} items={items} /> : null}
            <LanguageMenu locale={locale} path={path} label={dictionary.nav.language} />
          </div>
        </header>
        <div className={section === "customer" ? "app-dense mx-auto w-full max-w-screen-2xl px-3 py-3 pb-24 text-sm md:px-4 md:py-4 md:pb-4" : "app-dense mx-auto w-full max-w-screen-2xl px-3 py-3 text-sm md:px-4 md:py-4"}>
          {children}
        </div>
      </div>
      {section === "customer" ? <BottomTabs locale={locale} path={path} /> : null}
    </div>
  );
}
