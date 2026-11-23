"use client";

import { useEffect, useRef } from "react";

export function DemoPlayer({
  src,
  poster,
  label,
  caption,
  orientation,
}: {
  src: string;
  poster: string;
  label: string;
  caption: string;
  orientation: "landscape" | "portrait";
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          void node.play().catch(() => undefined);
        } else {
          node.pause();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <figure
      className={
        orientation === "portrait"
          ? "mx-auto w-full max-w-[280px] overflow-hidden rounded-[28px] border border-[#D6E2F5] bg-white"
          : "overflow-hidden rounded-[28px] border border-[#D6E2F5] bg-white"
      }
    >
      <video
        ref={ref}
        className={
          orientation === "portrait"
            ? "aspect-[9/16] w-full bg-[#020617] object-cover"
            : "aspect-video w-full bg-[#020617] object-cover"
        }
        poster={poster}
        src={src}
        muted
        playsInline
        loop
        controls
        preload="none"
        aria-label={label}
      />
      <figcaption className="space-y-1 bg-white px-4 py-3">
        <p className="text-sm font-semibold text-[#0B1B3F]">{label}</p>
        <p className="text-xs text-[#3D5278]">{caption}</p>
      </figcaption>
    </figure>
  );
}
