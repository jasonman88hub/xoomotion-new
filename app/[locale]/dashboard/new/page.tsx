import { Suspense } from "react";
import { connection } from "next/server";
import { NotConfigured } from "@/components/app/not-configured";
import { AppShell } from "@/components/app/shell";
import { CreateStudio } from "@/components/studio/create-studio";
import { MobileWizard } from "@/components/studio/mobile-wizard";
import { ThinSourcePrompt } from "@/components/studio/thin-source-prompt";
import { Stepper } from "@/components/studio/stepper";
import { readBrandLogo } from "@/lib/brand-store";
import { publishCopy } from "@/lib/publish-flow";
import { logoPixelSize } from "@/worker/logo";
import { draftError } from "@/lib/i18n/errors";
import { estimateCut } from "@/lib/sources/limits";
import { isSourceKind, type SourceKind } from "@/lib/sources/kind";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/locales";
import { musicCatalog, trackAllowed, type MusicChoice } from "@/lib/music";
import { displayName, requireCustomer } from "@/lib/office";
import { isAdmin } from "@/lib/roles";
import type { NarrationStyle } from "@/lib/script/types";
import { durationBand } from "@/lib/duration";
import { longVideoCopy } from "@/lib/long-video-copy";
import { lengthChoices, privilegeMinutes } from "@/lib/long-video";
import { getCreditAccess, type LanguageAccess } from "@/lib/tiers";
import type { CreateTier } from "@/lib/create-notes";

export default function NewVideoPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string; tab?: string; have?: string; need?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading…</p>}>
      <NewVideo params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function tierFor(access: LanguageAccess): CreateTier {
  if (access === "all") return "pack6";
  if (access === "five") return "pack3";
  return "pack1";
}

