import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { StatusPill } from "@/components/app/status-pill";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { isMusicId, type MusicId } from "@/lib/music";
import { displayName, formatJobLanguages, formatWhen, requireAdmin } from "@/lib/office";
import { isSuperAdmin } from "@/lib/roles";
import { getPrisma } from "@/lib/prisma";

export default function AdminJobsPage({ params }: { params: Promise<{ locale: string }> }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Jobs params={params} />
    </Suspense>
  );
}

async function Jobs({ params }: { params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const jobs = await getPrisma()!.job.findMany({
    include: { user: true },
    orderBy: { updatedAt: "desc" },
    take: 40,
  });
  return (
    <AppShell locale={locale} path="/admin/jobs" section="admin" name={displayName(gate.user)} email={gate.user.email} isAdmin superadmin={isSuperAdmin(gate.user)}>
      <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.admin.jobsTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{dictionary.admin.jobsIntro}</p>
      <div className="mt-6 grid gap-3">
        {jobs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-500">{dictionary.admin.empty}</p>
        ) : (
          jobs.map((job) => (
            <article key={job.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill status={job.status} label={dictionary.app.status[job.status] ?? job.status} />
                    <span className="text-xs text-slate-500">{job.progress}%</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-semibold text-slate-900">{job.title}</h2>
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
    </AppShell>
  );
}

function musicName(id: string | null, office: ReturnType<typeof getDictionary>["office"]) {
  const names: Record<MusicId, string> = {
    tech: office.musicTech,
    warm: office.musicWarm,
    corporate: office.musicCorporate,
    none: office.musicNone,
  };
  return id && isMusicId(id) ? names[id] : office.musicUnset;
}
