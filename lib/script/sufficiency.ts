import { estimateScriptSeconds } from "@/lib/duration";
import { admissionFloor } from "@/lib/long-video";
import { sourceText } from "@/lib/script/copy-type";
import type { PageOutline } from "@/lib/script/types";

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "your", "you", "are", "was", "can", "from", "into",
  "than", "then", "also", "just", "here", "there", "about", "have", "has", "been", "will", "not",
  "but", "our", "their", "its", "how", "who", "when", "where", "which", "while", "each", "one",
]);

export type SourceSufficiency = {
  enough: boolean;
  /** Longest narration these facts can support, without a repeated or invented line. */
  seconds: number;
  floor: number;
  factCount: number;
};

/** Distinct source sentences a narrator can say once. Restatements do not add time. */
export function factSheet(source: string) {
  const seen = new Set<string>();
  const facts: string[] = [];
  for (const sentence of sentencesOf(source)) {
    const key = compact(sentence).slice(0, 32);
    if (key.length < 12 || seen.has(key)) continue;
    if (facts.some((kept) => restates(kept, sentence))) continue;
    seen.add(key);
    facts.push(sentence);
  }
  return facts;
}

export function maxNarrationSeconds(source: string) {
  const facts = factSheet(source);
  if (facts.length === 0) return 0;
  return estimateScriptSeconds({
    provider: "openai",
    versions: [
      {
        title: "t",
        language: "en",
        scenes: facts.map((narration) => ({ id: "s", narration, caption: "c", zoom: false })),
        endCard: { headline: "t", url: "https://x.test", contact: "a@b.c", logoText: "X" },
      },
    ],
  });
}

/**
 * Pre-charge check. `maxSeconds` is the tier cap (60 for $9.90/$24.90, 90 for $59.90).
 * The floor is that tier's minimum spoken length.
 * A long-video target still requires a normal 60s source. The writer scales from there.
 */
export function sourceSufficiency(source: string, maxSeconds = 60): SourceSufficiency {
  const floor = admissionFloor(maxSeconds);
  const facts = factSheet(source);
  const raw = facts.length === 0 ? 0 : maxNarrationSeconds(source);
  return { enough: raw >= floor, seconds: Math.round(raw), floor, factCount: facts.length };
}

export function outlineSufficiency(outline: PageOutline, maxSeconds = 60) {
  return sourceSufficiency(sourceText(outline), maxSeconds);
}

function sentencesOf(source: string) {
  return source
    .split(/\n+|(?<=[。！？.!?])\s+/)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence.length > 12);
}

function compact(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

function tokens(value: string) {
  const found = new Set<string>();
  for (const word of value.toLowerCase().match(/[a-z]{4,}/g) ?? []) {
    if (!STOP.has(word)) found.add(word);
  }
  const han = [...value].filter((char) => /\p{Script=Han}/u.test(char)).join("");
  for (let index = 0; index < han.length - 1; index += 1) found.add(han.slice(index, index + 2));
  return found;
}

function restates(left: string, right: string) {
  const a = tokens(left);
  const b = tokens(right);
  if (a.size === 0 || b.size === 0) return false;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  const min = Math.min(a.size, b.size);
  return shared >= 4 && shared / min >= 0.55;
}
