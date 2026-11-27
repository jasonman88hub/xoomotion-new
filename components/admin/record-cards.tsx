import type { ReactNode } from "react";

export function RecordCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function FactGrid({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-baseline">
      {rows.map((row) => (
        <div key={row.label} className="contents">
          <dt className="text-sm text-slate-500">{row.label}</dt>
          <dd className="min-w-0 text-sm break-words text-slate-900">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-medium text-[#1E40AF]">
      {children}
    </span>
  );
}

export function StatusBadge({ tone, children }: { tone: "new" | "ok" | "muted" | "bad"; children: ReactNode }) {
  const toneClass =
    tone === "ok"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : tone === "bad"
        ? "border-rose-200 bg-rose-50 text-rose-700"
        : tone === "muted"
          ? "border-slate-200 bg-slate-100 text-slate-600"
          : "border-amber-200 bg-amber-50 text-amber-800";
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${toneClass}`}>{children}</span>;
}

export function recordStamp(date: Date, locale: string) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    numberingSystem: "latn",
  }).format(date);
}

export const emptyMark = "—";
