"use client";

import { useState } from "react";

export function CopyEmailButton({ email, label, copied }: { email: string; label: string; copied: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex h-9 items-center rounded-full border border-[#E2E8F0] bg-white px-3 text-sm text-slate-700 shadow-sm"
      onClick={() => {
        void navigator.clipboard.writeText(email).then(() => {
          setDone(true);
          window.setTimeout(() => setDone(false), 1600);
        });
      }}
    >
      {done ? copied : label}
    </button>
  );
}
