"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { MusicPicker, type MusicTrackOption } from "@/components/app/music-picker";
import { LogoFrames } from "@/components/brand/logo-frames";
import { publishCopy } from "@/lib/publish-flow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brandCopy } from "@/lib/brand-copy";
import { createCopy, type CreateStep, type CreateTier } from "@/lib/create-notes";
import { fill } from "@/lib/i18n/fill";
import type { MusicChoice, MusicStyle } from "@/lib/music";
import type { Locale } from "@/lib/locales";
import type { NarrationStyle, VideoLanguage } from "@/lib/script/types";
import { videoLanguages } from "@/lib/script/types";
import { languageAllowed, pack1Language, type LanguageAccess } from "@/lib/tiers";
import { SOURCE_KINDS, type SourceKind } from "@/lib/sources/kind";
import { estimateCut } from "@/lib/sources/limits";
import { extendedVoices, pack1Voices, type VoiceChoice } from "@/lib/voices";
import { LengthChoice } from "@/components/studio/length-choice";

const styles: NarrationStyle[] = ["professional", "friendly", "storytelling"];

const voiceLabelKey = {
  female: "female",
  male: "male",
  "young-woman": "youngWoman",
  "young-man": "youngMan",
  "deep-male": "deepMale",
  "mature-female": "matureFemale",
} as const;

