"use client";

import { useState } from "react";
import { mobileCopy } from "@/lib/mobile-copy";
import type { Locale } from "@/lib/locales";

const STORAGE_KEY = "xoomotion-add-home";

export function AddToHome({ locale, force = false }: { locale: Locale; force?: boolean }) {
  const copy = mobileCopy(locale);
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <section className="mt-4 rounded-2xl border border-[#BFDBFE] bg-white p-4 md:hidden">
      {force ? null : (
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})==="1"||matchMedia("(display-mode: standalone)").matches){document.currentScript.closest("section").remove()}}catch(e){}})()`,
          }}
        />
      )}
      <h2 className="font-display text-lg font-semibold text-slate-900">{copy.addHome}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">{copy.addHomeBody}</p>
      <button
        type="button"
        className="mt-3 text-sm font-semibold text-[#1D4ED8]"
        onClick={() => {
          window.localStorage.setItem(STORAGE_KEY, "1");
          setOpen(false);
        }}
      >
        {copy.dismiss}
      </button>
    </section>
  );
}
