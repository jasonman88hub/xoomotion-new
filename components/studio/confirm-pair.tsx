"use client";

import { Check, Pause, Play } from "lucide-react";
import { useRef, useState } from "react";
import type { MusicChoice, MusicStyle, TrackId } from "@/lib/music";
import { mobileCopy } from "@/lib/mobile-copy";
import { isLocale } from "@/lib/locales";
import type { ConfirmCopy } from "@/lib/publish-flow";
import type { VideoLanguage } from "@/lib/script/types";
import type { VoiceChoice } from "@/lib/voices";

const PREVIEW_SECONDS = 15;

const voiceTag: Record<VoiceChoice, string> = {
  female: "女",
  male: "男",
  "young-woman": "女 · 青年",
  "young-man": "男 · 青年",
  "deep-male": "男 · 低沉",
  "mature-female": "女 · 成熟",
};

export function ConfirmPair({
  locale,
  jobId,
  title,
  languageLabel,
  secondsLabel,
  narration,
  languages,
  initialLanguage,
  tracks,
  groups,
  initialMusic,
  musicOn,
  voices,
  initialVoice,
  captionsOn,
  canGenerate,
  credits,
  randomLabel,
  thumbnail,
  copy,
}: {
  locale: string;
  jobId: string;
  title: string;
  languageLabel: string;
  secondsLabel: string;
  narration: string;
  languages: { id: VideoLanguage; label: string }[];
  initialLanguage: VideoLanguage;
  tracks: { id: TrackId; title: string; mood: MusicStyle }[];
  groups: { id: MusicStyle; label: string }[];
  initialMusic: MusicChoice;
  musicOn: boolean;
  voices: { id: VoiceChoice; label: string }[];
  initialVoice: VoiceChoice;
  captionsOn: boolean;
  canGenerate: boolean;
  credits: number;
  randomLabel: string;
  thumbnail: string | null;
  copy: ConfirmCopy;
}) {
  const [scriptText, setScriptText] = useState(narration);
  const [videoLanguage, setVideoLanguage] = useState(initialLanguage);
  const [musicEnabled, setMusicEnabled] = useState(musicOn);
  const [musicId, setMusicId] = useState<MusicChoice>(initialMusic);
  const [voiceId, setVoiceId] = useState<VoiceChoice>(initialVoice);
  const [captions, setCaptions] = useState(captionsOn);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const zh = locale.startsWith("zh");
  const show = zh ? "展开全文" : "Show full";
  const hide = zh ? "收起" : "Hide";
  const left = zh ? `剩余 ${credits} 条` : `${credits} left`;

  async function chooseLanguage(next: VideoLanguage) {
    setVideoLanguage(next);
    const response = await fetch(`/api/jobs/${jobId}/language`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ language: next }),
    });
    if (!response.ok) return;
    const body = (await response.json()) as { narration?: string };
    if (body.narration) setScriptText(body.narration);
  }

  function stop() {
    audio.current?.pause();
    setPlaying(null);
    setProgress(0);
  }

  function play(key: string, src: string) {
    if (!audio.current) audio.current = new Audio();
    const player = audio.current;
    if (playing === key) {
      stop();
      return;
    }
    player.pause();
    player.src = src;
    player.currentTime = 0;
    player.onended = () => stop();
    player.ontimeupdate = () => {
      setProgress(Math.min(1, player.currentTime / PREVIEW_SECONDS));
      if (player.currentTime >= PREVIEW_SECONDS) stop();
    };
    player.play().then(() => setPlaying(key)).catch(() => stop());
  }

  const grouped = groups
    .map((group) => ({ ...group, tracks: tracks.filter((track) => track.mood === group.id) }))
    .filter((group) => group.tracks.length > 0);

  return (
    <form action={`/api/jobs/${jobId}/render`} method="post" className="mt-4 grid items-start gap-4 pb-36 lg:grid-cols-[minmax(0,1fr)_17rem] lg:pb-0">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="confirm" value="1" />
      <input type="hidden" name="music" value={musicEnabled ? musicId : "none"} />
      <input type="hidden" name="voice" value={voiceId} />
      <input type="hidden" name="language" value={videoLanguage} />
      <input type="hidden" name="captions" value={captions ? "1" : ""} />
      <div className="grid gap-4">
        <section className="flex gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
          {thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbnail} alt="" className="h-16 w-28 shrink-0 rounded-lg bg-[#0F172A] object-cover" />
          ) : (
            <div className="h-16 w-28 shrink-0 rounded-lg bg-[#0F172A]" />
          )}
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-semibold text-slate-900">{title}</h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="rounded-full bg-[#EFF6FF] px-2.5 py-1 text-xs font-medium text-[#1D4ED8]">{languageLabel}</span>
              <span className="rounded-full bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-slate-600">{secondsLabel}</span>
            </div>
          </div>
        </section>
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{copy.narration}</p>
          <blockquote className={open ? "mt-2 border-l-2 border-[#2563EB] pl-3 text-sm leading-6 text-slate-700" : "mt-2 line-clamp-3 border-l-2 border-[#2563EB] pl-3 text-sm leading-6 text-slate-700"}>
            {scriptText}
          </blockquote>
          <button type="button" className="mt-2 text-xs font-medium text-[#1D4ED8]" onClick={() => setOpen((value) => !value)}>
            {open ? hide : show}
          </button>
        </section>
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">{zh ? "视频语言" : "Language"}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {languages.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => chooseLanguage(item.id)}
                className={
                  videoLanguage === item.id
                    ? "rounded-full border-2 border-[#2563EB] bg-[#EFF6FF] px-3 py-1.5 text-sm font-medium text-[#1D4ED8]"
                    : "rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm text-slate-700"
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">{copy.music}</h2>
            <Switch on={musicEnabled} label={copy.music} onClick={() => setMusicEnabled((value) => !value)} />
          </div>
          <p className="mt-2 text-sm text-slate-600 md:hidden">
            {musicId === "random" ? randomLabel : tracks.find((track) => track.id === musicId)?.title ?? randomLabel}
            {" · "}
            {mobileCopy(isLocale(locale) ? locale : "en").musicIncluded}
          </p>
          <div className={musicEnabled ? "mt-3 hidden gap-3 md:grid" : "mt-3 hidden gap-3 opacity-50 md:grid"}>
            <div className="grid gap-2 sm:grid-cols-2">
              <Tile
                selected={musicId === "random"}
                title={randomLabel}
                tag={zh ? "自动" : "Auto"}
                onSelect={() => setMusicId("random")}
              />
            </div>
            {grouped.map((group) => (
              <div key={group.id}>
                <p className="mb-2 text-xs font-medium text-slate-500">{group.label}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.tracks.map((track) => (
                    <Tile
                      key={track.id}
                      selected={musicId === track.id}
                      title={track.title}
                      tag={group.label}
                      playing={playing === track.id}
                      progress={playing === track.id ? progress : 0}
                      onSelect={() => setMusicId(track.id)}
                      onPlay={() => play(track.id, `/api/music/preview?id=${track.id}`)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">{copy.voice}</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {voices.map((voice) => (
              <Tile
                key={voice.id}
                selected={voiceId === voice.id}
                title={voice.label}
                tag={voiceTag[voice.id]}
                playing={playing === voice.id}
                progress={playing === voice.id ? progress : 0}
                onSelect={() => setVoiceId(voice.id)}
                onPlay={() => play(voice.id, `/api/voices/sample?voice=${voice.id}&language=${videoLanguage}`)}
              />
            ))}
          </div>
        </section>
        <section className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{copy.captions}</h2>
            <div className="mt-2 h-12 w-36 overflow-hidden rounded-md bg-[#0F172A]">
              {captions ? <div className="mt-7 flex h-5 items-center bg-[#1E3A8A] px-2 text-[10px] text-white">{copy.captions}</div> : null}
            </div>
          </div>
          <Switch on={captions} label={copy.captions} onClick={() => setCaptions((value) => !value)} />
        </section>
      </div>
      <aside className="hidden rounded-2xl border border-[#E2E8F0] bg-white p-4 lg:sticky lg:top-4 lg:block">
        <p className="text-sm text-slate-500">{left}</p>
        <button type="submit" disabled={!canGenerate} className="mt-4 h-12 w-full rounded-full bg-[#2563EB] text-sm font-semibold text-white disabled:opacity-50">
          {copy.generate}
        </button>
      </aside>
      <div
        className="fixed inset-x-0 z-20 border-t border-[#E2E8F0] bg-white px-4 pt-3 pb-3 md:bottom-0 lg:hidden"
        style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom))" }}
      >
        <p className="mb-2 text-center text-sm text-slate-500">{left}</p>
        <button type="submit" disabled={!canGenerate} className="h-14 w-full rounded-2xl bg-[#2563EB] text-base font-semibold text-white disabled:opacity-50">
          {copy.generate}
        </button>
      </div>
    </form>
  );
}

function Switch({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={on ? "relative h-6 w-11 rounded-full bg-[#2563EB]" : "relative h-6 w-11 rounded-full bg-slate-300"}
    >
      <span className={on ? "absolute top-0.5 left-5 h-5 w-5 rounded-full bg-white" : "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white"} />
    </button>
  );
}

function Tile({
  selected,
  title,
  tag,
  playing,
  progress = 0,
  onSelect,
  onPlay,
}: {
  selected: boolean;
  title: string;
  tag: string;
  playing?: boolean;
  progress?: number;
  onSelect: () => void;
  onPlay?: () => void;
}) {
  const radius = 14;
  const circ = 2 * Math.PI * radius;
  return (
    <div className={selected ? "relative flex items-center gap-3 rounded-xl border-2 border-[#2563EB] bg-[#EFF6FF] p-3" : "relative flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3"}>
      {onPlay ? (
        <button type="button" onClick={onPlay} className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-[#1D4ED8]" aria-label={title}>
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36" aria-hidden>
            <circle cx="18" cy="18" r={radius} fill="none" stroke="#BFDBFE" strokeWidth="2" />
            <circle cx="18" cy="18" r={radius} fill="none" stroke="#2563EB" strokeWidth="2" strokeDasharray={circ} strokeDashoffset={circ * (1 - progress)} />
          </svg>
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
        </button>
      ) : (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-xs font-semibold text-[#1D4ED8]">A</span>
      )}
      <button type="button" onClick={onSelect} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-medium text-slate-900">{title}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{tag}</span>
      </button>
      {selected ? <Check className="h-4 w-4 shrink-0 text-[#2563EB]" /> : null}
    </div>
  );
}