async function NewVideo({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ url?: string; mode?: string; error?: string; tab?: string; have?: string; need?: string }>;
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
  const frameLocale = locale === "zh-CN" ? "zh-CN" : "en";
  const frames = Object.fromEntries(
    (["professional", "friendly", "storytelling"] as const).map((style) => [style, `/style-frames/${frameLocale}-${style}.png`]),
  ) as Record<NarrationStyle, string>;
  const tierPrices = { pack1: "$9.90", pack3: "$24.90", pack6: "$59.90" } as const;
  const musicTracks = musicCatalog.map((track) => ({
    id: track.id,
    style: track.mood,
    title: track.title,
    artist: track.artist,
    previewPath: track.previewPath,
    locked: !trackAllowed(track.id, tierFor(access.languages)),
    lockLabel: tierPrices[track.minimumTier],
  }));
  const logoBytes = gate.user.logoKey ? await readBrandLogo(gate.user.logoKey) : null;
  const logoPixels = logoBytes?.byteLength ? await logoPixelSize(logoBytes) : null;
  const logoSrc = gate.user.logoKey ? `/api/account/brand?v=${gate.user.updatedAt.getTime()}` : null;
  const longMinutes = lengthChoices(
    durationBand(access.maxSeconds).allowedMax,
    privilegeMinutes({ role: gate.user.role, longVideoMinutes: gate.user.longVideoMinutes }),
  );
  const musicNames = {
    random: dictionary.office.musicRandom,
    ...Object.fromEntries(musicCatalog.map((track) => [track.id, track.title])),
  } as Record<MusicChoice, string>;
  return (
    <AppShell
      locale={locale}
      path="/dashboard/new"
      section="customer"
      name={displayName(gate.user)}
      email={gate.user.email}
      isAdmin={isAdmin(gate.user)}
    >
      <div className="hidden flex-wrap items-end justify-between gap-2 md:flex">
        <h1 className="font-display text-4xl font-semibold text-slate-900">{dictionary.office.newTitle}</h1>
        <a className="text-sm font-medium text-[#2563EB]" href={`/${locale}/dashboard/guide`}>
          {studio.guideLink}
        </a>
      </div>
      <p className="mt-2 hidden max-w-2xl text-sm text-slate-600 md:block">{dictionary.office.newIntro}</p>
      <div className="hidden md:block">
        <Stepper labels={[...publishCopy(locale).steps]} status={null} />
      </div>
      {query.error === "length" ? (
        <p className="mt-4 text-sm text-rose-600">{longVideoCopy(locale).rejected}</p>
      ) : query.error === "thin" ? (
        <ThinSourcePrompt
          locale={locale}
          have={Number(query.have) || 0}
          need={Number(query.need) || (access.maxSeconds >= 90 ? 90 : 60)}
        />
      ) : query.error ? (
        <p className="mt-4 text-sm text-rose-600">{draftError(query.error, dictionary.start, studio)}</p>
      ) : null}
      <div className="md:hidden">
        <MobileWizard
          locale={locale}
          initialTab={tab}
          url={query.url ?? ""}
          tier={tierFor(access.languages)}
          costLine={dictionary.office.styleCostOne.replace("{count}", "1").replace("{credits}", String(access.total))}
          stylesLocked={!access.styles}
          fourVoices={access.extendedVoices}
          languageAccess={access.languages}
          frames={frames}
          tabs={studio.tabs}
          limits={studio.limits}
          tips={studio.tips}
          urlLabel={dictionary.start.urlLabel}
          fileLabel={dictionary.start.fileLabel}
          languageNames={dictionary.start.videoLanguageNames}
          voiceNames={dictionary.office.voices}
          styleNames={{
            professional: dictionary.office.styleProfessional,
            friendly: dictionary.office.styleFriendly,
            storytelling: dictionary.office.styleStorytelling,
          }}
          styleBodies={{
            professional: dictionary.office.styleProfessionalBody,
            friendly: dictionary.office.styleFriendlyBody,
            storytelling: dictionary.office.styleStorytellingBody,
          }}
          musicName={dictionary.office.musicRandom}
          languageHint={dictionary.start.languageHint}
          upgrade={dictionary.office.upgrade}
          upgradeHref={`/${locale}/dashboard/settings`}
          lengthLong={access.maxSeconds >= 90}
          longMinutes={longMinutes}
        />
      </div>
      <div className="hidden md:block">
      <CreateStudio
        locale={locale}
        tab={tab}
        url={query.url ?? ""}
        tier={tierFor(access.languages)}
        credits={access.total}
        stylesLocked={!access.styles}
        extendedVoices={access.extendedVoices}
        languageAccess={access.languages}
        frames={frames}
        tabs={studio.tabs}
        limits={studio.limits}
        tips={studio.tips}
        estimate={studio.estimate.replace("{seconds}", String(estimate.seconds)).replace("{credits}", String(estimate.credits))}
        sampleHref={tab === "ppt" ? "/samples/xoomotion-sample.pptx" : tab === "doc" ? "/samples/xoomotion-sample.docx" : null}
        sampleLabel={tab === "website" ? null : studio.sample}
        urlLabel={dictionary.start.urlLabel}
        fileLabel={dictionary.start.fileLabel}
        languageTitle={dictionary.start.languages}
        languageNames={dictionary.start.videoLanguageNames}
        voiceTitle={dictionary.office.voiceLabel}
        voiceNames={dictionary.office.voices}
        styleNames={{
          professional: dictionary.office.styleProfessional,
          friendly: dictionary.office.styleFriendly,
          storytelling: dictionary.office.styleStorytelling,
        }}
        styleBodies={{
          professional: dictionary.office.styleProfessionalBody,
          friendly: dictionary.office.styleFriendlyBody,
          storytelling: dictionary.office.styleStorytellingBody,
        }}
        music={{
          title: dictionary.office.musicTitle,
          random: dictionary.office.musicRandom,
          randomBody: dictionary.office.musicRandomBody,
          names: musicNames,
          play: dictionary.office.musicPlay,
          stop: dictionary.office.musicStop,
          missing: dictionary.office.musicMissing,
          groups: [
            { id: "tech", label: dictionary.office.musicTech },
            { id: "warm", label: dictionary.office.musicWarm },
            { id: "corporate", label: dictionary.office.musicCorporate },
          ],
        }}
        musicTracks={musicTracks}
        upgrade={dictionary.office.upgrade}
        upgradeHref={`/${locale}#pricing`}
        lengthLabel={access.maxSeconds === 90 ? dictionary.pricing.maxLengthLong : dictionary.pricing.maxLength}
        longMinutes={longMinutes}
        brandOpen={access.languages === "all"}
        logoUrl={logoPixels ? logoSrc : null}
        logoWidth={logoPixels?.width ?? 1}
        logoHeight={logoPixels?.height ?? 1}
        brandColor={gate.user.brandColor}
      />
      </div>
    </AppShell>
  );
}
