"use client";

import { useEffect, useId, useRef, useState } from "react";
import { localeShort, localeSwitchPath, LOCALES, nativeName, type Locale } from "@/lib/locales";

export function LanguageMenu({
  locale,
  path = "",
  label,
  tone = "light",
}: {
  locale: Locale;
  path?: string;
  label: string;
  tone?: "light" | "dark";
}) {
  const light = tone === "light";
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={
          light
            ? "grid h-11 min-w-11 place-items-center rounded-full border border-[#EEE] bg-white px-2.5 text-[13px] font-medium tracking-wide text-[#171717]"
            : "grid h-11 min-w-11 place-items-center rounded-full border border-white/30 bg-white/10 px-2.5 text-[13px] font-medium tracking-wide text-white"
        }
        aria-label={label}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <span lang={locale}>{localeShort(locale)}</span>
      </button>
      {open ? (
        <ul
          id={menuId}
          className="absolute end-0 z-40 mt-2 max-h-[70vh] w-56 overflow-auto rounded-xl border border-[#EEE] bg-white p-1 text-[15px] font-normal text-[#171717] shadow-none"
          aria-label={label}
        >
          {LOCALES.map((item) => (
            <li key={item}>
              <a
                href={localeSwitchPath(item, path)}
                hrefLang={item}
                lang={item}
                aria-current={item === locale ? "true" : undefined}
                className={
                  item === locale
                    ? "flex min-h-11 items-center rounded-lg bg-[#F5F5F5] px-3 font-medium"
                    : "flex min-h-11 items-center rounded-lg px-3 hover:bg-[#FAFAFA]"
                }
              >
                {nativeName(item)}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
