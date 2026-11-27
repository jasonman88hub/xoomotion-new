import { sanitizeNarration } from "@/lib/script/coherence";

const EN_WORDS = 25;
const ZH_HAN = 40;

/** One idea per line. Long lines are split. Headlines are spoken or removed. */
export function shapeSceneLines(lines: string[], language: string) {
  const shaped: string[] = [];
  lines.forEach((raw, index) => {
    const clean = sanitizeNarration(index === 0 ? stripDanglingHook(raw, language) : raw, language);
    if (!clean) return;
    for (const piece of splitToIdeas(clean, language)) {
      const spoken = spokenLine(piece, language);
      if (spoken) shaped.push(spoken);
    }
  });
  return shaped;
}

/** The first line has no previous sentence, so "That means" cannot open it. */
function stripDanglingHook(line: string, language: string) {
  const pattern = language.startsWith("zh") ? /^(这意味着|这让)[，,\s]*/ : /^(that means|this means)\b[, ]*/i;
  const stripped = line.replace(pattern, "").trim();
  if (stripped === line.trim() || stripped.length < 12) return line;
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

/**
 * After two writer retries, remove the line or clause the validator named.
 * The fit step can add unused facts if the cut is then short.
 */
export function salvageNarration(lines: string[], problems: string[]) {
  const next = lines.map((line) => line);
  const drop = new Set<number>();
  for (const problem of problems) {
    const match = problem.match(/Line (\d+)/);
    if (!match) continue;
    const index = Number(match[1]) - 1;
    if (index < 0 || index >= next.length || drop.has(index)) continue;
    const quoted = problem.match(/\("([^"]+)"\)/)?.[1];
    if (quoted && next[index]?.includes(quoted)) {
      const removed = next[index]
        .replace(quoted, "")
        .replace(/\s{2,}/g, " ")
        .replace(/^[,，;；\s]+|[,，;；\s]+$/g, "")
        .trim();
      if (removed.length > 12) {
        next[index] = removed;
        continue;
      }
    }
    drop.add(index);
  }
  return next.filter((line, index) => !drop.has(index) && line.trim().length > 0);
}

function splitToIdeas(line: string, language: string): string[] {
  if (!tooLong(line, language)) return [line];
  const parts = clauseParts(line, language);
  if (parts.length <= 1) return [line];
  return parts.flatMap((part) => splitToIdeas(part, language));
}

function clauseParts(line: string, language: string) {
  if (language.startsWith("zh") || language === "ja" || language === "ko") {
    const marked = line.replace(/([。！？；，])/g, "$1\n");
    return marked.split("\n").map((part) => part.trim()).filter((part) => part.length > 0);
  }
  const marked = line
    .replace(/;\s+/g, ";\n")
    .replace(/\.\s+/g, ".\n")
    .replace(/,\s+(?=and\b|which\b)/gi, ",\n");
  const parts = marked.split("\n").map((part) => part.trim()).filter((part) => part.length > 0);
  if (parts.length > 1) return parts;
  if (line.includes(", ")) return line.split(/,\s+/).map((part) => part.trim()).filter((part) => part.length > 0);
  return parts;
}

function tooLong(line: string, language: string) {
  if (language.startsWith("zh") || language === "ja" || language === "ko") return hanCount(line) > ZH_HAN;
  return line.split(/\s+/).filter(Boolean).length > EN_WORDS;
}

function spokenLine(line: string, language: string) {
  const text = line.replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (!isHeadline(text)) return finish(text, language);
  if (/dot com/i.test(text) && /learn more about|请访问|了解|see\b/i.test(text)) return finish(text, language);
  return "";
}

function finish(line: string, language: string) {
  if (language.startsWith("zh") || language === "ja" || language === "ko") {
    return /[。！？]$/.test(line) ? line : `${line.replace(/[，,;；]+$/g, "")}。`;
  }
  const body = line.replace(/[,;]+$/g, "");
  return /[.!?]$/.test(body) ? body : `${body}.`;
}

function isHeadline(line: string) {
  const bare = line.replace(/[.!?。！？]+$/g, "").trim();
  if (bare.includes("|")) return true;
  const han = [...bare].filter((char) => /\p{Script=Han}/u.test(char)).length;
  if (han >= 8) return false;
  const words = bare.split(/\s+/).filter(Boolean);
  if (words.length > 6 || words.length === 0) return false;
  return !/\b(is|are|was|were|be|has|have|had|can|will|do|does|did|won|measures|end|ends|need|needs|recommends|see|learn)\b/i.test(bare);
}

function hanCount(line: string) {
  return [...line].filter((char) => /\p{Script=Han}/u.test(char)).length;
}
