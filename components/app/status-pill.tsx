export function StatusPill({ status, label }: { status: string; label: string }) {
  const tone =
    status === "done"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : status === "failed"
        ? "border-rose-200 bg-rose-50 text-rose-700"
        : status === "script_ready"
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : status === "queued" || status === "rendering" || status === "choosing"
            ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
            : "border-slate-200 bg-slate-50 text-slate-600";
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${tone}`}>{label}</span>;
}
