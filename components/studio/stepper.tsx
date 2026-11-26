import { stepIndex } from "@/lib/sources/stepper";

export function Stepper({ labels, status }: { labels: string[]; status: string | null }) {
  const current = stepIndex(status);
  return (
    <ol className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(labels.length, 1)}, minmax(0, 1fr))` }}>
      {labels.map((label, index) => (
        <li
          key={label}
          className={
            index === current
              ? "rounded-xl border border-[#2563EB] bg-[#EFF6FF] px-2 py-2 text-xs font-medium text-[#1D4ED8]"
              : index < current
                ? "rounded-xl border border-[#BFDBFE] bg-white px-2 py-2 text-xs text-slate-700"
                : "rounded-xl border border-[#E2E8F0] bg-white px-2 py-2 text-xs text-slate-400"
          }
        >
          <span className="mr-1">{index + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}
