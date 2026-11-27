"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function MobileNav({
  label,
  items,
  children,
}: {
  label: string;
  items: { href: string; label: string; active: boolean }[];
  children?: ReactNode;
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
          className="absolute end-0 z-40 mt-2 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#EEE] bg-white py-1 text-[#171717]"
          aria-label={label}
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={item.active ? "flex min-h-11 items-center bg-[#F5F5F5] px-4 text-[15px] font-medium" : "flex min-h-11 items-center px-4 text-[15px] font-normal"}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          {children ? <div className="border-t border-[#EEE] px-2 py-2">{children}</div> : null}
        </nav>
      ) : null}
    </div>
  );
}
