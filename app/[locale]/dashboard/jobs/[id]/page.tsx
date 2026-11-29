import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { AddToHome } from "@/components/app/add-to-home";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { StatusPill } from "@/components/app/status-pill";
import { DownloadLinks } from "@/components/app/video-card";
import { CoverForm } from "@/components/studio/cover-form";
import { isPlayableFormat } from "@/lib/cover";
import { downloadLabel } from "@/lib/publish-flow";
import { VerifyBanner } from "@/components/auth/verify-banner";
import { ConfirmPair } from "@/components/studio/confirm-pair";
import { ThinSourcePrompt } from "@/components/studio/thin-source-prompt";
import { CopyLink } from "@/components/studio/copy-link";
import { Stepper } from "@/components/studio/stepper";
import { estimateScriptSeconds } from "@/lib/duration";
import { confirmCopy, publishCopy, renderEtaMinutes, safeJobReturn } from "@/lib/publish-flow";
import { siteUrl } from "@/lib/site";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { readStoredScript } from "@/lib/jobs";
import { isLocale, type Locale } from "@/lib/locales";
import { musicCatalog, musicDisplayTitle, tracksForTier, type MusicChoice, type MusicStyle } from "@/lib/music";
import { voiceForTier, voicesForTier } from "@/lib/pair";
import { detectSourceLanguage } from "@/lib/script/translate";
import type { VideoLanguage } from "@/lib/script/types";
import { getCreditAccess, highestTier, languagesForTier, primaryJobLanguage, requiredTier } from "@/lib/tiers";
import type { VoiceChoice } from "@/lib/voices";
import { displayName, parseOutput, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { mobileCopy } from "@/lib/mobile-copy";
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
  const freeInternal = job.internal;
  const tier = highestTier(access.balances) ?? "pack1";
  const voiceKey = {
    female: "female",
    male: "male",
    "young-woman": "youngWoman",
    "young-man": "youngMan",
    "deep-male": "deepMale",
    "mature-female": "matureFemale",
  } as const;
  const voices = voicesForTier(tier).map((id) => ({ id, label: dictionary.office.voices[voiceKey[id]] }));
  const tracks = tracksForTier(tier).flatMap((id) => {
    const track = musicCatalog.find((item) => item.id === id);
    return track ? [{ id, title: track.title, mood: track.mood }] : [];
  });
  const nativeLanguage: Record<VideoLanguage, string> = {
    en: "English",
    "zh-CN": "简体中文",
    "zh-TW": "繁體中文",
    ja: "日本語",
    ko: "한국어",
    th: "ไทย",
    vi: "Tiếng Việt",
    es: "Español",
    pt: "Português",
    ar: "العربية",
    ru: "Русский",
    sv: "Svenska",
  };
  const narration = script?.versions[0]?.scenes.map((scene) => scene.narration).join(" ") ?? "";
  const allowedLanguages = languagesForTier(tier);
  const detected = detectSourceLanguage(narration);
  const storedLanguage = primaryJobLanguage(job.languages);
  const initialLanguage: VideoLanguage = allowedLanguages.includes(storedLanguage as VideoLanguage)
    ? (storedLanguage as VideoLanguage)
    : allowedLanguages.includes(detected)
      ? detected
      : "en";
  const initialVoice: VoiceChoice = voiceForTier(job.voice, tier);
  const initialMusic: MusicChoice = tracks.some((track) => track.id === job.musicId) ? (job.musicId as MusicChoice) : "random";
  const seconds = script ? Math.max(1, Math.ceil(estimateScriptSeconds(script))) : 0;
  const creditReturned = job.status === "failed"
    ? await getPrisma()!.creditLedger.findFirst({ where: { jobId: job.id, reason: "render_failed" }, select: { id: true } })
    : null;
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
      {confirming ? null : (
        <a href={`/${locale}/dashboard/videos`} className="text-sm font-medium text-[#2563EB]">
          {dictionary.job.back}
        </a>
      )}
      {confirming && script ? (
        <div className="mt-3">
          <ConfirmPair
            locale={locale}
            jobId={job.id}
            title={job.title}
            languageLabel={nativeLanguage[initialLanguage]}
            secondsLabel={pair.seconds.replace("{seconds}", String(seconds))}
            narration={narration}
            languages={allowedLanguages.map((id) => ({ id, label: nativeLanguage[id] }))}
            initialLanguage={initialLanguage}
            tracks={tracks}
            groups={(["tech", "warm", "corporate"] as MusicStyle[]).map((id) => ({
              id,
              label: id === "tech" ? dictionary.office.musicTech : id === "warm" ? dictionary.office.musicWarm : dictionary.office.musicCorporate,
            }))}
            initialMusic={initialMusic}
            musicOn={job.musicId !== "none"}
            voices={voices}
            initialVoice={initialVoice}
            captionsOn={job.burnCaptions}
            canGenerate={access.total > 0 || freeInternal}
            credits={access.total}
            randomLabel={dictionary.office.musicRandom}
            thumbnail={`/api/jobs/${job.id}/preview?style=${job.style ?? "professional"}`}
            copy={pair}
          />
          <CoverForm locale={locale} jobId={job.id} next={`/${locale}/dashboard/jobs/${job.id}`} copy={flow} />
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 break-words font-display text-3xl font-semibold text-slate-900">{job.title}</h1>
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
          <p className="mt-3 text-lg font-semibold text-slate-900">{dictionary.office.progress.replace("{progress}", String(job.progress))}</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{flow.eta.replace("{minutes}", String(renderEtaMinutes(job.progress, job.targetSeconds)))}</p>
          <p className="mt-2 text-sm text-slate-600">{flow.leave}</p>
          <AddToHome locale={locale} />
        </div>
      ) : null}
      {query.error === "cover" ? <p className="mt-4 text-sm text-rose-700">{flow.coverError}</p> : null}
      {!freeInternal && (query.error === "credits" || (script && access.total < 1 && (job.status === "script_ready" || job.status === "draft" || job.status === "choosing"))) ? (
        <form action="/api/checkout" method="post" className="mt-4">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="planId" value={requiredTier(job.style ?? "professional", job.musicId, primaryJobLanguage(job.languages))} />
          <input type="hidden" name="returnTo" value={safeJobReturn(locale, `/${locale}/dashboard/jobs/${job.id}`) ?? ""} />
          <button type="submit" className="rounded-full bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white">
            {flow.buy}
          </button>
        </form>
      ) : null}
      {(() => {
        const thin = thinReading(job.error);
        if (!thin) return null;
        return (
          <div className="mt-4">
            <ThinSourcePrompt locale={locale} have={thin.have} need={thin.need} />
            <a className="mt-3 inline-block text-sm font-medium text-[#2563EB]" href={thinRetryHref(locale, job.sourceUrl, thin)}>
              {dictionary.office.newTitle}
            </a>
          </div>
        );
      })()}
      {job.error && !thinReading(job.error) ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <p>{dictionary.job.failed}</p>
          {creditReturned ? <p className="mt-2 font-medium">{mobileCopy(locale).creditBack}</p> : null}
          <p className="mt-2">{job.error}</p>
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
          {output.poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={output.poster} alt="" className="mt-4 aspect-video w-full max-w-xl rounded-lg object-cover" />
          ) : null}
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {output.files.filter((file) => isPlayableFormat(file.format)).map((file) => (
              <article key={file.name}>
                <p className="text-sm font-medium text-slate-800">{downloadLabel(file.format, flow)}</p>
                <video className="mt-2 w-full max-w-full rounded-lg bg-[#0F172A]" controls poster={output.poster ?? undefined} src={file.href} />
              </article>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {output.files.map((file) => (
              <a key={file.name} href={`${file.href}${file.href.includes("?") ? "&" : "?"}download=1`} className="rounded-full bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white">
                {downloadLabel(file.format, flow)}
              </a>
            ))}
            <a href={`/${locale}/dashboard/new`} className="rounded-full border border-[#BFDBFE] bg-white px-5 py-3 text-sm font-semibold text-[#1D4ED8]">
              {flow.another}
            </a>
            <CopyLink url={`${siteUrl()}/${locale}/dashboard/jobs/${job.id}`} label={flow.copy} copied={flow.copied} />
          </div>
          <DownloadLinks files={output.files} labelFor={(format) => downloadLabel(format, flow)} />
          <CoverForm locale={locale} jobId={job.id} next={`/${locale}/dashboard/jobs/${job.id}`} copy={flow} />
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

function thinReading(error: string | null) {
  const match = error?.match(/^thin:(\d+):(\d+)$/);
  if (!match) return null;
  return { have: Number(match[1]), need: Number(match[2]) };
}

function thinRetryHref(locale: Locale, sourceUrl: string | null, thin: { have: number; need: number }) {
  const params = new URLSearchParams({ error: "thin", have: String(thin.have), need: String(thin.need) });
  if (sourceUrl) params.set("url", sourceUrl);
  return `/${locale}/dashboard/new?${params}`;
}

function musicLine(id: string | null, office: ReturnType<typeof getDictionary>["office"]) {
  const label = musicDisplayTitle(id, { none: office.musicNone, random: office.musicRandom, unset: office.musicUnset });
  return office.musicOnVideo.replace("{music}", label);
}
