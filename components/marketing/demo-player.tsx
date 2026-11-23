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
          ? "mx-auto w-full max-w-[280px] overflow-hidden rounded-[28px] border border-[#93C5FD] bg-white shadow-[0_0_0_1px_rgba(37,99,235,0.25),0_24px_60px_rgba(37,99,235,0.18)]"
          : "overflow-hidden rounded-[28px] border border-[#93C5FD] bg-white shadow-[0_0_0_1px_rgba(37,99,235,0.25),0_24px_60px_rgba(37,99,235,0.18)]"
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
      <figcaption className="space-y-1 px-4 py-3">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted-foreground">{caption}</p>
      </figcaption>
    </figure>
  );
}
