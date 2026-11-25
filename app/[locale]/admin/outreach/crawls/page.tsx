import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { OutreachFrame, OutreachNotice, outreachStatusLabel } from "@/components/app/outreach-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { formatWhen, requireSuperAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";

export default function OutreachCrawlsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Crawls params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Crawls({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const copy = dictionary.outreach;
  const gate = await requireSuperAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const jobs = await getPrisma()!.outreachCrawlJob.findMany({ orderBy: { createdAt: "desc" }, take: 40 });
  return (
    <OutreachFrame locale={locale} path="/admin/outreach/crawls" user={gate.user} copy={copy}>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{copy.crawlsTitle}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{copy.crawlsIntro}</p>
      <OutreachNotice code={query.notice} copy={copy} />
      <form method="post" action="/api/admin/outreach" className="mt-6 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={`/${locale}/admin/outreach/crawls`} />
        <input type="hidden" name="action" value="crawl" />
        <Label htmlFor="seeds">{copy.seeds}</Label>
        <Textarea id="seeds" name="seeds" className="min-h-32 font-mono text-xs" placeholder="https://example.com" />
        <p className="text-xs text-slate-500">{copy.seedsHint}</p>
        <Label htmlFor="query">{copy.query}</Label>
        <Input id="query" name="query" placeholder={copy.queryHint} />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="flagPersonal" value="yes" />
          {copy.flagPersonal}
        </label>
        <Button type="submit" size="sm" className="w-fit">
          {copy.queue}
        </Button>
      </form>
      <div className="mt-6 grid gap-3">
        {jobs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">{dictionary.admin.empty}</p>
        ) : (
          jobs.map((job) => (
            <article key={job.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-slate-900">{outreachStatusLabel(job.status, copy)}</p>
                <p className="text-xs text-slate-500">{formatWhen(job.createdAt, locale)}</p>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {copy.pages}: {job.pagesFetched} · {copy.found}: {job.leadsFound}
                {job.query ? ` · ${job.query}` : ""}
              </p>
              {job.error ? <p className="mt-2 text-sm text-rose-700">{job.error}</p> : null}
              {job.log ? (
                <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-3 text-xs text-slate-600">
                  {job.log}
                </pre>
              ) : null}
            </article>
          ))
        )}
      </div>
    </OutreachFrame>
  );
}
