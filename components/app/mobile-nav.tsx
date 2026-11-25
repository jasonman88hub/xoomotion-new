"use client";

import { useState, type ReactNode } from "react";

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
  return (
    <div className="md:hidden">
      <button
        type="button"
        className="rounded-full border border-[#BFDBFE] px-3 py-1.5 text-sm font-medium text-[#1E3A8A]"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {label}
      </button>
      {open ? (
        <nav className="absolute left-0 right-0 top-full z-30 border-b border-[#1E40AF] bg-[#1E3A8A] px-4 py-3 text-white">
          {items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={item.active ? "block rounded-xl bg-white/15 px-3 py-2 text-sm" : "block rounded-xl px-3 py-2 text-sm text-white/80"}
            >
              {item.label}
            </a>
          ))}
          {children ? <div className="mt-3 border-t border-white/15 pt-3">{children}</div> : null}
        </nav>
      ) : null}
    </div>
  );
}
