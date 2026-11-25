import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { avgDurationMs, failureBreakdown, inDateRange, peopleFunnel, sourceDomain, tally } from "@/lib/insights";
import { sourceKind } from "@/lib/sources/kind";
import { isLocale, type Locale } from "@/lib/locales";
import { requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";

export default function InsightsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <Insights params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Insights({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const copy = dictionary.admin;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const from = parseDay(query.from, false);
  const to = parseDay(query.to, true);
  const prisma = getPrisma()!;
  const [users, jobs, orders, events] = await Promise.all([
    prisma.user.findMany({
      where: { role: "customer", ...(query.tier ? { tier: query.tier } : {}) },
      select: { id: true, createdAt: true, country: true, tier: true },
    }),
    prisma.job.findMany({
      select: { userId: true, status: true, error: true, sourceUrl: true, sourceFile: true, sourceType: true, languages: true, style: true, createdAt: true, updatedAt: true },
    }),
    prisma.order.findMany({
      where: { status: { in: ["paid", "partially_refunded"] } },
      select: { userId: true, createdAt: true },
    }),
    prisma.event.findMany({ select: { userId: true, type: true, createdAt: true } }),
  ]);
  const allowed = new Set(
    users
      .filter((user) => inDateRange(user.createdAt, from, to))
      .filter((user) => !query.country || user.country === query.country)
      .map((user) => user.id),
  );
  const scopedJobs = jobs.filter((job) => allowed.has(job.userId) && inDateRange(job.createdAt, from, to));
  const funnel = peopleFunnel({
    visited: events.flatMap((event) =>
      ["visit", "login", "signup"].includes(event.type) && event.userId && allowed.has(event.userId) ? [event.userId] : [],
    ),
    signups: [...allowed],
    drafts: scopedJobs.map((job) => job.userId),
    purchases: orders.flatMap((order) => (order.userId && allowed.has(order.userId) ? [order.userId] : [])),
    renders: scopedJobs.filter((job) => job.status === "done").map((job) => job.userId),
    downloads: events.flatMap((event) => (event.type === "download" && event.userId && allowed.has(event.userId) ? [event.userId] : [])),
  });
  const domains = tally(scopedJobs.map((job) => sourceDomain(job.sourceUrl)).filter(Boolean));
  const languages = tally(scopedJobs.flatMap((job) => parseLanguages(job.languages)));
  const styles = tally(scopedJobs.map((job) => job.style || "professional"));
  const sources = tally(scopedJobs.map((job) => sourceKind(job)));
  const failures = failureBreakdown(scopedJobs);
  const average = avgDurationMs(scopedJobs);
  const labels = {
    visited: copy.funnelVisited,
    signups: copy.funnelSignup,
    drafts: copy.funnelDraft,
    purchases: copy.funnelPurchase,
    renders: copy.funnelRender,
    downloads: copy.funnelDownload,
  };
  const countries = [...new Set(users.map((user) => user.country).filter((value): value is string => Boolean(value)))].sort();
  return (
    <>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.funnel}</h1>
      <form method="get" className="mt-3 flex flex-wrap items-center gap-2">
        <Input name="from" type="date" defaultValue={query.from ?? ""} aria-label={copy.from} className="h-9 max-w-[10rem]" />
        <Input name="to" type="date" defaultValue={query.to ?? ""} aria-label={copy.to} className="h-9 max-w-[10rem]" />
        <select name="country" defaultValue={query.country ?? ""} aria-label={copy.filterCountry} className="h-9 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{copy.allCountries}</option>
          {countries.map((country) => (
            <option key={country} value={country}>
              {country}
            </option>
          ))}
        </select>
        <select name="tier" defaultValue={query.tier ?? ""} aria-label={copy.colTier} className="h-9 rounded-full border border-[#E2E8F0] bg-white px-3 text-sm">
          <option value="">{copy.colTier}</option>
          {["free", "pack1", "pack3", "pack6", "pro"].map((tier) => (
            <option key={tier} value={tier}>
              {tier}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm">
          {copy.filter}
        </Button>
      </form>
      <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {funnel.map((step, index) => (
          <article key={step.id} className="rounded-xl border border-[#E2E8F0] bg-white p-3">
            <p className="text-xs text-slate-500">{labels[step.id]}</p>
            <p className="mt-1 font-display text-2xl font-semibold">{step.count}</p>
            <p className="text-xs text-slate-500">{index === 0 ? "100%" : `${step.fromPrevious}%`}</p>
          </article>
        ))}
      </div>
      <div className="mt-4 grid gap-2 lg:grid-cols-2">
        <Rank title={copy.topDomains} rows={domains.slice(0, 8)} />
        <Rank title={dictionary.office.language} rows={languages.slice(0, 8)} />
        <Rank title={copy.styles} rows={styles.slice(0, 8)} />
        <Rank title={dictionary.studio.sourceWebsite} rows={sources.slice(0, 8)} />
        <Rank title={copy.failureReasons} rows={failures.reasons.slice(0, 8)} />
      </div>
      <p className="mt-3 text-sm text-slate-600">
        {copy.avgRender}: {Math.round(average / 1000)}s · {Math.round(failures.rate * 100)}%
      </p>
      <p className="mt-2 text-sm">
        <Link className="font-medium text-[#2563EB]" href={`/${locale}/admin`}>
          {copy.overview}
        </Link>
      </p>
    </>
  );
}

function Rank({ title, rows }: { title: string; rows: { key: string; count: number }[] }) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-3">
      <h2 className="font-display text-lg font-semibold text-slate-900">{title}</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {rows.length === 0 ? <li className="text-slate-500">—</li> : null}
        {rows.map((row) => (
          <li key={row.key} className="flex justify-between gap-3">
            <span className="truncate">{row.key}</span>
            <span className="text-slate-500">{row.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function parseLanguages(raw: string) {
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseDay(value: string | undefined, end: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return end ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999)) : new Date(Date.UTC(year, month - 1, day));
}
