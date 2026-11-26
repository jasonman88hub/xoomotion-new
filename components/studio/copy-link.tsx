"use client";

import { useState } from "react";

export function CopyLink({ url, label, copied }: { url: string; label: string; copied: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="rounded-full border border-[#BFDBFE] bg-white px-5 py-3 text-sm font-semibold text-[#1D4ED8]"
      onClick={() => {
        void navigator.clipboard.writeText(url).then(() => setDone(true));
      }}
    >
      {done ? copied : label}
    </button>
  );
}
