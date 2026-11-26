"use client";

import { useRef, useState, type MouseEvent } from "react";
import type { MusicChoice, MusicStyle, TrackId } from "@/lib/music";

export type { MusicChoice };

export type MusicTrackOption = {
  id: TrackId;
  style: MusicStyle;
  title: string;
  artist: string;
  previewPath: string;
  locked: boolean;
  lockLabel: string;
};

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

export function MusicPicker({
  tracks,
  groups,
  labels,
  upgradeHref,
  onChange,
}: {
  tracks: MusicTrackOption[];
  groups: { id: MusicStyle; label: string }[];
  upgradeHref: string;
  onChange?: (id: MusicChoice) => void;
  labels: {
    random: string;
    randomBody: string;
    play: string;
    stop: string;
    missing: string;
  };
}) {
  const [selected, setSelected] = useState<MusicChoice>("random");
  const [playing, setPlaying] = useState<string | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  function select(id: MusicChoice) {
    setSelected(id);
    onChange?.(id);
  }

  function togglePreview(event: MouseEvent, track: MusicTrackOption) {
    event.preventDefault();
    event.stopPropagation();
    if (!audio.current) audio.current = new Audio();
    const player = audio.current;
    if (playing === track.id) {
      player.pause();
      setPlaying(null);
      return;
    }
    player.src = track.previewPath;
    setMissing(null);
    player.onerror = () => {
      setPlaying(null);
      setMissing(track.id);
    };
    player.onended = () => setPlaying(null);
    player.play().then(() => setPlaying(track.id)).catch(() => {
      setPlaying(null);
      setMissing(track.id);
    });
  }

  return (
    <div className="mt-4 grid gap-4">
      <button
        type="button"
        onClick={() => select("random")}
        className={
          selected === "random"
            ? "rounded-2xl border-2 border-[#2563EB] bg-white p-4 text-left"
            : "rounded-2xl border border-[#E2E8F0] bg-white p-4 text-left"
        }
      >
        <span className="flex items-start justify-between gap-3">
          <span>
            <span className="block font-display text-xl font-semibold text-slate-900">{labels.random}</span>
            <span className="mt-1 block text-sm text-slate-600">{labels.randomBody}</span>
          </span>
          <span
            className={
              selected === "random"
                ? "mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#2563EB] text-[11px] text-white"
                : "mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[#BFDBFE]"
            }
            aria-hidden
          >
            {selected === "random" ? "✓" : ""}
          </span>
        </span>
      </button>
      {groups.map((group) => (
        <section key={group.id}>
          <h3 className="text-sm font-medium text-slate-800">{group.label}</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {tracks
              .filter((track) => track.style === group.id)
              .map((track) => {
                const on = selected === track.id;
                return (
                  <div
                    key={track.id}
                    className={
                      track.locked
                        ? "rounded-2xl border border-[#E2E8F0] bg-white p-4"
                        : on
                          ? "rounded-2xl border-2 border-[#2563EB] bg-white p-4"
                          : "rounded-2xl border border-[#E2E8F0] bg-white p-4"
                    }
                  >
                    {track.locked ? (
                      <div className="flex items-center justify-between gap-3 text-sm text-slate-400">
                        <span className="flex items-center gap-2">
                          <LockMark />
                          <span>
                            <span className="block font-display text-lg font-semibold">{track.title}</span>
                            <span className="mt-1 block text-xs">{track.artist}</span>
                          </span>
                        </span>
                        <a href={upgradeHref} className="text-xs font-medium text-[#2563EB] underline">
                          {track.lockLabel}
                        </a>
                      </div>
                    ) : (
                      <button type="button" onClick={() => select(track.id)} className="block w-full text-left">
                        <span className="flex items-start justify-between gap-3">
                          <span>
                            <span className="block font-display text-lg font-semibold text-slate-900">{track.title}</span>
                            <span className="mt-1 block text-sm text-slate-600">{track.artist}</span>
                          </span>
                          <span
                            className={
                              on
                                ? "mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#2563EB] text-[11px] text-white"
                                : "mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[#BFDBFE]"
                            }
                            aria-hidden
                          >
                            {on ? "✓" : ""}
                          </span>
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(event) => togglePreview(event, track)}
                      className="mt-4 rounded-full border border-[#BFDBFE] px-3 py-1.5 text-xs font-medium text-[#1D4ED8]"
                    >
                      {playing === track.id ? labels.stop : labels.play}
                    </button>
                    {missing === track.id ? <p className="mt-2 text-xs text-slate-500">{labels.missing}</p> : null}
                  </div>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
