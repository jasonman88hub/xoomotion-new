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

/** Evaluative wording that is allowed only when the source itself says it. */
const evaluative: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\binstantly\b/i, label: "speed" },
  { pattern: /\bimmediately\b/i, label: "speed" },
  { pattern: /\bseamlessly\b/i, label: "superlative" },
  { pattern: /\beffortlessly\b/i, label: "superlative" },
  { pattern: /\brevolutionary\b/i, label: "superlative" },
  { pattern: /\bgame-changing\b/i, label: "superlative" },
  { pattern: /\bworld-class\b/i, label: "superlative" },
  { pattern: /\b(huge|massive|enormous)\s+(market|opportunity|demand)\b/i, label: "market size" },
  { pattern: /\bjust days\b/i, label: "vague speed" },
  { pattern: /\bin days\b/i, label: "vague speed" },
  { pattern: /\brapidly\b/i, label: "speed" },
  { pattern: /市场空间巨大|空间巨大|市场巨大/, label: "market size" },
  { pattern: /深知实际需求|深谙|深知/, label: "unsupported insight" },
  { pattern: /数字化转型|市场空间|契机/, label: "market claim" },
  { pattern: /巨大/, label: "market size" },
  { pattern: /需求迫切|迫切/, label: "urgency" },
  { pattern: /迅速提升|迅速/, label: "speed" },
  { pattern: /真正见证|彻底改变|全面提升/, label: "outcome" },
  { pattern: /关键时机|关键时刻/, label: "unsupported timing" },
  { pattern: /丰富的行业经验|行业经验/, label: "unsupported experience" },
  { pattern: /本地口碑第一/, label: "blended outcome" },
];

/** Ranking phrases that count only when the source states that exact phrase. */
const exactOutcomes = ["本地口碑第一", "周浦口碑第一", "全国行业前三", "全国前三", "推荐首位", "口碑第一"];

export type NarrationLint = { duplicates: string[]; cliches: string[]; fidelity: string[]; clarity: string[] };

/** Reject copied lines, shared openers, and empty clichés. The last line may echo the core message once. */
export function lintNarration(lines: string[], coreMessage = "", source = ""): NarrationLint {
  const duplicates: string[] = [];
  const clicheNotes: string[] = [];
  const fidelity: string[] = [];
  const clarity: string[] = [];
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
    fidelity.push(...fidelityLine(line, index, source));
    clarity.push(...clarityLine(line, index));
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
  return { duplicates, cliches: clicheNotes, fidelity, clarity };
}

function fidelityLine(line: string, index: number, source: string) {
  const notes: string[] = [];
  const sourceFold = source.toLowerCase();
  for (const item of evaluative) {
    const match = line.match(item.pattern);
    if (!match) continue;
    if (sourceFold.includes(match[0].toLowerCase())) continue;
    notes.push(`Line ${index + 1} adds a ${item.label} claim not in the source ("${match[0]}"). Drop it.`);
  }
  const merged = line.match(/\b(\d+)\s*(?:or|to)\s*(\d+)\b/i);
  if (merged) {
    const pair = `${merged[1]} or ${merged[2]}`;
    const sourceHasPair = sourceFold.includes(pair) || source.includes(`${merged[1]}或${merged[2]}`);
    if (!sourceHasPair) {
      notes.push(`Line ${index + 1} merges numbers as "${merged[0]}". State only the number the source states.`);
    }
  }
  const blended = blendedOutcome(line, source);
  if (blended) notes.push(`Line ${index + 1} blends a result the source does not state as one claim ("${blended}"). Drop it.`);
  return notes;
}

/** A claim is grounded only when its source quote is verbatim and contains the same result. */
export function claimGrounded(claim: string, quote: string, source: string) {
  const compact = (value: string) => value.replace(/[\s，。,.!?？！、]/g, "").toLowerCase();
  const quoted = compact(quote);
  if (quoted.length < 6 || !compact(source).includes(quoted)) return false;
  if (blendedOutcome(claim, quote)) return false;
  const numbers = claim.match(/\d+/g) ?? [];
  return numbers.every((number) => quote.includes(number));
}

function blendedOutcome(line: string, source: string) {
  const compactLine = line.replace(/\s+/g, "");
  const compactSource = source.replace(/\s+/g, "");
  for (const phrase of exactOutcomes) {
    if (!compactLine.includes(phrase)) continue;
    if (!compactSource.includes(phrase)) return phrase;
    break;
  }
  const day = compactLine.match(/(\d+)天/);
  const outcome = exactOutcomes.find((phrase) => compactLine.includes(phrase));
  if (!day || !outcome) return "";
  const grounded = compactSource.split(/[。！？\n]/).some((sentence) => sentence.includes(`${day[1]}天`) && sentence.includes(outcome));
  return grounded ? "" : `${day[0]}${outcome}`;
}

