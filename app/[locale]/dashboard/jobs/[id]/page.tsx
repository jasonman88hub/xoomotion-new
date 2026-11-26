import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { ScriptEditor } from "@/components/app/script-editor";
import { StylePicker } from "@/components/app/style-picker";
import { AppShell } from "@/components/app/shell";
import { StatusPill } from "@/components/app/status-pill";
import { DownloadLinks } from "@/components/app/video-card";
import { VerifyBanner } from "@/components/auth/verify-banner";
import { Stepper } from "@/components/studio/stepper";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { readStoredScript } from "@/lib/jobs";
import { isLocale, type Locale } from "@/lib/locales";
import { DEFAULT_MUSIC, isMusicId, type MusicId } from "@/lib/music";
import { getCreditAccess } from "@/lib/tiers";
import { displayName, formatJobLanguages, parseOutput, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { getPrisma } from "@/lib/prisma";

export default function JobPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <Job params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Job({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const { locale: raw, id } = await params;
  const query = await searchParams;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const dictionary = getDictionary(locale);
  const gate = await requireCustomer(locale, `/${locale}/dashboard/jobs/${id}`);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const job = await getPrisma()!.job.findFirst({ where: { id, userId: gate.user.id } });
  if (!job) notFound();
  const access = await getCreditAccess(gate.user.id, gate.user.credits);
  if (job.status === "choosing") {
    const office = dictionary.office;
    return (
      <AppShell
        locale={locale}
        path={`/dashboard/jobs/${id}`}
        section="customer"
        name={displayName(gate.user)}
        email={gate.user.email}
        isAdmin={isAdmin(gate.user)}
      >
        {!gate.user.emailVerified || query.error === "verify" ? (
          <div className="mb-4">
            <VerifyBanner locale={locale} copy={dictionary.auth} sent={false} />
          </div>
        ) : null}
        <Stepper labels={dictionary.studio.steps} status={job.status} />
        <a href={`/${locale}/dashboard/videos`} className="text-sm font-medium text-[#2563EB]">
          {dictionary.job.back}
        </a>
        <p className="mt-3 text-sm text-slate-600">
          {dictionary.office.language}: {formatJobLanguages(job.languages, dictionary.start.videoLanguageNames)}
        </p>
        <p className="mt-1 text-sm text-slate-600">{musicLine(job.musicId, dictionary.office)}</p>
        <div className="mt-4">
          <StylePicker
            locale={locale}
            jobId={job.id}
            credits={access.total}
            balances={access.balances}
            music={job.musicId ?? DEFAULT_MUSIC}
            stylesLocked={!access.styles}
            labels={{
              title: office.styleTitle,
              intro: office.styleIntro,
              names: {
                professional: office.styleProfessional,
                friendly: office.styleFriendly,
                storytelling: office.styleStorytelling,
              },
              bodies: {
                professional: office.styleProfessionalBody,
                friendly: office.styleFriendlyBody,
                storytelling: office.styleStorytellingBody,
              },
              cost: office.styleCost,
              costOne: office.styleCostOne,
              none: office.styleNone,
              confirm: office.styleConfirm,
              short: office.styleShort,
              buy: office.styleBuy,
              upgrade: office.upgrade,
            }}
          />
        </div>
      </AppShell>
    );
  }
  const script = readStoredScript(job.scriptJson);
  const output = parseOutput(job.outputJson, job.id);
  const readingPage = job.status === "browsing" || job.status === "reading";
  const rendering = job.status === "queued" || job.status === "rendering";
  const refreshing = readingPage || rendering;
  const canRender = gate.user.credits > 0 || job.status === "queued" || job.status === "rendering";
  return (
    <AppShell
      locale={locale}
      path={`/dashboard/jobs/${id}`}
      section="customer"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin={isAdmin(gate.user)}
    >
      <Stepper labels={dictionary.studio.steps} status={job.status} />
      {refreshing ? <meta httpEquiv="refresh" content="4" /> : null}
      {!gate.user.emailVerified || query.error === "verify" ? (
        <div className="mb-4">
          <VerifyBanner locale={locale} copy={dictionary.auth} sent={false} />
        </div>
      ) : null}
      <a href={`/${locale}/dashboard/videos`} className="text-sm font-medium text-[#2563EB]">
        {dictionary.job.back}
      </a>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-4xl font-semibold text-slate-900">{job.title}</h1>
        <StatusPill status={job.status} label={dictionary.app.status[job.status] ?? dictionary.app.status.draft ?? job.status} />
      </div>
      <p className="mt-2 text-sm text-slate-600">
        {dictionary.office.language}: {formatJobLanguages(job.languages, dictionary.start.videoLanguageNames)}
      </p>
      <p className="mt-1 text-sm text-slate-600">{musicLine(job.musicId, dictionary.office)}</p>
      {rendering ? (
        <div className="mt-4">
          <p className="text-sm text-slate-600">{dictionary.job.rendering}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${Math.max(job.progress, 8)}%` }} />
          </div>
          <p className="mt-2 text-xs text-[#1D4ED8]">{dictionary.office.progress.replace("{progress}", String(job.progress))}</p>
        </div>
      ) : null}
      {job.error ? (
        <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {dictionary.job.failed} {job.error}
        </p>
      ) : null}
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-700">
        <li>{job.aspect === "both" ? (locale === "zh-CN" ? "横版+竖版同时出" : "16:9 and 9:16 together") : job.aspect}</li>
        <li>{locale === "zh-CN" ? "自动字幕文件 SRT" : "SRT subtitle file"}</li>
        <li>{locale === "zh-CN" ? "旁白文稿可修改" : "Narration can be edited before render"}</li>
        <li>
          {access.languages === "two"
            ? locale === "zh-CN"
              ? "含 XOOMOTION 片尾"
              : "End card: Made with XOOMOTION"
            : locale === "zh-CN"
              ? "无水印片尾"
              : "No XOOMOTION end card"}
        </li>
        {access.languages !== "two" ? <li>{locale === "zh-CN" ? "免费重做一次" : "One free re-generate"}{job.freeRegenUsed ? (locale === "zh-CN" ? "（已使用）" : " (used)") : ""}</li> : null}
      </ul>
      {output.files.length > 0 ? (
        <section className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="font-display text-2xl font-semibold text-slate-900">{dictionary.office.downloads}</h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {output.files.filter((file) => file.format !== "srt").map((file) => (
              <article key={file.name}>
                <p className="text-sm font-medium text-slate-800">
                  {file.format === "16:9" ? dictionary.job.landscape : dictionary.job.portrait}
                </p>
                <video className="mt-2 w-full max-w-md rounded-lg bg-[#0F172A]" controls poster={output.poster ?? undefined} src={file.href} />
              </article>
            ))}
          </div>
          <DownloadLinks dictionary={dictionary} files={output.files} />
          {(job.status === "done" || job.status === "failed") && !job.freeRegenUsed ? (
            <form action={`/api/jobs/${job.id}/render`} method="post" className="mt-4">
              <input type="hidden" name="locale" value={locale} />
              <button type="submit" className="rounded-full bg-[#2563EB] px-4 py-2 text-sm font-medium text-white">
                {locale === "zh-CN" ? "免费重做一次" : "Re-generate once, free"}
              </button>
            </form>
          ) : null}
        </section>
      ) : null}
      {script ? (
        <div className="mt-8">
          <h2 className="font-display text-xl font-semibold text-slate-900">{dictionary.studio.scenesTitle}</h2>
          <ol className="mt-2 space-y-1 text-sm text-slate-700">
            {script.versions[0]?.scenes.map((scene, index) => (
              <li key={scene.id}>
                {index + 1}. {scene.caption}
              </li>
            ))}
          </ol>
          {job.status === "script_ready" || job.status === "draft" ? (
            <form action={`/api/jobs/${job.id}/advance`} method="post" className="mt-3">
              <input type="hidden" name="locale" value={locale} />
              <button type="submit" className="text-sm font-medium text-[#2563EB]">
                {dictionary.studio.continueStyle}
              </button>
            </form>
          ) : null}
          <ScriptEditor
            locale={locale}
            jobId={job.id}
            script={script}
            canRender={canRender && !refreshing}
            maxSeconds={access.maxSeconds}
            labels={{
              scene: dictionary.office.scene,
              narration: dictionary.job.narration,
              caption: dictionary.job.caption,
              focus: dictionary.job.focus,
              endCard: dictionary.job.endCard,
              headline: dictionary.job.headline,
              url: dictionary.job.url,
              contact: dictionary.job.contact,
              save: dictionary.job.save,
              render: dictionary.job.render,
              duration: dictionary.job.duration,
              tooLong: dictionary.job.tooLong,
              noCredits: dictionary.job.noCredits,
              languageNames: dictionary.start.videoLanguageNames,
            }}
          />
        </div>
      ) : (
        <p className="mt-8 rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-600">
          {dictionary.office.stillDrafting}
        </p>
      )}
    </AppShell>
  );
}

function musicLine(id: string | null, office: ReturnType<typeof getDictionary>["office"]) {
  const names: Record<MusicId, string> = {
    tech: office.musicTech,
    warm: office.musicWarm,
    corporate: office.musicCorporate,
    none: office.musicNone,
  };
  const label = id && isMusicId(id) ? names[id] : office.musicUnset;
  return office.musicOnVideo.replace("{music}", label);
}
