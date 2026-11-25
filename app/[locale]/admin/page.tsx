import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { CountChart, RevenueChart } from "@/components/app/revenue-chart";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { dailyCounts, peopleFunnel } from "@/lib/insights";
import { isLocale, type Locale } from "@/lib/locales";
import { loadAdminMetrics, requireAdmin } from "@/lib/office";
import { formatMoney } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";
import { loadCustomerRows } from "@/lib/customers";
import { studioKpis } from "@/lib/usage";

export default function AdminHome({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ grain?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Home params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ grain?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const query = await searchParams;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const weekly = query.grain === "week";
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const metrics = await loadAdminMetrics();
  if (!metrics) return <NotConfigured locale={locale} />;
  const prisma = getPrisma()!;
  const rows = await loadCustomerRows({}, dictionary.admin.locationUnknown);
  const kpis = studioKpis(rows);
  const [signups, jobs, visits, downloads, paidOrders] = await Promise.all([
    prisma.user.findMany({ where: { role: "customer" }, select: { id: true, createdAt: true } }),
    prisma.job.findMany({ select: { userId: true, status: true, updatedAt: true } }),
    prisma.event.findMany({ where: { type: { in: ["visit", "login", "signup"] } }, select: { userId: true } }),
    prisma.event.findMany({ where: { type: "download" }, select: { userId: true } }),
    prisma.order.findMany({ where: { status: { in: ["paid", "partially_refunded"] } }, select: { userId: true } }),
  ]);
  const customerIds = new Set(signups.map((user) => user.id));
  const funnel = peopleFunnel({
    visited: visits.flatMap((event) => (event.userId && customerIds.has(event.userId) ? [event.userId] : [])),
    signups: signups.map((user) => user.id),
    drafts: jobs.filter((job) => customerIds.has(job.userId)).map((job) => job.userId),
    purchases: paidOrders.flatMap((order) => (order.userId && customerIds.has(order.userId) ? [order.userId] : [])),
    renders: jobs.filter((job) => job.status === "done" && customerIds.has(job.userId)).map((job) => job.userId),
    downloads: downloads.flatMap((event) => (event.userId && customerIds.has(event.userId) ? [event.userId] : [])),
  });
  const funnelLabel = {
    visited: dictionary.admin.funnelVisited,
    signups: dictionary.admin.funnelSignup,
    drafts: dictionary.admin.funnelDraft,
    purchases: dictionary.admin.funnelPurchase,
    renders: dictionary.admin.funnelRender,
    downloads: dictionary.admin.funnelDownload,
  };
  const cards = [
    [dictionary.admin.kpiCustomers, String(kpis.customers)],
    [dictionary.admin.kpiPaying, String(kpis.paying)],
    [dictionary.admin.kpiBought, String(kpis.bought)],
    [dictionary.admin.kpiUsed, String(kpis.used)],
    [dictionary.admin.kpiOutstanding, String(kpis.outstanding)],
    [dictionary.admin.kpiRevenueTest, formatMoney(kpis.revenue)],
  ] as const;
  return (
    <>
      <p className="text-xs font-semibold tracking-[0.18em] text-[#2563EB] uppercase">{dictionary.admin.kicker}</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-slate-900">{dictionary.admin.title}</h1>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
        {cards.map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 font-display text-3xl font-semibold text-slate-900">{value}</p>
          </article>
        ))}
      </div>
      <section className="mt-4">
        <h2 className="font-display text-xl font-semibold text-slate-900">{dictionary.admin.funnel}</h2>
        <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          {funnel.map((step) => (
            <article key={step.id} className="rounded-xl border border-[#E2E8F0] bg-white p-3">
              <p className="text-xs text-slate-500">{funnelLabel[step.id]}</p>
              <p className="mt-1 font-display text-2xl font-semibold text-slate-900">{step.count}</p>
              <p className="text-xs text-slate-500">{step.fromPrevious}%</p>
            </article>
          ))}
        </div>
      </section>
      <p className="mt-4 flex gap-3 text-sm">
        <a className={weekly ? "text-slate-500" : "font-semibold text-[#1D4ED8]"} href={`/${locale}/admin`}>
          {dictionary.admin.grainDay}
        </a>
        <a className={weekly ? "font-semibold text-[#1D4ED8]" : "text-slate-500"} href={`/${locale}/admin?grain=week`}>
          {dictionary.admin.grainWeek}
        </a>
      </p>
      <div className="mt-2 grid gap-2 xl:grid-cols-3">
        <RevenueChart
          series={weekly ? bucketMoney(metrics.series) : metrics.series}
          title={dictionary.admin.chart}
          hint={dictionary.admin.chartHint}
        />
        <CountChart
          series={weekly ? bucketCount(dailyCounts(signups.map((user) => user.createdAt), 30)) : dailyCounts(signups.map((user) => user.createdAt), 30)}
          title={dictionary.admin.newUsers}
          hint={dictionary.admin.chartDays}
        />
        <CountChart
          series={
            weekly
              ? bucketCount(dailyCounts(jobs.filter((job) => job.status === "done").map((job) => job.updatedAt), 30))
              : dailyCounts(jobs.filter((job) => job.status === "done").map((job) => job.updatedAt), 30)
          }
          title={dictionary.admin.rendered}
          hint={dictionary.admin.chartDays}
        />
      </div>
      <p className="mt-3 text-sm">
        <a className="font-medium text-[#2563EB]" href={`/${locale}/admin/insights`}>
          {dictionary.admin.insights}
        </a>
      </p>
    </>
  );
}

function bucketMoney(series: { label: string; amount: number }[]) {
  return bucket(series, (slice) => ({ label: slice[0]?.label ?? "", amount: slice.reduce((sum, day) => sum + day.amount, 0) }));
}

function bucketCount(series: { label: string; count: number }[]) {
  return bucket(series, (slice) => ({ label: slice[0]?.label ?? "", count: slice.reduce((sum, day) => sum + day.count, 0) }));
}

function bucket<T, R>(series: T[], fold: (slice: T[]) => R) {
  const out: R[] = [];
  for (let index = 0; index < series.length; index += 7) out.push(fold(series.slice(index, index + 7)));
  return out;
}