function clarityLine(line: string, index: number) {
  const notes: string[] = [];
  const han = [...line].filter((char) => /\p{Script=Han}/u.test(char)).length;
  const words = line.split(/\s+/).filter(Boolean);
  if (han >= 8) {
    if (han > 40) notes.push(`Line ${index + 1} is ${han} Chinese characters. Keep it to one idea, about 40 characters.`);
  } else if (words.length > 25) {
    notes.push(`Line ${index + 1} is ${words.length} English words. Keep it to one idea, about 25 words.`);
  }
  const verbs = line.match(/\b(is|are|was|were|have|has|had|been|focused|tested|taking|makes|keeps)\b/gi) ?? [];
  if (han < 8 && words.length > 16 && verbs.length >= 2 && /\b(and|but)\b/i.test(line)) {
    notes.push(`Line ${index + 1} joins two ideas. Split it so each sentence says one thing from the source.`);
  }
  return notes;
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

/** Collapse doubled end marks and put a space between Chinese and Latin letters. */
export function normalizeNarration(value: string) {
  let text = value.replace(/\s+/g, " ").trim();
  text = text.replace(/([\u3400-\u9fff])([A-Za-z])/g, "$1 $2");
  text = text.replace(/([A-Za-z])([\u3400-\u9fff])/g, "$1 $2");
  text = text.replace(/[？?]+[。．.]+/g, (mark) => (mark.includes("？") || /[\u3400-\u9fff]/.test(text) ? "？" : "?"));
  text = text.replace(/[！!]+[。．.]+/g, (mark) => (mark.includes("！") || /[\u3400-\u9fff]/.test(text) ? "！" : "!"));
  text = text.replace(/。{2,}/g, "。");
  text = text.replace(/([.!?])\1+/g, "$1");
  return text;
}

/** Remove evaluative claims and merged numbers the source does not state. Split a run-on into two sentences. */
export function cleanUnsupported(lines: string[], source: string) {
  const dropped: string[] = [];
  const next: string[] = [];
  for (const line of lines) {
    let text = normalizeNarration(line);
    const merged = text.match(/\b(\d+)\s+or\s+(\d+)\b/i);
    if (merged && !source.toLowerCase().includes(`${merged[1]} or ${merged[2]}`.toLowerCase())) {
      dropped.push(merged[0]);
      text = text.replace(merged[0], merged[1] ?? "");
    }
    const pieces = text.split(/(?<=[，,；;])/);
    const kept = pieces.filter((piece) => {
      const reason = unsupportedClause(piece, source);
      if (!reason) return true;
      dropped.push(piece.trim());
      return false;
    });
    text = kept.join("").replace(/[，,]\s*$/g, "").trim();
    if (!text) continue;
    const spelled = text.match(/\b(fourteen|fifteen|thirty|forty|fifty)\b/i);
    if (spelled) {
      const digits = ({ fourteen: "14", fifteen: "15", thirty: "30", forty: "40", fifty: "50" } as Record<string, string>)[spelled[1].toLowerCase()] ?? "";
      if (digits && source.includes(digits) && !source.toLowerCase().includes(spelled[1].toLowerCase())) {
        dropped.push(spelled[1]);
        text = text.replace(spelled[0], digits);
      }
    }
    const parts = splitForClarity(text);
    for (const part of parts) next.push(finishSentence(part));
  }
  return { lines: next, dropped };
}

function splitForClarity(text: string) {
  const han = [...text].filter((char) => /\p{Script=Han}/u.test(char)).length;
  const words = text.split(/\s+/).filter(Boolean);
  const verbs = text.match(/\b(is|are|was|were|have|has|had|been|focused|tested|taking|makes|keeps)\b/gi) ?? [];
  const crowded = han < 8 && ((words.length > 25) || (words.length > 16 && verbs.length >= 2 && /\b(and|but|as|since)\b/i.test(text)));
  if (!crowded) return [text];
  const marks = [...text.matchAll(/,\s+/g)];
  for (let index = marks.length - 1; index >= 0; index -= 1) {
    const mark = marks[index];
    if (!mark || mark.index === undefined) continue;
    const left = text.slice(0, mark.index).trim();
    const right = text.slice(mark.index + mark[0].length).replace(/^(?:and|but|as|since|so|because|which)\s+/i, "").trim();
    if (left.split(/\s+/).length < 4 || right.split(/\s+/).length < 4) continue;
    if (/^(?:and|but|have|has|been)\b/i.test(right)) continue;
    return [left, right.charAt(0).toUpperCase() + right.slice(1)];
  }
  return [text];
}

function unsupportedClause(piece: string, source: string) {
  const sourceFold = source.toLowerCase();
  for (const item of evaluative) {
    const match = piece.match(item.pattern);
    if (!match) continue;
    if (sourceFold.includes(match[0].toLowerCase())) continue;
    return match[0];
  }
  return blendedOutcome(piece, source);
}

function finishSentence(value: string) {
  const normalized = normalizeNarration(value);
  const ending = normalized.match(/[？?！!。.!?]+$/u)?.[0] ?? "";
  const text = normalized.replace(/[？?！!。.!?]+$/u, "").trim();
  if (!text) return "";
  const han = /\p{Script=Han}/u.test(text);
  if (/[？?]/.test(ending)) return han ? `${text}？` : `${text}?`;
  if (/[！!]/.test(ending)) return han ? `${text}！` : `${text}!`;
  return han ? `${text}。` : `${text}.`;
}

function clip(line: string) {
  return line.length > 80 ? `${line.slice(0, 77)}…` : line;
}
