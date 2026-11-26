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
import { getCreditAccess, languageAllowed, pack1Language, type LanguageAccess } from "@/lib/tiers";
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
      <p className="mt-3 inline-flex rounded-full bg-[#EFF6FF] px-3 py-1 text-sm font-medium text-[#1D4ED8]">
        {access.maxSeconds === 90 ? dictionary.pricing.maxLengthLong : dictionary.pricing.maxLength}
      </p>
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
        <StyleChoices
          locked={!access.styles}
          locale={locale}
          labels={{
            professional: dictionary.office.styleProfessional,
            friendly: dictionary.office.styleFriendly,
            storytelling: dictionary.office.styleStorytelling,
            professionalBody: dictionary.office.styleProfessionalBody,
            friendlyBody: dictionary.office.styleFriendlyBody,
            storytellingBody: dictionary.office.styleStorytellingBody,
            upgrade: dictionary.office.upgrade,
          }}
        />
        <Choices
          dictionary={dictionary}
          locale={locale}
          languageAccess={access.languages}
          extendedVoices={access.extendedVoices}
        />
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

function StyleChoices({
  locked,
  locale,
  labels,
}: {
  locked: boolean;
  locale: Locale;
  labels: {
    professional: string;
    friendly: string;
    storytelling: string;
    professionalBody: string;
    friendlyBody: string;
    storytellingBody: string;
    upgrade: string;
  };
}) {
  const cards = [
    ["professional", labels.professional, labels.professionalBody, "brightness-90 saturate-75"],
    ["friendly", labels.friendly, labels.friendlyBody, "brightness-110 saturate-125"],
    ["storytelling", labels.storytelling, labels.storytellingBody, "brightness-75 saturate-50"],
  ] as const;
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-3">
      {cards.map(([id, title, body, tone]) => {
        const cardLocked = locked && id !== "professional";
        return (
          <article
            key={id}
            className={cardLocked ? "rounded-2xl border border-[#E2E8F0] bg-slate-50 p-3 text-slate-400" : "rounded-2xl border border-[#BFDBFE] bg-white p-3"}
          >
            <img src="/videos/xooer-demo-en-16x9-poster.jpg" alt="" className={`aspect-video w-full rounded-xl object-cover ${tone}`} />
            <h2 className="mt-3 font-display text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-sm">{body}</p>
            {cardLocked ? (
              <a href={`/${locale}#pricing`} className="mt-2 inline-block text-xs font-medium text-[#2563EB] underline">
                {labels.upgrade}
              </a>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

function Choices({
  dictionary,
  locale,
  languageAccess,
  extendedVoices: fourVoices,
}: {
  dictionary: ReturnType<typeof getDictionary>;
  locale: Locale;
  languageAccess: LanguageAccess;
  extendedVoices: boolean;
}) {
  const fallback = pack1Language(locale) ? locale : "en";
  const selectedLanguage = languageAllowed(locale, languageAccess) ? locale : fallback;
  const voices = fourVoices ? extendedVoices : pack1Voices;
  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">{dictionary.start.languages}</legend>
        <details open className="max-w-md rounded-xl border border-[#E2E8F0] bg-white">
          <summary className="cursor-pointer px-3 py-2 text-sm">{dictionary.start.videoLanguageNames[selectedLanguage]}</summary>
          <div className="border-t border-[#E2E8F0]">
            {videoLanguages.map((value) => {
              const locked = !languageAllowed(value, languageAccess);
              return (
                <label
                  key={value}
                  className={
                    locked
                      ? "flex items-center justify-between gap-3 px-3 py-2 text-sm text-slate-400"
                      : "flex items-center justify-between gap-3 px-3 py-2 text-sm text-slate-800"
                  }
                >
                  <span className="flex items-center gap-2">
                    <input type="radio" name="languages" value={value} defaultChecked={value === selectedLanguage} disabled={locked} />
                    {dictionary.start.videoLanguageNames[value]}
                  </span>
                  {locked ? (
                    <a href={`/${locale}#pricing`} className="text-xs font-medium text-[#2563EB] underline">
                      {dictionary.office.upgrade}
                    </a>
                  ) : null}
                </label>
              );
            })}
          </div>
        </details>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">{dictionary.office.voiceLabel}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {voices.map((value, index) => (
            <label key={value} className="rounded-2xl border border-[#BFDBFE] bg-[#F8FAFC] p-3 text-sm text-slate-700">
              <span className="flex items-center gap-2 font-medium">
                <input type="radio" name="voice" value={value} defaultChecked={index === 0} />
                {dictionary.office.voices[voiceLabelKey[value]]}
              </span>
              <audio controls preload="none" src={`/api/voices/sample?voice=${value}&language=${selectedLanguage}`} className="mt-2 h-8 w-full" />
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
