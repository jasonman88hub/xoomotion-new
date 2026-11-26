"use client";

import { useRef, useState } from "react";
import type { MusicChoice, TrackId } from "@/lib/music";
import type { VoiceChoice } from "@/lib/voices";
import type { ConfirmCopy } from "@/lib/publish-flow";

const PREVIEW_SECONDS = 15;

export function ConfirmPair({
  locale,
  jobId,
  title,
  languageLabel,
  language,
  secondsLabel,
  narration,
  tracks,
  initialMusic,
  musicOn,
  voices,
  initialVoice,
  captionsOn,
  canGenerate,
  randomLabel,
  copy,
}: {
  locale: string;
  jobId: string;
  title: string;
  languageLabel: string;
  language: string;
  secondsLabel: string;
  narration: string;
  tracks: { id: TrackId; title: string }[];
  initialMusic: MusicChoice;
  musicOn: boolean;
  voices: { id: VoiceChoice; label: string }[];
  initialVoice: VoiceChoice;
  captionsOn: boolean;
  canGenerate: boolean;
  randomLabel: string;
  copy: ConfirmCopy;
}) {
  const [musicEnabled, setMusicEnabled] = useState(musicOn);
  const [musicId, setMusicId] = useState<MusicChoice>(initialMusic);
  const [voiceId, setVoiceId] = useState<VoiceChoice>(initialVoice);
  const [captions, setCaptions] = useState(captionsOn);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  function stop() {
    audio.current?.pause();
    setPlaying(null);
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
    player.ontimeupdate = () => {
      if (player.currentTime >= PREVIEW_SECONDS) stop();
    };
    player.onended = () => setPlaying(null);
    player.play().then(() => setPlaying(key)).catch(() => setPlaying(null));
  }

  return (
    <form action={`/api/jobs/${jobId}/render`} method="post" className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="confirm" value="1" />
      <input type="hidden" name="music" value={musicEnabled ? musicId : "none"} />
      <input type="hidden" name="voice" value={voiceId} />
      <input type="hidden" name="captions" value={captions ? "1" : ""} />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl font-semibold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">
          {languageLabel} · {secondsLabel}
        </p>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-slate-600">
        <span className="font-medium text-slate-800">{copy.narration}. </span>
        {narration}
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <fieldset className="min-w-0 overflow-hidden">
          <legend className="flex items-center gap-2 text-sm font-medium text-slate-900">
            <input type="checkbox" checked={musicEnabled} onChange={(event) => setMusicEnabled(event.target.checked)} />
            {copy.music}
          </legend>
          <div className={`mt-1 ${musicEnabled ? "" : "opacity-50"}`}>
            <Row
              selected={musicId === "random"}
              label={randomLabel}
              onSelect={() => setMusicId("random")}
            />
            {tracks.map((track) => (
              <Row
                key={track.id}
                selected={musicId === track.id}
                label={track.title}
                playing={playing === track.id}
                preview={copy.preview}
                stopLabel={copy.stop}
                onSelect={() => setMusicId(track.id)}
                onPlay={() => play(track.id, `/api/music/preview?id=${track.id}`)}
              />
            ))}
          </div>
        </fieldset>
        <fieldset className="min-w-0 overflow-hidden">
          <legend className="text-sm font-medium text-slate-900">{copy.voice}</legend>
          <div className="mt-1">
            {voices.map((voice) => (
              <Row
                key={voice.id}
                selected={voiceId === voice.id}
                label={voice.label}
                playing={playing === voice.id}
                preview={copy.preview}
                stopLabel={copy.stop}
                onSelect={() => setVoiceId(voice.id)}
                onPlay={() => play(voice.id, `/api/voices/sample?voice=${voice.id}&language=${language}`)}
              />
            ))}
          </div>
        </fieldset>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm font-medium text-slate-900">
        <input type="checkbox" checked={captions} onChange={(event) => setCaptions(event.target.checked)} />
        {copy.captions}
      </label>
      <button
        type="submit"
        disabled={!canGenerate}
        className="mt-3 h-12 w-full rounded-full bg-[#2563EB] text-sm font-semibold text-white disabled:opacity-50"
      >
        {copy.generate}
      </button>
    </form>
  );
}

function Row({
  selected,
  label,
  playing,
  preview,
  stopLabel,
  onSelect,
  onPlay,
}: {
  selected: boolean;
  label: string;
  playing?: boolean;
  preview?: string;
  stopLabel?: string;
  onSelect: () => void;
  onPlay?: () => void;
}) {
  return (
    <div className="flex h-8 w-full min-w-0 items-center gap-2">
      <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-left text-sm text-slate-800">
        <span
          className={
            selected
              ? "grid h-4 w-4 shrink-0 place-items-center rounded-full border border-[#2563EB]"
              : "h-4 w-4 shrink-0 rounded-full border border-slate-300"
          }
        >
          {selected ? <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> : null}
        </span>
        <span className="truncate">{label}</span>
      </button>
      {onPlay ? (
        <button type="button" onClick={onPlay} className="shrink-0 text-xs font-medium text-[#1D4ED8]">
          {playing ? stopLabel : `▶ ${preview}`}
        </button>
      ) : null}
    </div>
  );
}
