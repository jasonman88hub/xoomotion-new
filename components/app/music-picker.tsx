"use client";

import { useRef, useState, type MouseEvent } from "react";
import type { MusicId } from "@/lib/music";

const order: MusicId[] = ["tech", "warm", "corporate", "none"];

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
  labels,
  previews,
  locked = false,
  upgradeHref,
  onChange,
  bare = false,
}: {
  locked?: boolean;
  upgradeHref: string;
  onChange?: (id: MusicId) => void;
  bare?: boolean;
  labels: {
    title: string;
    intro: string;
    names: Record<MusicId, string>;
    bodies: Record<MusicId, string>;
    play: string;
    stop: string;
    missing: string;
    upgrade: string;
  };
  previews: Record<Exclude<MusicId, "none">, string>;
}) {
  const [selected, setSelected] = useState<MusicId>("tech");
  const [playing, setPlaying] = useState<string | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  function select(id: MusicId) {
    if (locked) return;
    setSelected(id);
    onChange?.(id);
    document.querySelectorAll<HTMLInputElement>('input[name="music"]').forEach((input) => {
      input.value = id;
    });
  }

  function togglePreview(event: MouseEvent, id: Exclude<MusicId, "none">) {
    event.preventDefault();
    event.stopPropagation();
    const src = previews[id];
    if (!audio.current) audio.current = new Audio();
    const player = audio.current;
    if (playing === id) {
      player.pause();
      setPlaying(null);
      return;
    }
    player.src = src;
    setMissing(null);
    player.onerror = () => {
      setPlaying(null);
      setMissing(id);
    };
    player.onended = () => setPlaying(null);
    player.play().then(() => setPlaying(id)).catch(() => {
      setPlaying(null);
      setMissing(id);
    });
  }

  return (
    <section className={bare ? "mt-4" : "mt-8"}>
      {bare ? null : <h2 className="font-display text-2xl font-semibold text-slate-900">{labels.title}</h2>}
      {bare ? null : <p className="mt-2 max-w-3xl text-sm text-slate-600">{labels.intro}</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {order.map((id) => {
          const on = selected === id;
          return (
            <div
              key={id}
              className={
                locked && !on
                  ? "rounded-2xl border border-[#E2E8F0] bg-white p-4 opacity-60"
                  : on
                    ? "rounded-2xl border-2 border-[#2563EB] bg-white p-4"
                    : "rounded-2xl border border-[#E2E8F0] bg-white p-4"
              }
            >
              <button type="button" disabled={locked} onClick={() => select(id)} className="block w-full text-left disabled:cursor-not-allowed">
                <span className="flex items-start justify-between gap-3">
                  <span>
                    <span className="block font-display text-xl font-semibold text-slate-900">{labels.names[id]}</span>
                    <span className="mt-1 block text-sm text-slate-600">{labels.bodies[id]}</span>
                  </span>
                  <span
                    className={
                      locked && !on
                        ? "mt-1 text-[#1D4ED8]"
                        : on
                          ? "mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#2563EB] text-[11px] text-white"
                          : "mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[#BFDBFE]"
                    }
                    aria-hidden
                    title={locked && !on ? labels.upgrade : undefined}
                  >
                    {locked && !on ? <LockMark /> : on ? "✓" : ""}
                  </span>
                </span>
              </button>
              {id === "none" ? null : (
                <button
                  type="button"
                  onClick={(event) => togglePreview(event, id)}
                  className="mt-4 rounded-full border border-[#BFDBFE] px-3 py-1.5 text-xs font-medium text-[#1D4ED8]"
                >
                  {playing === id ? labels.stop : labels.play}
                </button>
              )}
              {locked && !on ? (
                <a href={upgradeHref} title={labels.upgrade} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] underline">
                  <LockMark />
                  {labels.upgrade}
                </a>
              ) : null}
              {missing === id ? <p className="mt-2 text-xs text-slate-500">{labels.missing}</p> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
