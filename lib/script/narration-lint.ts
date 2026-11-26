const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "its", "into", "than", "then",
  "also", "just", "here", "there", "about", "have", "has", "been", "will", "can", "not", "but", "our", "their",
]);

const bannedPrefix =
  /^(in context\b|就背景来说|the problem this solves|in practice\b|for the people involved|the benefit is that|as a concrete step|to recap\b|再记一次|remember\b)/i;

const cliches = [
  /in today'?s/i,
  /digital age/i,
  /digital landscape/i,
  /fast-paced/i,
  /modern world/i,
  /ever wondered/i,
  /帮助品牌优先解决/,
  /优先解决关键问题/,
  /优先解决问题/,
  /竞争激烈的市场/,
  /答案时代已经来临/,
];

export type NarrationLint = { duplicates: string[]; cliches: string[] };

/** Reject copied lines, shared openers, and empty clichés. The last line may echo the core message once. */
export function lintNarration(lines: string[], coreMessage = ""): NarrationLint {
  const duplicates: string[] = [];
  const clicheNotes: string[] = [];
  const openers = new Map<string, number>();
  lines.forEach((line, index) => {
    const prefix = opener(line);
    if (prefix) {
      const earlier = openers.get(prefix);
      if (earlier !== undefined) {
        duplicates.push(`Lines ${earlier + 1} and ${index + 1} share the opener "${prefix}".`);
      } else {
        openers.set(prefix, index);
      }
    }
    if (bannedPrefix.test(line.trim())) {
      duplicates.push(`Line ${index + 1} uses a repeated filler opener: "${clip(line)}".`);
    }
    for (const pattern of cliches) {
      if (pattern.test(line)) {
        clicheNotes.push(`Line ${index + 1} is a cliché (${pattern.source}): "${clip(line)}".`);
        break;
      }
    }
  });
  for (let left = 0; left < lines.length; left += 1) {
    for (let right = left + 1; right < lines.length; right += 1) {
      const score = tokenOverlap(lines[left] ?? "", lines[right] ?? "");
      if (score <= 0.7) continue;
      const last = right === lines.length - 1;
      const echoesCore = last && coreMessage && tokenOverlap(lines[right] ?? "", coreMessage) > 0.7;
      if (echoesCore && tokenOverlap(lines[left] ?? "", coreMessage) <= 0.7) continue;
      duplicates.push(`Lines ${left + 1} and ${right + 1} overlap ${(score * 100).toFixed(0)}%. Rewrite one as a new sentence.`);
    }
  }
  return { duplicates, cliches: clicheNotes };
}

function opener(line: string) {
  const han = line.match(/[\u3400-\u9fff]{4,}/)?.[0]?.slice(0, 4) ?? "";
  if (han) return han;
  const words = line.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  return words.slice(0, 2).join(" ");
}

function tokenOverlap(left: string, right: string) {
  const a = tokens(left);
  const b = tokens(right);
  if (a.size < 4 || b.size < 4) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / Math.min(a.size, b.size);
}

function tokens(line: string) {
  const found = new Set<string>();
  const words = line.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  for (const word of words) if (!STOP.has(word)) found.add(word);
  const han = [...line].filter((char) => /\p{Script=Han}/u.test(char)).join("");
  for (let index = 0; index < han.length - 1; index += 1) found.add(han.slice(index, index + 2));
  return found;
}

function clip(line: string) {
  return line.length > 80 ? `${line.slice(0, 77)}…` : line;
}
