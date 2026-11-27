"use client";

import { useState } from "react";

export function JobThumb({ src, label }: { src: string | null; label: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="grid aspect-video w-full place-items-center text-xs font-semibold tracking-[0.16em] text-[#2563EB] uppercase">
        {label}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="aspect-video w-full object-cover" onError={() => setFailed(true)} />
  );
}
