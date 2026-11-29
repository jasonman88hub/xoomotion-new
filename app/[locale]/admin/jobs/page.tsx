import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { StatusPill } from "@/components/app/status-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { musicDisplayTitle } from "@/lib/music";
import { displayName, formatJobLanguages, formatWhen, parseOutput, requireAdmin } from "@/lib/office";
import { getPrisma } from "@/lib/prisma";

export default function AdminJobsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Jobs params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Jobs({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const query = await searchParams;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const from = parseDay(query.from, false);
  const to = parseDay(query.to, true);
  const jobs = await getPrisma()!.job.findMany({
    where: from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : undefined,
    include: { user: true },
    orderBy: { updatedAt: "desc" },
    take: 40,
  });
  const exportQuery = new URLSearchParams();
  if (query.from) exportQuery.set("from", query.from);
  if (query.to) exportQuery.set("to", query.to);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.admin.jobsTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">{dictionary.admin.jobsIntro}</p>
        </div>
        <a className="text-sm font-medium text-[#2563EB]" href={`/api/admin/jobs/export${exportQuery.size ? `?${exportQuery}` : ""}`}>
          {dictionary.admin.exportCsv}
        </a>
      </div>
      <form method="get" className="mt-3 flex flex-wrap items-center gap-2">
        <Input name="from" type="date" defaultValue={query.from ?? ""} aria-label={dictionary.admin.from} className="h-9 max-w-[10rem]" />
        <Input name="to" type="date" defaultValue={query.to ?? ""} aria-label={dictionary.admin.to} className="h-9 max-w-[10rem]" />
        <Button type="submit" size="sm">
          {dictionary.admin.filter}
        </Button>
      </form>
      <div className="mt-4 grid gap-2 xl:grid-cols-2">
        {jobs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">{dictionary.admin.empty}</p>
        ) : (
          jobs.map((job) => (
            <article key={job.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <AdminThumb jobId={job.id} outputJson={job.outputJson} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={job.status} label={dictionary.app.status[job.status] ?? job.status} />
                    <span className="text-xs text-slate-500">{job.progress}%</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-semibold text-slate-900">
                    <a className="hover:text-[#1D4ED8]" href={`/${locale}/admin/jobs/${job.id}`}>
                      {job.title}
                    </a>
                  </h2>
                  <p className="text-sm text-slate-500">
                    {displayName(job.user)} · {job.user.email} · {formatWhen(job.updatedAt, locale)}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {dictionary.office.language}: {formatJobLanguages(job.languages, dictionary.start.videoLanguageNames)}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {dictionary.office.musicOnVideo.replace("{music}", musicName(job.musicId, dictionary.office))}
                  </p>
                  {job.error ? <p className="mt-2 text-sm text-rose-700">{job.error}</p> : null}
                </div>
                <div className="flex gap-2">
                  {job.status === "failed" || job.status === "canceled" ? (
                    <form action="/api/admin/jobs" method="post">
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="jobId" value={job.id} />
                      <input type="hidden" name="action" value="retry" />
                      <Button type="submit" size="sm">
                        {dictionary.admin.retry}
                      </Button>
                    </form>
                  ) : null}
                  {job.creditCharged ? (
                    <form action="/api/admin/jobs" method="post">
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="jobId" value={job.id} />
                      <input type="hidden" name="action" value="refund" />
                      <input type="hidden" name="next" value={`/${locale}/admin/jobs${exportQuery.size ? `?${exportQuery}` : ""}`} />
                      <Button type="submit" size="sm" variant="outline">
                        {dictionary.admin.markRefunded}
                      </Button>
                    </form>
                  ) : null}
                  {job.status === "queued" || job.status === "rendering" ? (
                    <form action="/api/admin/jobs" method="post">
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="jobId" value={job.id} />
                      <input type="hidden" name="action" value="cancel" />
                      <Button type="submit" size="sm" variant="outline">
                        {dictionary.admin.cancel}
                      </Button>
                    </form>
                  ) : null}
                </div>
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium text-[#2563EB]">{dictionary.admin.logs}</summary>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-3 text-xs text-slate-600">
                  {job.log?.trim() || dictionary.admin.noLogs}
                </pre>
              </details>
            </article>
          ))
        )}
      </div>
    </>
  );
}

function AdminThumb({ jobId, outputJson }: { jobId: string; outputJson: string | null }) {
  const poster = parseOutput(outputJson, jobId).poster;
  if (!poster) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={poster} alt="" className="h-20 w-36 rounded-lg object-cover" />
  );
}

function parseDay(value: string | undefined, end: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return end ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999)) : new Date(Date.UTC(year, month - 1, day));
}

function musicName(id: string | null, office: ReturnType<typeof getDictionary>["office"]) {
  return musicDisplayTitle(id, { none: office.musicNone, random: office.musicRandom, unset: office.musicUnset });
}
