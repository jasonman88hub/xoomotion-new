export const SOURCE_KINDS = ["website", "ppt", "doc"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

type SourceRef = {
  sourceType?: string | null;
  sourceFile?: string | null;
  sourceUrl?: string | null;
};

/** website | ppt | doc from the existing sourceType and the stored file name. */
export function sourceKind(input: string | SourceRef | null | undefined): SourceKind {
  if (!input) return "website";
  if (typeof input === "string") return kindFrom(input, input);
  return kindFrom(input.sourceType ?? "", `${input.sourceFile ?? ""} ${input.sourceUrl ?? ""}`);
}

export function isSourceKind(value: string): value is SourceKind {
  return (SOURCE_KINDS as readonly string[]).includes(value);
}

function kindFrom(sourceType: string, name: string) {
  const lower = name.toLowerCase();
  if (lower.includes(".docx") || sourceType === "doc") return "doc" as const;
  if (sourceType === "url" || sourceType === "website") return "website" as const;
  return "ppt" as const;
}
