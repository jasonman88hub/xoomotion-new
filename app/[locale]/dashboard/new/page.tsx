import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Stepper } from "@/components/studio/stepper";
import { draftError } from "@/lib/i18n/errors";
import { estimateCut } from "@/lib/sources/limits";
import { isSourceKind, type SourceKind } from "@/lib/sources/kind";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { MusicPicker } from "@/components/app/music-picker";
import { musicCatalog } from "@/lib/music";
import { displayName, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import { videoLanguages } from "@/lib/script/types";
import { getCreditAccess, pack1Language } from "@/lib/tiers";
import { extendedVoices, pack1Voices, type VoiceChoice } from "@/lib/voices";

export default function NewVideoPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string; tab?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <NewVideo params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function NewVideo({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string; tab?: string }>;
}) {
  await connection();
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "en";
  const query = await searchParams;
  const dictionary = getDictionary(locale);
  const next = `/${locale}/dashboard/new${query.url ? `?url=${encodeURIComponent(query.url)}` : query.mode === "upload" ? "?mode=upload" : ""}`;
  const gate = await requireCustomer(locale, next);
  if (!gate.configured || !gate.user) return <NotConfigured locale={locale} />;
  const access = await getCreditAccess(gate.user.id, gate.user.credits);
  const tab: SourceKind = isSourceKind(query.tab ?? "") ? (query.tab as SourceKind) : query.mode === "upload" ? "ppt" : "website";
  const studio = dictionary.studio;
  const estimate = estimateCut(tab, tab === "website" ? 1 : 6);
  return (
    <AppShell
      locale={locale}
      path="/dashboard/new"
      section="customer"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin={isAdmin(gate.user)}
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.office.newTitle}</h1>
        <a className="text-sm font-medium text-[#2563EB]" href={`/${locale}/dashboard/guide`}>
          {studio.guideLink}
        </a>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{dictionary.office.newIntro}</p>
      <Stepper labels={studio.steps} status={null} />
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {(["website", "ppt", "doc"] as const).map((item) => (
          <a
            key={item}
            href={`/${locale}/dashboard/new?tab=${item}`}
            className={item === tab ? "rounded-full bg-[#2563EB] px-3 py-1 text-white" : "rounded-full border border-[#E2E8F0] bg-white px-3 py-1"}
          >
            {studio.tabs[item]}
          </a>
        ))}
      </div>
      <p className="mt-3 max-w-2xl text-sm text-slate-600" title={studio.tips[tab]}>
        {studio.limits[tab]} {studio.tips[tab]}
      </p>
      <p className="mt-1 text-sm text-slate-500">
        {studio.estimate.replace("{seconds}", String(estimate.seconds)).replace("{credits}", String(estimate.credits))}
      </p>
      {tab !== "website" ? (
        <a className="mt-1 inline-block text-sm font-medium text-[#2563EB]" href={tab === "ppt" ? "/samples/xoomotion-sample.pptx" : "/samples/xoomotion-sample.docx"}>
          {studio.sample}
        </a>
      ) : null}
      <p className="mt-2 text-sm text-slate-500">{dictionary.start.languageHint.replace("60", String(access.maxSeconds))}</p>
      {query.error ? <p className="mt-4 text-sm text-rose-600">{draftError(query.error, dictionary.start, studio)}</p> : null}
      <MusicPicker
        labels={{
          title: dictionary.office.musicTitle,
          intro: dictionary.office.musicIntro,
          names: {
            tech: dictionary.office.musicTech,
            warm: dictionary.office.musicWarm,
            corporate: dictionary.office.musicCorporate,
            none: dictionary.office.musicNone,
          },
          bodies: {
            tech: dictionary.office.musicTechBody,
            warm: dictionary.office.musicWarmBody,
            corporate: dictionary.office.musicCorporateBody,
            none: dictionary.office.musicNoneBody,
          },
          play: dictionary.office.musicPlay,
          stop: dictionary.office.musicStop,
          missing: dictionary.office.musicMissing,
          upgrade: dictionary.office.upgrade,
        }}
        locked={!access.music}
        upgradeHref={`/${locale}#pricing`}
        previews={{
          tech: musicCatalog.find((track) => track.choice === "tech")!.previewPath,
          warm: musicCatalog.find((track) => track.choice === "warm")!.previewPath,
          corporate: musicCatalog.find((track) => track.choice === "corporate")!.previewPath,
        }}
      />
      <form action="/api/jobs" method="post" encType="multipart/form-data" className="mt-4 grid max-w-xl gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="sourceType" value={tab} />
        <input type="hidden" name="music" value="tech" />
        {tab === "website" ? (
          <>
            <Label htmlFor="url">{dictionary.start.urlLabel}</Label>
            <Input id="url" name="url" type="url" required defaultValue={query.url ?? ""} placeholder="https://" />
          </>
        ) : (
          <>
            <Label htmlFor="file">{dictionary.start.fileLabel}</Label>
            <Input
              id="file"
              name="file"
              type="file"
              required
              accept={
                tab === "ppt"
                  ? ".pptx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                  : ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              }
            />
          </>
        )}
        <Choices dictionary={dictionary} locale={locale} languagesOpen={access.languages} extendedVoices={access.extendedVoices} />
        <Button type="submit">{dictionary.office.draftCta}</Button>
      </form>
    </AppShell>
  );
}

const voiceLabelKey: Record<VoiceChoice, keyof ReturnType<typeof getDictionary>["office"]["voices"]> = {
  female: "female",
  male: "male",
  "young-woman": "youngWoman",
  "young-man": "youngMan",
  "deep-male": "deepMale",
  "mature-female": "matureFemale",
};

function Choices({
  dictionary,
  locale,
  languagesOpen,
  extendedVoices: fourVoices,
}: {
  dictionary: ReturnType<typeof getDictionary>;
  locale: Locale;
  languagesOpen: boolean;
  extendedVoices: boolean;
}) {
  const fallback = pack1Language(locale) ? locale : "en";
  const selectedLanguage = languagesOpen ? locale : fallback;
  const voices = fourVoices ? extendedVoices : pack1Voices;
  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">{dictionary.start.languages}</legend>
        <select
          name="languages"
          defaultValue={selectedLanguage}
          className="h-10 max-w-md rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
        >
          {videoLanguages.map((value) => {
            const locked = !languagesOpen && !pack1Language(value);
            return (
              <option key={value} value={value} disabled={locked}>
                {dictionary.start.videoLanguageNames[value]}
                {locked ? ` — ${dictionary.office.upgrade}` : ""}
              </option>
            );
          })}
        </select>
        {languagesOpen ? null : (
          <a href={`/${locale}#pricing`} className="text-xs font-medium text-[#2563EB] underline">
            {dictionary.office.upgrade}
          </a>
        )}
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">{dictionary.office.voiceLabel}</legend>
        <div className="grid gap-2">
          {voices.map((value, index) => (
            <label key={value} className="flex flex-wrap items-center gap-3 text-sm text-slate-700">
              <input type="radio" name="voice" value={value} defaultChecked={index === 0} />
              <span>{dictionary.office.voices[voiceLabelKey[value]]}</span>
              <audio controls preload="none" src={`/api/voices/sample?voice=${value}&language=${selectedLanguage}`} className="h-8" />
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
