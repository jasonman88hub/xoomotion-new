"use client";

import Image from "next/image";
import { useState } from "react";
import { mobileCopy } from "@/lib/mobile-copy";
import { publishCopy } from "@/lib/publish-flow";
import type { Locale } from "@/lib/locales";
import type { MusicChoice } from "@/lib/music";
import type { NarrationStyle, VideoLanguage } from "@/lib/script/types";
import { videoLanguages } from "@/lib/script/types";
import { languageAllowed, type LanguageAccess } from "@/lib/tiers";
import type { SourceKind } from "@/lib/sources/kind";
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

export function MobileWizard({
  locale,
  initialTab,
  url,
  tier,
  costLine,
  stylesLocked,
  fourVoices,
  languageAccess,
  frames,
  tabs,
  limits,
  tips,
  urlLabel,
  fileLabel,
  languageNames,
  voiceNames,
  styleNames,
  styleBodies,
  musicName,
  languageHint,
  upgrade,
  upgradeHref,
  lengthLong,
  longMinutes = [],
  initialStep = 0,
  preview = false,
}: {
  locale: Locale;
  initialTab: SourceKind;
  url: string;
  tier: "pack1" | "pack3" | "pack6";
  costLine: string;
  stylesLocked: boolean;
  fourVoices: boolean;
  languageAccess: LanguageAccess;
  frames: Record<NarrationStyle, string>;
  tabs: Record<SourceKind, string>;
  limits: Record<SourceKind, string>;
  tips: Record<SourceKind, string>;
  urlLabel: string;
  fileLabel: string;
  languageNames: Record<VideoLanguage, string>;
  voiceNames: Record<(typeof voiceLabelKey)[VoiceChoice], string>;
  styleNames: Record<NarrationStyle, string>;
  styleBodies: Record<NarrationStyle, string>;
  musicName: string;
  languageHint: string;
  upgrade: string;
  upgradeHref: string;
  lengthLong: boolean;
  longMinutes?: number[];
  initialStep?: 0 | 1 | 2 | 3;
  preview?: boolean;
}) {
  const ui = mobileCopy(locale);
  const flow = publishCopy(locale);
  const voices = fourVoices ? extendedVoices : pack1Voices;
  const [step, setStep] = useState<number>(initialStep);
  const [tab, setTab] = useState<SourceKind>(initialTab);
  const [style, setStyle] = useState<NarrationStyle>("professional");
  const [voice, setVoice] = useState<VoiceChoice>(voices[0]);
  const [language, setLanguage] = useState<VideoLanguage>(languageAllowed(locale, languageAccess) ? locale : "en");
  const [aspect, setAspect] = useState<"16:9" | "9:16">("16:9");
  const [sourceUrl, setSourceUrl] = useState(url);
  const [fileName, setFileName] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const musicId: MusicChoice = "random";
  const stepNames = [ui.source, ui.style, ui.voice, ui.confirm];

  function next() {
    if (step === 0) {
      const ok = tab === "website" ? /^https?:\/\//i.test(sourceUrl.trim()) : fileName.length > 0;
      if (!ok) {
        setBlocked(true);
        return;
      }
    }
    setBlocked(false);
    setStep((value) => Math.min(3, value + 1));
  }

  return (
    <form
      id="mobile-create"
      action={preview ? undefined : "/api/jobs"}
      method="post"
      encType="multipart/form-data"
      className="grid gap-3 pb-36"
      onSubmit={(event) => {
        if (preview || step < 3) {
          event.preventDefault();
          return;
        }
        setSubmitting(true);
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="sourceType" value={tab} />
      <input type="hidden" name="music" value={musicId} />
      <input type="hidden" name="languages" value={language} />
      <input type="hidden" name="style" value={style} />
      <input type="hidden" name="aspect" value={tier === "pack1" ? aspect : "both"} />
      <input type="hidden" name="voice" value={voice} />
      <div className="flex gap-1.5" aria-hidden>
        {stepNames.map((name, index) => (
          <i key={name} className={index <= step ? "h-1 flex-1 rounded-full bg-[#2563EB]" : "h-1 flex-1 rounded-full bg-[#DBE7FB]"} />
        ))}
      </div>
      <div className="flex items-center gap-2">
        {step > 0 ? (
          <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} className="min-h-11 rounded-full px-3 text-sm font-semibold text-[#1D4ED8]">
            {ui.back}
          </button>
        ) : null}
        <p className="text-sm font-semibold text-[#1D4ED8]">
          {step + 1} / 4 · {stepNames[step]}
        </p>
      </div>

      <section className={step === 0 ? "grid gap-3" : "pointer-events-none grid h-0 gap-3 overflow-hidden opacity-0"}>
        {(["website", "ppt", "doc"] as const).map((item) => {
          const on = tab === item;
          return (
            <div
              key={item}
              className={
                on
                  ? "rounded-2xl border-2 border-[#2563EB] bg-white p-4 text-left"
                  : "rounded-2xl border border-[#BFDBFE] bg-white p-4 text-left"
              }
            >
              <button type="button" onClick={() => { setTab(item); setBlocked(false); }} className="block w-full text-left">
                <span className="block text-base font-semibold text-slate-900">{tabs[item]}</span>
                <span className="mt-1 block text-sm leading-5 text-slate-600">{limits[item]}</span>
              </button>
              {on && item === "website" ? (
                <input
                  className="mt-3 h-12 w-full rounded-xl border border-[#E2E8F0] bg-[#F7FAFF] px-3 text-base"
                  name="url"
                  type="url"
                  inputMode="url"
                  aria-label={urlLabel}
                  value={sourceUrl}
                  placeholder="https://"
                  onChange={(event) => { setSourceUrl(event.target.value); setBlocked(false); }}
                  onClick={(event) => event.stopPropagation()}
                />
              ) : null}
              {on && item !== "website" ? (
                <input
                  className="mt-3 block w-full text-sm"
                  name="file"
                  type="file"
                  aria-label={fileLabel}
                  accept={
                    item === "ppt"
                      ? ".pptx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                      : ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  }
                  onChange={(event) => { setFileName(event.target.files?.[0]?.name ?? ""); setBlocked(false); }}
                  onClick={(event) => event.stopPropagation()}
                />
              ) : null}
            </div>
          );
        })}
        <p className="text-sm leading-6 text-slate-600">{tips[tab]}</p>
      </section>

      <section className={step === 1 ? "grid gap-3" : "hidden"}>
        {styles.map((id) => {
          const locked = stylesLocked && id !== "professional";
          const on = style === id;
          return (
            <button
              key={id}
              type="button"
              disabled={locked}
              onClick={() => setStyle(id)}
              className={
                locked
                  ? "flex items-center gap-3 rounded-2xl border border-[#E2E8F0] bg-slate-50 p-3 text-left text-slate-400"
                  : on
                    ? "flex items-center gap-3 rounded-2xl border-2 border-[#2563EB] bg-white p-3 text-left"
                    : "flex items-center gap-3 rounded-2xl border border-[#BFDBFE] bg-white p-3 text-left"
              }
            >
              <Image src={frames[id]} alt="" width={128} height={72} className="h-14 w-24 shrink-0 rounded-lg object-cover" />
              <span>
                <span className="block text-base font-semibold">{styleNames[id]}</span>
                <span className="mt-0.5 block text-sm text-slate-600">{styleBodies[id]}</span>
                {locked ? <span className="mt-1 block text-xs text-[#2563EB]">{upgrade}</span> : null}
              </span>
            </button>
          );
        })}
        {stylesLocked ? (
          <a href={upgradeHref} className="text-sm font-semibold text-[#2563EB]">
            {upgrade}
          </a>
        ) : null}
        <article className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">{ui.lengthTitle}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-700">{lengthLong ? ui.lengthBandLong : ui.lengthBand}</p>
          <div className="mt-3">
            <LengthChoice locale={locale} minutes={longMinutes} />
          </div>
          <p className="mt-1 text-sm leading-6 text-slate-600">{ui.lengthNote}</p>
          {tier === "pack1" ? (
            <fieldset className="mt-3 grid gap-2 text-sm">
              <legend className="font-medium text-slate-800">16:9 / 9:16</legend>
              {(["16:9", "9:16"] as const).map((value) => (
                <label key={value} className="flex min-h-11 items-center gap-2">
                  <input type="radio" checked={aspect === value} onChange={() => setAspect(value)} />
                  {value}
                </label>
              ))}
            </fieldset>
          ) : null}
        </article>
      </section>

      <section className={step === 2 ? "grid gap-3" : "hidden"}>
        <div className="grid grid-cols-2 gap-2">
          {voices.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setVoice(value)}
              className={
                voice === value
                  ? "min-h-16 rounded-2xl border-2 border-[#2563EB] bg-white p-3 text-left text-sm font-semibold"
                  : "min-h-16 rounded-2xl border border-[#BFDBFE] bg-white p-3 text-left text-sm font-semibold"
              }
            >
              {voiceNames[voiceLabelKey[value]]}
            </button>
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          {videoLanguages.filter((value) => languageAllowed(value, languageAccess)).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setLanguage(value)}
              className="flex min-h-12 w-full items-center justify-between border-t border-[#F1F5F9] px-3 text-left text-base font-medium first:border-t-0"
            >
              {languageNames[value]}
              {language === value ? <span className="text-[#2563EB]">✓</span> : null}
            </button>
          ))}
          {videoLanguages.some((value) => !languageAllowed(value, languageAccess)) ? (
            <a href={upgradeHref} className="flex min-h-12 items-center justify-between gap-3 border-t border-[#F1F5F9] px-3 text-sm text-slate-500">
              <span>
                {videoLanguages
                  .filter((value) => !languageAllowed(value, languageAccess))
                  .map((value) => languageNames[value])
                  .join(", ")}
              </span>
              <span className="shrink-0 font-semibold text-[#2563EB]">{upgrade}</span>
            </a>
          ) : null}
        </div>
        <p className="text-sm leading-6 text-slate-600">{languageHint}</p>
      </section>

      <section className={step === 3 ? "grid gap-3" : "hidden"}>
        <article className="rounded-2xl border border-[#E2E8F0] bg-white px-4">
          {(
            [
              [ui.source, tab === "website" ? sourceUrl.replace(/^https?:\/\//, "") || tabs.website : fileName || tabs[tab]],
              [ui.style, styleNames[style]],
              [ui.lengthTitle, lengthLong ? ui.lengthBandLong : ui.lengthBand],
              [ui.voice, `${languageNames[language]} · ${voiceNames[voiceLabelKey[voice]]}`],
              [musicName, ui.musicIncluded],
            ] as const
          ).map(([label, value]) => (
            <p key={label} className="flex justify-between gap-3 border-b border-[#F1F5F9] py-3 text-sm last:border-b-0">
              <span className="text-slate-500">{label}</span>
              <span className="text-right font-medium text-slate-900">{value}</span>
            </p>
          ))}
        </article>
        <p className="text-sm leading-6 text-slate-600">{costLine}</p>
        <p className="text-sm leading-6 text-slate-600">{flow.defaults}</p>
      </section>

      {blocked ? <p className="text-sm text-rose-700">{tab === "website" ? urlLabel : limits[tab]}</p> : null}

      <div className="fixed inset-x-0 z-20 border-t border-[#E2E8F0] bg-white px-4 pt-3 pb-3" style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom))" }}>
        {step < 3 ? (
          <button type="button" onClick={next} className="h-14 w-full rounded-2xl bg-[#2563EB] text-base font-semibold text-white">
            {ui.continue}
          </button>
        ) : (
          <div className="grid gap-1">
            <button type="submit" disabled={submitting} className="h-14 w-full rounded-2xl bg-[#2563EB] text-base font-semibold text-white disabled:opacity-60">
              {submitting ? ui.working : flow.generate}
            </button>
            <button type="submit" disabled={submitting} className="h-11 w-full text-sm font-semibold text-[#1D4ED8] disabled:opacity-60">
              {flow.edit}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
