import { Check } from "lucide-react";
import { stepIndex } from "@/lib/sources/stepper";

export function Stepper({ labels, status }: { labels: string[]; status: string | null }) {
  const current = stepIndex(status);
  return (
    <ol className="mt-4 flex items-center">
      {labels.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={label} className="flex min-w-0 flex-1 items-center">
            <span
              className={
                active
                  ? "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#2563EB] text-sm font-semibold text-white"
                  : done
                    ? "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#1D4ED8] text-white"
                    : "grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#E2E8F0] bg-white text-sm font-medium text-slate-400"
              }
            >
              {done ? <Check className="h-4 w-4" strokeWidth={2.5} /> : index + 1}
            </span>
            <span className={active ? "ml-2 truncate text-sm font-medium text-slate-900" : "ml-2 truncate text-sm text-slate-500"}>
              {label}
            </span>
            {index < labels.length - 1 ? (
              <span className={done ? "mx-3 h-px min-w-4 flex-1 bg-[#2563EB]" : "mx-3 h-px min-w-4 flex-1 bg-[#E2E8F0]"} />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
