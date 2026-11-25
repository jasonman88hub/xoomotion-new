"use client";

import { useEffect, useState } from "react";

export function SourceTour({ title, body, dismiss }: { title: string; body: string; dismiss: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(window.localStorage.getItem("xoomotion-tour") !== "off");
  }, []);
  if (!open) return null;
  return (
    <aside className="mt-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-sm text-slate-700">
      <p className="font-medium text-slate-900">{title}</p>
      <p className="mt-1">{body}</p>
      <button
        type="button"
        className="mt-2 font-medium text-[#1D4ED8] underline"
        onClick={() => {
          window.localStorage.setItem("xoomotion-tour", "off");
          setOpen(false);
        }}
      >
        {dismiss}
      </button>
    </aside>
  );
}
