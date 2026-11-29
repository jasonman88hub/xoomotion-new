import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { StatusPill } from "@/components/app/status-pill";
import { CoverForm } from "@/components/studio/cover-form";
import { Button } from "@/components/ui/button";
import { isCoverFormat, isPlayableFormat } from "@/lib/cover";
import { downloadLabel, publishCopy } from "@/lib/publish-flow";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { describeJob, sourceDomain } from "@/lib/insights";
import { sourceKind } from "@/lib/sources/kind";
import { isLocale, type Locale } from "@/lib/locales";
import { musicDisplayTitle } from "@/lib/music";
import { formatJobLanguages, formatWhen, parseOutput, requireAdmin } from "@/lib/office";
import { formatMoney } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";

export default function AdminJobPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <JobDetail params={params} />
    </Suspense>
  );
}

async function JobDetail({ params }: { params: Promise<{ locale: string; id: string }> }) {
  await connection();
  const { locale: raw, id } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const copy = dictionary.admin;
  const gate = await requireAdmin(locale);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const prisma = getPrisma()!;
  const job = await prisma.job.findUnique({ where: { id }, include: { user: true } });
  if (!job) notFound();
  const [ledger, edits, siblings, renderEvent] = await Promise.all([
    prisma.creditLedger.findMany({ where: { jobId: job.id }, select: { delta: true, reason: true } }),
    prisma.event.count({ where: { jobId: job.id, type: "script_edit" } }),
    job.sourceUrl
      ? prisma.job.count({ where: { userId: job.userId, sourceUrl: job.sourceUrl } })
      : Promise.resolve(1),
    prisma.event.findFirst({ where: { jobId: job.id, type: "render" }, orderBy: { createdAt: "asc" } }),
  ]);
  const insight = describeJob({
    sourceUrl: job.sourceUrl,
    languages: job.languages,
    style: job.style,
    voice: job.voice,
    ttsProvider: job.ttsProvider,
    musicId: job.musicId,
    status: job.status,
    error: job.error,
    log: job.log,
    scriptJson: job.scriptJson,
    outputJson: job.outputJson,
    ledger,
    edits,
    siblingDrafts: siblings,
  });
  const output = parseOutput(job.outputJson, job.id);
  const flow = publishCopy(locale);
  const started = renderEvent?.createdAt ?? job.createdAt;
  const ended = job.status === "done" || job.status === "failed" ? job.updatedAt : null;
  const duration = ended ? Math.max(0, ended.getTime() - started.getTime()) : null;
  const back = `/${locale}/admin/jobs/${job.id}`;
  return (
    <>
      <a href={`/${locale}/admin/jobs`} className="text-sm font-medium text-[#2563EB]">
        {copy.jobsTitle}
      </a>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <h1 className="font-display text-4xl font-semibold text-slate-900">{job.title}</h1>
        <StatusPill status={job.status} label={dictionary.app.status[job.status] ?? job.status} />
      </div>
      <p className="mt-1 text-sm text-slate-500">
        {job.user.email} · {formatWhen(job.createdAt, locale)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {job.status === "failed" || job.status === "canceled" ? (
          <Action locale={locale} jobId={job.id} action="retry" next={back} label={copy.retry} />
        ) : null}
        {job.status === "queued" || job.status === "rendering" ? (
          <Action locale={locale} jobId={job.id} action="cancel" next={back} label={copy.cancel} />
        ) : null}
        {job.creditCharged ? <Action locale={locale} jobId={job.id} action="refund" next={back} label={copy.markRefunded} /> : null}
      </div>
      <section className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        <Fact label={dictionary.studio.filterAll} value={sourceKind(job)} />
        <Fact label={copy.topDomains} value={insight.domain || job.sourceUrl || "—"} />
        <Fact label={dictionary.office.language} value={formatJobLanguages(job.languages, dictionary.start.videoLanguageNames) || "—"} />
        <Fact label={copy.styles} value={insight.style} />
        <Fact label={copy.drafts} value={`${insight.drafts}${insight.aspects.length ? ` · ${insight.aspects.join(", ")}` : ""}`} />
        <Fact label={copy.scriptEdits} value={String(insight.edits)} />
        <Fact label={dictionary.office.voice ?? copy.jobInsight} value={[insight.provider, insight.voice].filter(Boolean).join(" · ") || "—"} />
        <Fact label={dictionary.office.musicTitle ?? copy.jobInsight} value={musicName(job.musicId, dictionary.office)} />
        <Fact label={copy.retries} value={String(insight.retries)} />
        <Fact label={copy.charged} value={String(insight.charged)} />
        <Fact label={copy.refundedCredits} value={String(insight.refunded)} />
        <Fact
          label={copy.costEstimate}
          value={`${formatMoney(insight.heygenCents)} / ${formatMoney(insight.openaiCents)}`}
        />
        <Fact label={copy.funnelRender} value={`${formatWhen(started, locale)}${ended ? ` → ${formatWhen(ended, locale)}` : ""}`} />
        <Fact label={copy.avgRender} value={duration === null ? "—" : `${Math.round(duration / 1000)}s`} />
        <Fact label={copy.status} value={insight.error || insight.status} />
      </section>
      {job.sourceUrl ? (
        <p className="mt-3 truncate text-sm text-slate-600">
          {sourceDomain(job.sourceUrl)} · {job.sourceUrl}
        </p>
      ) : null}
      {insight.script ? (
        <section className="mt-4 rounded-xl border border-[#E2E8F0] bg-white p-3">
          <h2 className="font-display text-lg font-semibold">{copy.finalScript}</h2>
          <pre className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{insight.script}</pre>
        </section>
      ) : null}
      {output.poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={output.poster} alt="" className="mt-4 aspect-video w-full max-w-xl rounded-lg object-cover" />
      ) : null}
      <section className="mt-4 grid gap-3 sm:grid-cols-2">
        {output.files.filter((file) => isPlayableFormat(file.format)).map((file) => (
          <article key={file.name} className="rounded-xl border border-[#E2E8F0] bg-white p-3">
            <video src={file.href} controls poster={output.poster ?? undefined} className="max-w-md rounded-lg" />
            <a className="mt-2 inline-block text-sm font-medium text-[#2563EB]" href={`${file.href}${file.href.includes("?") ? "&" : "?"}download=1`}>
              {copy.redownload} · {downloadLabel(file.format, flow)}
            </a>
          </article>
        ))}
        {output.files.filter((file) => isCoverFormat(file.format) || file.format === "srt").map((file) => (
          <article key={file.name} className="rounded-xl border border-[#E2E8F0] bg-white p-3">
            {isCoverFormat(file.format) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file.href} alt="" className="max-w-md rounded-lg" />
            ) : null}
            <a className="mt-2 inline-block text-sm font-medium text-[#2563EB]" href={`${file.href}${file.href.includes("?") ? "&" : "?"}download=1`}>
              {copy.redownload} · {downloadLabel(file.format, flow)}
            </a>
          </article>
        ))}
      </section>
      {job.status === "queued" || job.status === "rendering" ? null : (
        <CoverForm locale={locale} jobId={job.id} next={back} copy={flow} />
      )}
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-xl border border-[#E2E8F0] bg-white p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-slate-900">{value}</p>
    </article>
  );
}

function Action({
  locale,
  jobId,
  action,
  next,
  label,
}: {
  locale: string;
  jobId: string;
  action: string;
  next: string;
  label: string;
}) {
  return (
    <form action="/api/admin/jobs" method="post">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="next" value={next} />
      <Button type="submit" size="sm" variant="outline">
        {label}
      </Button>
    </form>
  );
}

function musicName(id: string | null, office: ReturnType<typeof getDictionary>["office"]) {
  return musicDisplayTitle(id, { none: office.musicNone, random: office.musicRandom, unset: office.musicUnset });
}
