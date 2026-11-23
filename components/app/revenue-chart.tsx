import { formatMoney } from "@/lib/pricing";

export function RevenueChart({
  series,
  title,
  hint,
}: {
  series: { label: string; amount: number }[];
  title: string;
  hint: string;
}) {
  const peak = Math.max(...series.map((day) => day.amount), 1);
  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{hint}</p>
        </div>
        <p className="text-sm text-slate-500">{formatMoney(peak)}</p>
      </div>
      <div className="mt-6 flex h-40 items-end gap-1.5 sm:gap-2">
        {series.map((day, index) => (
          <div key={`${day.label}-${index}`} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2">
            <div
              className="w-full rounded-t-md bg-[#2563EB]"
              style={{ height: `${Math.max(day.amount > 0 ? 8 : 2, (day.amount / peak) * 100)}%` }}
            />
            <span className="text-center text-[10px] text-slate-400">{day.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
