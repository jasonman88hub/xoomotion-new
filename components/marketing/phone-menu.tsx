"use client";

import { useEffect, useId, useRef, useState } from "react";

export function PhoneMenu({
  label,
  links,
}: {
  label: string;
  links: readonly (readonly [string, string])[];
}) {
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
    <div ref={root} className="relative md:hidden">
      <button
        type="button"
        className="grid h-11 w-11 place-items-center rounded-full border border-[#EEE] bg-white text-[#171717]"
        aria-label={label}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
          </svg>
        )}
      </button>
      {open ? (
        <nav
          id={menuId}
          className="absolute end-0 z-40 mt-2 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#EEE] bg-white py-1"
          aria-label={label}
        >
          {links.map(([href, text]) => (
            <a key={href} href={href} className="flex min-h-11 items-center px-4 text-[15px] font-normal text-[#171717]" onClick={() => setOpen(false)}>
              {text}
            </a>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
