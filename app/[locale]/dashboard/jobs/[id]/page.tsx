import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { StatusPill } from "@/components/app/status-pill";
import { DownloadLinks } from "@/components/app/video-card";
import { VerifyBanner } from "@/components/auth/verify-banner";
import { ConfirmPair } from "@/components/studio/confirm-pair";
import { CopyLink } from "@/components/studio/copy-link";
import { Stepper } from "@/components/studio/stepper";
import { estimateScriptSeconds } from "@/lib/duration";
import { confirmCopy, publishCopy, renderEtaMinutes, safeJobReturn } from "@/lib/publish-flow";
import { siteUrl } from "@/lib/site";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { readStoredScript } from "@/lib/jobs";
import { isLocale, type Locale } from "@/lib/locales";
import { musicCatalog, musicDisplayTitle, tracksForTier, type MusicChoice } from "@/lib/music";
import { voicesForTier } from "@/lib/pair";
import { getCreditAccess, highestTier, primaryJobLanguage, requiredTier } from "@/lib/tiers";
import { isVoiceChoice, type VoiceChoice } from "@/lib/voices";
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
  const flow = publishCopy(locale);
  const gate = await requireCustomer(locale, `/${locale}/dashboard/jobs/${id}`);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const job = await getPrisma()!.job.findFirst({ where: { id, userId: gate.user.id } });
  if (!job) notFound();
  const access = await getCreditAccess(gate.user.id, gate.user.credits);
  const script = readStoredScript(job.scriptJson);
  const output = parseOutput(job.outputJson, job.id);
  const readingPage = job.status === "browsing" || job.status === "reading";
  const rendering = job.status === "queued" || job.status === "rendering";
  const refreshing = readingPage || rendering;
  const confirming = Boolean(script) && (job.status === "script_ready" || job.status === "draft" || job.status === "choosing");
  const tier = highestTier(access.balances) ?? "pack1";
  const language = primaryJobLanguage(job.languages);
  const voiceKey = {
    female: "female",
    male: "male",
    "young-woman": "youngWoman",
    "young-man": "youngMan",
    "deep-male": "deepMale",
    "mature-female": "matureFemale",
  } as const;
  const voices = voicesForTier(tier).map((id) => ({ id, label: dictionary.office.voices[voiceKey[id]] }));
  const tracks = tracksForTier(tier).map((id) => ({
    id,
    title: musicCatalog.find((track) => track.id === id)?.title ?? id,
  }));
  const initialVoice: VoiceChoice = job.voice && isVoiceChoice(job.voice) && voices.some((voice) => voice.id === job.voice) ? job.voice : voices[0].id;
  const initialMusic: MusicChoice = tracks.some((track) => track.id === job.musicId) ? (job.musicId as MusicChoice) : "random";
  const narration = script?.versions[0]?.scenes.map((scene) => scene.narration).join(" ") ?? "";
  const seconds = script ? Math.max(1, Math.ceil(estimateScriptSeconds(script))) : 0;
  const pair = confirmCopy(locale);
  return (
    <AppShell
      locale={locale}
      path={`/dashboard/jobs/${id}`}
      section="customer"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin={isAdmin(gate.user)}
    >
      <Stepper labels={[...publishCopy(locale).steps]} status={job.status} />
      {refreshing ? <meta httpEquiv="refresh" content="4" /> : null}
      {!gate.user.emailVerified || query.error === "verify" ? (
        <div className="mb-4">
          <VerifyBanner locale={locale} copy={dictionary.auth} sent={false} />
        </div>
      ) : null}
      <a href={`/${locale}/dashboard/videos`} className="text-sm font-medium text-[#2563EB]">
        {dictionary.job.back}
      </a>
      {confirming && script ? (
        <div className="mt-3">
          <ConfirmPair
            locale={locale}
            jobId={job.id}
            title={job.title}
            languageLabel={formatJobLanguages(job.languages, dictionary.start.videoLanguageNames)}
            language={language}
            secondsLabel={pair.seconds.replace("{seconds}", String(seconds))}
            narration={narration}
            tracks={tracks}
            initialMusic={initialMusic}
            musicOn={job.musicId !== "none"}
            voices={voices}
            initialVoice={initialVoice}
            captionsOn={job.burnCaptions}
            canGenerate={access.total > 0}
            randomLabel={dictionary.office.musicRandom}
            copy={pair}
          />
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-4xl font-semibold text-slate-900">{job.title}</h1>
          <StatusPill status={job.status} label={dictionary.app.status[job.status] ?? dictionary.app.status.draft ?? job.status} />
        </div>
      )}
      {confirming ? null : (
      <p className="mt-2 text-sm text-slate-600">{musicLine(job.musicId, dictionary.office)}</p>
      )}
      {rendering ? (
        <div className="mt-4 rounded-2xl border border-[#BFDBFE] bg-white p-5">
          <p className="text-sm text-slate-600">{dictionary.job.rendering}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EFF6FF]">
            <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${Math.max(job.progress, 8)}%` }} />
          </div>
          <p className="mt-3 text-lg font-semibold text-slate-900">{flow.eta.replace("{minutes}", String(renderEtaMinutes(job.progress)))}</p>
          <p className="mt-2 text-sm text-slate-600">{flow.leave}</p>
        </div>
      ) : null}
      {query.error === "credits" || (script && access.total < 1 && (job.status === "script_ready" || job.status === "draft" || job.status === "choosing")) ? (
        <form action="/api/checkout" method="post" className="mt-4">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="planId" value={requiredTier(job.style ?? "professional", job.musicId, primaryJobLanguage(job.languages))} />
          <input type="hidden" name="returnTo" value={safeJobReturn(locale, `/${locale}/dashboard/jobs/${job.id}`) ?? ""} />
          <button type="submit" className="rounded-full bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white">
            {flow.buy}
          </button>
        </form>
      ) : null}
      {job.error ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <p>{dictionary.job.failed}</p>
          <form action={`/api/jobs/${job.id}/render`} method="post" className="mt-3">
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#1D4ED8]">
              {flow.make}
            </button>
          </form>
        </div>
      ) : null}
      {confirming || output.files.length === 0 ? null : (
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
          <div className="mt-4 flex flex-wrap gap-2">
            {output.files.map((file) => (
              <a key={file.name} href={file.href} className="rounded-full bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white">
                {file.format === "16:9" ? flow.landscape : file.format === "9:16" ? flow.portrait : flow.subtitles}
              </a>
            ))}
            <a href={`/${locale}/dashboard/new`} className="rounded-full border border-[#BFDBFE] bg-white px-5 py-3 text-sm font-semibold text-[#1D4ED8]">
              {flow.another}
            </a>
            <CopyLink url={`${siteUrl()}/${locale}/dashboard/jobs/${job.id}`} label={flow.copy} copied={flow.copied} />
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
      )}
      {!confirming && !script && !rendering ? (
        <p className="mt-8 rounded-2xl border border-dashed border-[#BFDBFE] bg-white p-8 text-sm text-slate-600">
          {dictionary.office.stillDrafting}
        </p>
      ) : null}
    </AppShell>
  );
}

function musicLine(id: string | null, office: ReturnType<typeof getDictionary>["office"]) {
  const label = musicDisplayTitle(id, { none: office.musicNone, random: office.musicRandom, unset: office.musicUnset });
  return office.musicOnVideo.replace("{music}", label);
}
