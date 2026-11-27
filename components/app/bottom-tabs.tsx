import Link from "next/link";
import type { Locale } from "@/lib/locales";
import { mobileCopy } from "@/lib/mobile-copy";

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const icons = {
  home: "M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z",
  create: "M12 8v8M8 12h8M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  videos: "M4 7h16v10H4V7Zm6 2.5v5l4-2.5-4-2.5Z",
  account: "M12 12a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 12 12Zm-6 7.2c.8-2.6 3-4 6-4s5.2 1.4 6 4",
};

export function BottomTabs({
  locale,
  path,
}: {
  locale: Locale;
  path: string;
}) {
  const labels = mobileCopy(locale);
  const items = [
    { href: `/${locale}/dashboard`, label: labels.home, icon: icons.home, on: path === "/dashboard" },
    { href: `/${locale}/dashboard/new`, label: labels.create, icon: icons.create, on: path === "/dashboard/new" },
    {
      href: `/${locale}/dashboard/videos`,
      label: labels.videos,
      icon: icons.videos,
      on: path.startsWith("/dashboard/videos") || path.startsWith("/dashboard/jobs"),
    },
    { href: `/${locale}/dashboard/settings`, label: labels.account, icon: icons.account, on: path.startsWith("/dashboard/settings") },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#EEE] bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label={labels.account}>
      <ul className="grid grid-cols-4">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className={
                item.on
                  ? "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium tracking-tight text-[#2563EB]"
                  : "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium tracking-tight text-[#8A8A8A]"
              }
            >
              <Icon d={item.icon} />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