export function CreateStudio({
  locale,
  tab,
  url,
  tier,
  credits,
  stylesLocked,
  extendedVoices: fourVoices,
  languageAccess,
  frames,
  tabs,
  limits,
  tips,
  estimateTemplate,
  sampleLabel,
  urlLabel,
  fileLabel,
  languageTitle,
  languageNames,
  voiceTitle,
  voiceNames,
  styleNames,
  styleBodies,
  music,
  upgrade,
  upgradeHref,
  lengthLabel,
  musicTracks,
  brandOpen,
  logoUrl,
  logoWidth,
  logoHeight,
  brandColor,
  longMinutes = [],
}: {
  locale: Locale;
  tab: SourceKind;
  url: string;
  tier: CreateTier;
  credits: number;
  stylesLocked: boolean;
  extendedVoices: boolean;
  languageAccess: LanguageAccess;
  frames: Record<NarrationStyle, string>;
  tabs: Record<SourceKind, string>;
  limits: Record<SourceKind, string>;
  tips: Record<SourceKind, string>;
  estimateTemplate: string;
  sampleLabel: string;
  urlLabel: string;
  fileLabel: string;
  languageTitle: string;
  languageNames: Record<VideoLanguage, string>;
  voiceTitle: string;
  voiceNames: Record<(typeof voiceLabelKey)[VoiceChoice], string>;
  styleNames: Record<NarrationStyle, string>;
  styleBodies: Record<NarrationStyle, string>;
  music: {
    title: string;
    random: string;
    randomBody: string;
    names: Record<MusicChoice, string>;
    play: string;
    stop: string;
    missing: string;
    groups: { id: MusicStyle; label: string }[];
  };
  musicTracks: MusicTrackOption[];
  upgrade: string;
  upgradeHref: string;
  lengthLabel: string;
  brandOpen: boolean;
  logoUrl: string | null;
  logoWidth: number;
  logoHeight: number;
  brandColor: string | null;
  longMinutes?: number[];
}) {
  const copy = createCopy(locale, tier);
  const flow = publishCopy(locale);
  const brand = brandCopy(locale);
  const fallback = pack1Language(locale) ? locale : "en";
  const initialLanguage = languageAllowed(locale, languageAccess) ? locale : fallback;
  const voices = fourVoices ? extendedVoices : pack1Voices;
  const [style, setStyle] = useState<NarrationStyle>("professional");
  const [voice, setVoice] = useState<VoiceChoice>(voices[0]);
  const [language, setLanguage] = useState<VideoLanguage>(initialLanguage);
  const [musicId, setMusicId] = useState<MusicChoice>("random");
  const [languageOpen, setLanguageOpen] = useState(false);
  const [aspect, setAspect] = useState<"16:9" | "9:16">("16:9");
  const [sourceTab, setSourceTab] = useState<SourceKind>(tab);
  const [sourceUrl, setSourceUrl] = useState(url);
  const steps: CreateStep[] = ["source", "style", "voice", "language", "music"];

  useEffect(() => {
    const next = new URL(window.location.href);
    if (next.searchParams.get("tab") === sourceTab) return;
    next.searchParams.set("tab", sourceTab);
    window.history.replaceState(window.history.state, "", `${next.pathname}${next.search}${next.hash}`);
  }, [sourceTab]);

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid gap-4">
      <form id="create-video" action="/api/jobs" method="post" encType="multipart/form-data" className="grid gap-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="sourceType" value={sourceTab} />
        <input type="hidden" name="music" value={musicId} />
        <input type="hidden" name="languages" value={language} />
        <input type="hidden" name="aspect" value={tier === "pack1" ? aspect : "both"} />
        <input type="hidden" name="style" value={style} />
        {(() => {
          const cards = steps.map((step) => (
          <section key={step} className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              {step === "source" ? flow.start : step === "language" ? languageTitle : step === "voice" ? voiceTitle : step === "music" ? music.title : copy.titles[step]}
            </h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
              {copy.notes[step].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {step === "source" ? (
              <>
              <SourceStep
                tab={sourceTab}
                onTab={setSourceTab}
                url={sourceUrl}
                onUrl={setSourceUrl}
                tabs={tabs}
                limits={limits}
                tips={tips}
                estimateTemplate={estimateTemplate}
                sampleLabel={sampleLabel}
                urlLabel={urlLabel}
                fileLabel={fileLabel}
              />
              {tier === "pack1" ? (
                <fieldset className="mt-4 grid gap-2 text-sm">
                  <legend className="font-medium text-slate-800">{copy.aspectTitle}</legend>
                  <p className="text-slate-600">{copy.aspectOne}</p>
                  {(["16:9", "9:16"] as const).map((value) => (
                    <label key={value} className="flex items-center gap-2">
                      <input type="radio" checked={aspect === value} onChange={() => setAspect(value)} />
                      {value}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <p className="mt-4 text-sm text-slate-600">{copy.aspectBoth}</p>
              )}
              </>
            ) : null}
            {step === "style" ? (
              <div className="mt-4 grid gap-4">
                {styles.map((id) => {
                  const locked = stylesLocked && id !== "professional";
                  const on = style === id;
                  return (
                    <label
                      key={id}
                      className={
                        locked
                          ? "rounded-2xl border border-[#E2E8F0] bg-slate-50 p-3 text-slate-400"
                          : on
                            ? "rounded-2xl border-2 border-[#2563EB] bg-white p-3 text-slate-900"
                            : "rounded-2xl border border-[#BFDBFE] bg-white p-3 text-slate-900"
                      }
                    >
                      <Image src={frames[id]} alt="" width={1280} height={720} className="aspect-video h-auto w-full rounded-xl object-cover" />
                      <span className="mt-3 flex items-center gap-2 font-display text-lg font-semibold">
                        <input
                          type="radio"
                          name="stylePreview"
                          value={id}
                          checked={on}
                          disabled={locked}
                          onChange={() => setStyle(id)}
                        />
                        {styleNames[id]}
                      </span>
                      <span className="mt-1 block text-sm">{styleBodies[id]}</span>
                      {locked ? (
                        <a href={upgradeHref} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] underline">
                          <LockMark />
                          {upgrade}
                        </a>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            ) : null}
            {step === "voice" ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {voices.map((value) => (
                  <label key={value} className="rounded-2xl border border-[#BFDBFE] bg-[#F8FAFC] p-3 text-sm text-slate-700">
                    <span className="flex items-center gap-2 font-medium">
                      <input type="radio" name="voice" value={value} checked={voice === value} onChange={() => setVoice(value)} />
                      {voiceNames[voiceLabelKey[value]]}
                    </span>
                    <audio controls preload="none" src={`/api/voices/sample?voice=${value}&language=${language}`} className="mt-2 h-8 w-full" />
                  </label>
                ))}
              </div>
            ) : null}
            {step === "language" ? (
              <div className="relative mt-4 max-w-md">
                <button
                  id="language-menu"
                  type="button"
                  aria-expanded={languageOpen}
                  aria-haspopup="listbox"
                  onClick={() => setLanguageOpen((open) => !open)}
                  className="flex h-11 w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-3 text-left text-sm"
                >
                  <span>{languageNames[language]}</span>
                  <span aria-hidden className="text-slate-400">
                    {languageOpen ? "▴" : "▾"}
                  </span>
                </button>
                {languageOpen ? (
                  <ul role="listbox" className="mt-1 max-h-80 overflow-auto rounded-xl border border-[#E2E8F0] bg-white shadow-lg">
                    {videoLanguages.map((value) => {
                      const locked = !languageAllowed(value, languageAccess);
                      if (locked) {
                        return (
                          <li key={value} className="flex items-center justify-between gap-3 px-3 py-2 text-sm text-slate-400">
                            <span className="flex items-center gap-2">
                              <LockMark />
                              {languageNames[value]}
                            </span>
                            <a href={upgradeHref} className="text-xs font-medium text-[#2563EB] underline">
                              {upgrade}
                            </a>
                          </li>
                        );
                      }
                      return (
                        <li key={value}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={language === value}
                            className="block w-full px-3 py-2 text-left text-sm text-slate-800 hover:bg-[#EFF6FF]"
                            onClick={() => {
                              setLanguage(value);
                              setLanguageOpen(false);
                            }}
                          >
                            {languageNames[value]}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            ) : null}
            {step === "music" ? (
              <MusicPicker
                tracks={musicTracks}
                groups={music.groups}
                labels={music}
                upgradeHref={upgradeHref}
                onChange={setMusicId}
              />
            ) : null}
            {step === "source" ? <div className="mt-4"><LengthChoice locale={locale} minutes={longMinutes} /></div> : null}
          </section>
          ));
          return (
            <>
              {cards[0]}
              <details className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
                <summary className="cursor-pointer text-sm font-medium text-slate-800">{flow.customize}</summary>
                <div className="mt-4 grid gap-4">{cards.slice(1)}</div>
              </details>
            </>
          );
        })()}
      </form>
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <h2 className="font-display text-xl font-semibold text-slate-900">{brand.title}</h2>
        <p className="mt-1 text-sm text-slate-500">{flow.fixed}</p>
        {brandOpen ? (
          <form action="/api/account/brand" method="post" encType="multipart/form-data" className="mt-3 grid gap-3">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="next" value={`/${locale}/dashboard/new`} />
            {logoUrl ? <LogoFrames src={logoUrl} wide={flow.wide} tall={flow.tall} logoWidth={logoWidth} logoHeight={logoHeight} /> : null}
            <label className="text-sm text-slate-700">
              {brand.logo}
              <input name="logo" type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" className="mt-1 block w-full text-sm" />
            </label>
            <label className="text-sm text-slate-700">
              <input name="brandColor" type="color" defaultValue={brandColor ?? "#2563eb"} className="mr-2 h-9 w-14" />
              {brand.color}
            </label>
            <div className="flex gap-2">
              <Button type="submit">{logoUrl ? brand.replace : brand.upload}</Button>
              {logoUrl ? (
                <Button type="submit" name="remove" value="1" variant="outline">
                  {brand.remove}
                </Button>
              ) : null}
            </div>
          </form>
        ) : (
          <p className="mt-3 text-sm text-slate-500">
            {brand.locked}{" "}
            <a href={upgradeHref} className="font-medium text-[#2563EB] underline">
              {upgrade}
            </a>
          </p>
        )}
      </section>
      </div>
      <aside className="rounded-2xl border border-[#BFDBFE] bg-white p-5 lg:sticky lg:top-6">
        <h2 className="font-display text-xl font-semibold text-slate-900">{copy.summary}</h2>
        <p className="mt-2 text-sm text-slate-600">{flow.defaults}</p>
        <Image src={frames[style]} alt="" width={1280} height={720} className="mt-3 aspect-video h-auto w-full rounded-xl object-cover" />
        <p className="mt-3 inline-flex rounded-full bg-[#EFF6FF] px-3 py-1 text-sm font-medium text-[#1D4ED8]">{lengthLabel}</p>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {copy.perks.map((item) => (
            <li key={item}>{item}</li>
          ))}
          <li>
            {copy.style}: {styleNames[style]}
          </li>
          <li>
            {copy.voice}: {voiceNames[voiceLabelKey[voice]]}
          </li>
          <li>
            {copy.language}: {languageNames[language]}
          </li>
          <li>
            {copy.music}: {music.names[musicId]}
          </li>
          <li>
            {copy.credits}: {credits}
          </li>
        </ul>
        <Button type="submit" form="create-video" className="mt-5 h-12 w-full text-base">
          {flow.generate}
        </Button>
      </aside>
    </div>
  );
}

function sampleHrefFor(tab: SourceKind) {
  switch (tab) {
    case "website":
      return null;
    case "ppt":
      return "/samples/xoomotion-sample.pptx";
    case "doc":
      return "/samples/xoomotion-sample.docx";
    default: {
      const exhaustive: never = tab;
      return exhaustive;
    }
  }
}

function fileAccept(tab: Exclude<SourceKind, "website">) {
  switch (tab) {
    case "ppt":
      return ".pptx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation";
    case "doc":
      return ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    default: {
      const exhaustive: never = tab;
      return exhaustive;
    }
  }
}

function SourceStep({
  tab,
  onTab,
  url,
  onUrl,
  tabs,
  limits,
  tips,
  estimateTemplate,
  sampleLabel,
  urlLabel,
  fileLabel,
}: {
  tab: SourceKind;
  onTab: (tab: SourceKind) => void;
  url: string;
  onUrl: (url: string) => void;
  tabs: Record<SourceKind, string>;
  limits: Record<SourceKind, string>;
  tips: Record<SourceKind, string>;
  estimateTemplate: string;
  sampleLabel: string;
  urlLabel: string;
  fileLabel: string;
}) {
  const estimate = estimateCut(tab, tab === "website" ? 1 : 6);
  const sampleHref = sampleHrefFor(tab);

  function moveTab(current: SourceKind, key: string) {
    const index = SOURCE_KINDS.indexOf(current);
    if (key === "ArrowRight" || key === "ArrowDown") return SOURCE_KINDS[(index + 1) % SOURCE_KINDS.length];
    if (key === "ArrowLeft" || key === "ArrowUp") return SOURCE_KINDS[(index - 1 + SOURCE_KINDS.length) % SOURCE_KINDS.length];
    if (key === "Home") return SOURCE_KINDS[0];
    if (key === "End") return SOURCE_KINDS[SOURCE_KINDS.length - 1];
    return null;
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2 text-sm" role="tablist" aria-label={urlLabel}>
        {SOURCE_KINDS.map((item) => {
          const selected = item === tab;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              id={`source-tab-${item}`}
              aria-selected={selected}
              aria-controls="source-panel"
              tabIndex={selected ? 0 : -1}
              className={selected ? "rounded-full bg-[#2563EB] px-3 py-1 text-white" : "rounded-full border border-[#E2E8F0] bg-white px-3 py-1"}
              onClick={() => onTab(item)}
              onKeyDown={(event) => {
                const next = moveTab(item, event.key);
                if (!next) return;
                event.preventDefault();
                onTab(next);
                document.getElementById(`source-tab-${next}`)?.focus();
              }}
            >
              {tabs[item]}
            </button>
          );
        })}
      </div>
      <div id="source-panel" role="tabpanel" aria-labelledby={`source-tab-${tab}`}>
        <p className="mt-3 text-sm text-slate-600">
          {limits[tab]} {tips[tab]}
        </p>
        <p className="mt-1 text-sm text-slate-500">{fill(estimateTemplate, estimate)}</p>
        {sampleHref ? (
          <a className="mt-1 inline-block text-sm font-medium text-[#2563EB]" href={sampleHref}>
            {sampleLabel}
          </a>
        ) : null}
        <div className="mt-4 grid max-w-xl gap-2">
          <div className={tab === "website" ? "grid gap-2" : "hidden"}>
            <Label htmlFor="url">{urlLabel}</Label>
            <Input
              id="url"
              name={tab === "website" ? "url" : undefined}
              type="url"
              required={tab === "website"}
              value={url}
              onChange={(event) => onUrl(event.target.value)}
              placeholder="https://"
            />
          </div>
          {(["ppt", "doc"] as const).map((kind) => (
            <div key={kind} className={tab === kind ? "grid gap-2" : "hidden"}>
              <Label htmlFor={`file-${kind}`}>{fileLabel}</Label>
              <Input
                id={`file-${kind}`}
                name={tab === kind ? "file" : undefined}
                type="file"
                required={tab === kind}
                accept={fileAccept(kind)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LockMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 0 1 6 0v3H9Z"
      />
    </svg>
  );
}
