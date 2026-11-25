import { AppShell } from "@/components/app/shell";
import type { Dictionary } from "@/lib/i18n/types";
import type { Locale } from "@/lib/locales";
import { displayName } from "@/lib/office";
import { isSuperAdmin } from "@/lib/roles";

export function OutreachFrame({
  locale,
  path,
  user,
  copy,
  children,
}: {
  locale: Locale;
  path: string;
  user: { name: string | null; email: string; role: string };
  copy: Dictionary["outreach"];
  children: React.ReactNode;
}) {
  const items = [
    { href: `/${locale}/admin/outreach`, label: copy.tabStats, active: path === "/admin/outreach" },
    { href: `/${locale}/admin/outreach/leads`, label: copy.tabLeads, active: path.startsWith("/admin/outreach/leads") },
    { href: `/${locale}/admin/outreach/crawls`, label: copy.tabCrawls, active: path.startsWith("/admin/outreach/crawls") },
    {
      href: `/${locale}/admin/outreach/campaigns`,
      label: copy.tabCampaigns,
      active: path.startsWith("/admin/outreach/campaigns"),
    },
  ];
  return (
    <AppShell
      locale={locale}
      path={path}
      section="admin"
      name={displayName(user)}
      email={user.email}
      isAdmin
      superadmin={isSuperAdmin(user)}
    >
      <nav className="flex flex-wrap gap-2" aria-label={copy.statsTitle}>
        {items.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={
              item.active
                ? "rounded-full bg-[#2563EB] px-3 py-1.5 text-sm font-medium text-white"
                : "rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm text-slate-700"
            }
          >
            {item.label}
          </a>
        ))}
      </nav>
      <div className="mt-6">{children}</div>
    </AppShell>
  );
}

export function OutreachNotice({ code, imported, copy }: { code?: string; imported?: string; copy: Dictionary["outreach"] }) {
  const text = noticeText(code, imported, copy);
  if (!text) return null;
  const bad = code && !["saved", "queued", "started", "paused"].includes(code);
  return <p className={bad ? "mt-4 text-sm text-rose-700" : "mt-4 text-sm text-emerald-700"}>{text}</p>;
}

function noticeText(code: string | undefined, imported: string | undefined, copy: Dictionary["outreach"]) {
  if (imported != null && imported !== "") return copy.imported.replace("{count}", imported);
  switch (code) {
    case "saved":
      return copy.saved;
    case "queued":
      return copy.queued;
    case "started":
      return copy.started;
    case "paused":
      return copy.pausedNote;
    case "location":
      return copy.needLocation;
    case "demo":
      return copy.needDemo;
    case "resend":
      return copy.needResend;
    case "plain":
      return copy.needPlain;
    case "confirm":
      return copy.needConfirm;
    case "empty":
      return copy.empty;
    case "importEmpty":
      return copy.importEmpty;
    case "config":
      return copy.config;
    case "missing":
      return copy.missing;
    default:
      return "";
  }
}

export function outreachStatusLabel(status: string, copy: Dictionary["outreach"]) {
  switch (status) {
    case "new":
      return copy.statusNew;
    case "personal":
      return copy.statusPersonal;
    case "no_mx":
      return copy.statusNoMx;
    case "sent":
      return copy.statusSent;
    case "suppressed":
      return copy.statusSuppressed;
    case "draft":
      return copy.statusDraft;
    case "sending":
      return copy.statusSending;
    case "paused":
      return copy.statusPaused;
    case "done":
      return copy.statusDone;
    case "failed":
      return copy.statusFailed;
    case "queued":
      return copy.statusQueued;
    case "running":
      return copy.statusRunning;
    default:
      return status;
  }
}
