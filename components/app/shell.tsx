import { MobileNav } from "@/components/app/mobile-nav";
import { faintGrid } from "@/lib/office";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES, type Locale } from "@/lib/locales";
import { SITE_NAME } from "@/lib/site";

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

const localeLabel: Record<Locale, string> = {
  en: "EN",
  "zh-CN": "简体",
  "zh-TW": "繁體",
};

export function AppShell({
  locale,
  path,
  section,
  name,
  email,
  isAdmin,
  children,
}: {
  locale: Locale;
  path: string;
  section: "customer" | "admin";
  name: string;
  email: string;
  isAdmin: boolean;
  children: React.ReactNode;
}) {
  const dictionary = getDictionary(locale);
  const customer = [
    { href: `/${locale}/dashboard`, label: dictionary.office.overview, match: "exact" as const },
    { href: `/${locale}/dashboard/videos`, label: dictionary.office.videos, match: "videos" as const },
    { href: `/${locale}/dashboard/new`, label: dictionary.office.newVideo, match: "exact" as const },
    { href: `/${locale}/dashboard/orders`, label: dictionary.office.orders, match: "exact" as const },
    { href: `/${locale}/dashboard/settings`, label: dictionary.office.settings, match: "exact" as const },
  ];
  const admin = [
    { href: `/${locale}/admin`, label: dictionary.admin.overview, match: "exact" as const },
    { href: `/${locale}/admin/orders`, label: dictionary.admin.orders, match: "prefix" as const },
    { href: `/${locale}/admin/users`, label: dictionary.admin.users, match: "prefix" as const },
    { href: `/${locale}/admin/jobs`, label: dictionary.admin.jobs, match: "prefix" as const },
    { href: `/${locale}/admin/music`, label: dictionary.admin.music, match: "prefix" as const },
    { href: `/${locale}/admin/outreach`, label: dictionary.admin.outreach, match: "prefix" as const },
  ];
  const items = (section === "admin" ? admin : customer).map((item) => ({
    href: item.href,
    label: item.label,
    active: navActive(item.match, path, item.href.replace(`/${locale}`, "")),
  }));
  if (section === "customer" && isAdmin) {
    items.push({ href: `/${locale}/admin`, label: dictionary.office.adminLink, active: false });
  }
  if (section === "admin") {
    items.push({ href: `/${locale}/dashboard`, label: dictionary.office.customerLink, active: false });
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]" style={faintGrid}>
      <aside className="hidden min-h-screen flex-col bg-[#1E3A8A] text-white md:flex">
        <a href={`/${locale}/dashboard`} className="flex items-center gap-2 px-5 py-5 text-lg font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#2563EB] text-[11px] font-semibold text-white">X</span>
          {SITE_NAME}
        </a>
        <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Account">
          {items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={
                item.active
                  ? "rounded-xl bg-white/15 px-3 py-2 text-sm font-medium text-white"
                  : "rounded-xl px-3 py-2 text-sm text-white/75 hover:bg-white/10 hover:text-white"
              }
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="border-t border-white/15 px-5 py-4">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-xs text-white/60">{email}</p>
          <form action="/api/auth/logout" method="post" className="mt-3">
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="text-xs text-white/80 underline">
              {dictionary.office.logout}
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="relative sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <a href={`/${locale}/dashboard`} className="flex items-center gap-2 font-semibold md:hidden">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#2563EB] text-[11px] text-white">X</span>
              {SITE_NAME}
            </a>
            <MobileNav label={dictionary.office.menu} items={items} />
            <p className="hidden text-sm text-slate-500 md:block">{section === "admin" ? dictionary.admin.kicker : name}</p>
          </div>
          <nav aria-label="Language" className="flex items-center rounded-full border border-[#E2E8F0] bg-white p-1 text-xs">
            {LOCALES.map((item) => (
              <a
                key={item}
                href={`/${item}${path}`}
                className={
                  item === locale
                    ? "rounded-full bg-[#2563EB] px-2.5 py-1 font-medium text-white"
                    : "rounded-full px-2.5 py-1 text-slate-600"
                }
              >
                {localeLabel[item]}
              </a>
            ))}
          </nav>
        </header>
        <div className="px-4 py-6 md:px-8 md:py-8">{children}</div>
      </div>
    </div>
  );
}
