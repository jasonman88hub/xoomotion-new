import { StatusPill } from "@/components/app/status-pill";
import type { Dictionary } from "@/lib/i18n/types";
import type { Locale } from "@/lib/locales";
import { formatWhen, parseLanguages, parseOutput, type OutputFile } from "@/lib/office";

export function VideoCard({
  locale,
  dictionary,
  job,
}: {
  locale: Locale;
  dictionary: Dictionary;
  job: {
    id: string;
    title: string;
    status: string;
    progress: number;
    sourceType: string;
    languages: string;
    voice: string | null;
    style: string | null;
    updatedAt: Date;
    outputJson: string | null;
  };
}) {
  const output = parseOutput(job.outputJson, job.id);
  const poster =
    output.poster ?? (job.status === "choosing" ? `/api/jobs/${job.id}/preview?style=professional` : null);
  const styleName =
    job.style === "professional"
      ? dictionary.office.styleProfessional
      : job.style === "friendly"
        ? dictionary.office.styleFriendly
        : job.style === "storytelling"
          ? dictionary.office.styleStorytelling
          : null;
  const languages = parseLanguages(job.languages).join(", ");
  const voice = job.voice ? dictionary.office.voices[job.voice as keyof Dictionary["office"]["voices"]] ?? job.voice : null;
  return (
    <article className="grid gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-[148px_minmax(0,1fr)]">
      <a href={`/${locale}/dashboard/jobs/${job.id}`} className="block overflow-hidden rounded-xl bg-[#EFF6FF]">
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="h-28 w-full object-cover sm:h-full" />
        ) : (
          <div className="grid h-28 place-items-center text-xs font-semibold tracking-[0.16em] text-[#2563EB] uppercase sm:h-full">
            {job.sourceType === "upload" ? dictionary.office.sourceFile : dictionary.office.sourceUrl}
          </div>
        )}
      </a>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={job.status} label={dictionary.app.status[job.status] ?? job.status} />
          {styleName ? <span className="text-xs font-medium text-[#1D4ED8]">{styleName}</span> : null}
          {job.status === "rendering" || job.status === "queued" ? (
            <span className="text-xs text-[#1D4ED8]">{dictionary.office.progress.replace("{progress}", String(job.progress))}</span>
          ) : null}
        </div>
        <a href={`/${locale}/dashboard/jobs/${job.id}`} className="mt-2 block truncate font-display text-xl font-semibold text-slate-900">
          {job.title}
        </a>
        <p className="mt-1 text-sm text-slate-500">
          {languages}
          {voice ? ` · ${voice}` : ""} · {formatWhen(job.updatedAt, locale)}
        </p>
        {job.status === "rendering" || job.status === "queued" ? (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EFF6FF]">
            <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${Math.max(job.progress, 6)}%` }} />
          </div>
        ) : null}
        <DownloadLinks dictionary={dictionary} files={output.files} />
      </div>
    </article>
  );
}

export function DownloadLinks({
  dictionary,
  files,
}: {
  dictionary: Dictionary;
  files: OutputFile[];
}) {
  if (files.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {files.map((file) => (
        <a
          key={file.name}
          href={file.href}
          className="rounded-full border border-[#BFDBFE] px-3 py-1.5 text-xs font-medium text-[#1D4ED8]"
        >
          {file.format === "16:9" ? dictionary.job.landscape : dictionary.job.portrait}
        </a>
      ))}
    </div>
  );
}
