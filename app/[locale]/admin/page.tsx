import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { RevenueChart } from "@/components/app/revenue-chart";
import { AppShell } from "@/components/app/shell";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { displayName, loadAdminMetrics, requireAdmin } from "@/lib/office";
import { isSuperAdmin } from "@/lib/roles";
import { formatMoney } from "@/lib/pricing";

export default function AdminHome({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Home params={params} />
    </Suspense>
  );
}

async function Home({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const metrics = await loadAdminMetrics();
  if (!metrics) return <NotConfigured locale={locale} />;
  const cards = [
    [dictionary.admin.revenueToday, formatMoney(metrics.revenueToday)],
    [dictionary.admin.revenue7, formatMoney(metrics.revenue7)],
    [dictionary.admin.revenue30, formatMoney(metrics.revenue30)],
    [dictionary.admin.orders30, String(metrics.orders30)],
    [dictionary.admin.newUsers, String(metrics.newUsers)],
    [dictionary.admin.rendered, String(metrics.rendered)],
    [dictionary.admin.failureRate, `${Math.round(metrics.failureRate * 100)}%`],
  ] as const;
  return (
    <AppShell
      locale={locale}
      path="/admin"
      section="admin"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin
      superadmin={isSuperAdmin(gate.user)}
    >
      <p className="text-xs font-semibold tracking-[0.18em] text-[#2563EB] uppercase">{dictionary.admin.kicker}</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-slate-900">{dictionary.admin.title}</h1>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 font-display text-3xl font-semibold text-slate-900">{value}</p>
          </article>
        ))}
      </div>
      <div className="mt-6">
        <RevenueChart series={metrics.series} title={dictionary.admin.chart} hint={dictionary.admin.chartHint} />
      </div>
    </AppShell>
  );
}
