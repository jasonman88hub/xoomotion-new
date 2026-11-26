import { readEnv } from "@/lib/env";

export type BrandPronunciation = {
  /** Brand spelling without a scheme or a dot suffix. Compared case-insensitively. */
  brand: string;
  /** Spoken form of the name. Domains add "dot" between labels. */
  spoken: string;
};

/** Longer brands first so XOOMOTION wins over a generic XOO split. */
export const defaultBrandPronunciations: BrandPronunciation[] = [
  { brand: "XOOMOTION", spoken: "Zoo Motion" },
  { brand: "XOOCITY", spoken: "Zoo City" },
  { brand: "XOOTOUR", spoken: "Zoo Tour" },
  { brand: "XOOBAY", spoken: "Zoo Bay" },
  { brand: "XOOER", spoken: "Zoo-er" },
];

const token = /(?<![\p{L}\p{N}_])((?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}|xoo[\p{L}\p{N}]+)(?![\p{L}\p{N}_])/giu;

export function brandPronunciations(extra: BrandPronunciation[] = []): BrandPronunciation[] {
  return [...extra, ...pronunciationsFromEnv(), ...defaultBrandPronunciations];
}

/** Spoken text for TTS. Captions and stored scripts keep the original spelling. */
export function speakForTts(text: string, extra: BrandPronunciation[] = []): string {
  const rules = brandPronunciations(extra);
  return text.replace(token, (match) => (match.includes(".") ? speakDomain(match, rules) : speakBrand(match, rules) ?? match));
}

export function speakBrand(word: string, rules: BrandPronunciation[]): string | null {
  const key = word.toLowerCase();
  const hit = rules.find((rule) => rule.brand.toLowerCase() === key);
  if (hit) return hit.spoken;
  const generic = /^xoo([\p{L}\p{N}]+)$/iu.exec(word);
  if (!generic?.[1]) return null;
  const rest = generic[1].toLowerCase();
  return `Zoo ${rest.charAt(0).toUpperCase()}${rest.slice(1)}`;
}

function speakDomain(host: string, rules: BrandPronunciation[]) {
  const labels = host.split(".").filter(Boolean);
  const body = labels[0]?.toLowerCase() === "www" ? labels.slice(1) : labels;
  return body.map((label) => speakBrand(label, rules) ?? label).join(" dot ");
}

function pronunciationsFromEnv(): BrandPronunciation[] {
  const raw = readEnv("BRAND_PRONUNCIATIONS");
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRule);
  } catch {
    return [];
  }
}

function isRule(value: unknown): value is BrandPronunciation {
  if (!value || typeof value !== "object") return false;
  const rule = value as { brand?: unknown; spoken?: unknown };
  return typeof rule.brand === "string" && rule.brand.length > 0 && typeof rule.spoken === "string" && rule.spoken.length > 0;
}
