import { sourceKind, type SourceKind } from "@/lib/sources/kind";

const mark: Record<SourceKind, string> = {
  website: "W",
  ppt: "P",
  doc: "D",
};

export function SourceMark({
  source,
  label,
}: {
  source: { sourceType?: string | null; sourceFile?: string | null; sourceUrl?: string | null };
  label: string;
}) {
  const kind = sourceKind(source);
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-xs font-medium text-[#1D4ED8]" title={label}>
      <span aria-hidden="true">{mark[kind]}</span>
      {label}
    </span>
  );
}
