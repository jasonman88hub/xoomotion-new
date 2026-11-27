const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "its", "into", "than", "then",
  "also", "just", "here", "there", "about", "have", "has", "been", "will", "can", "not", "but", "our", "their",
]);

const genericOpener = new Set(["you will", "you can", "you ll", "this is", "there is", "there are", "we are", "it is"]);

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
  { pattern: /\bseamless(?:ly)?\b/i, label: "superlative" },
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
  { pattern: /streamlin/i, label: "editorial spin" },
  { pattern: /making [\s\S]{0,40}(clear|organized|simple|easy)/i, label: "editorial spin" },
  { pattern: /ensuring only/i, label: "editorial spin" },
  { pattern: /取决于|优先解决|决策|就等于|本可用于患者服务|简化了操作流程/, label: "editorial spin" },
  { pattern: /making your brand visible|as tested across/i, label: "editorial spin" },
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
    if (prefix && !genericOpener.has(prefix)) {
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
    if (index === 0 && vagueOpener(line, source)) {
      clarity.push("Line 1 is a vague hook. Open with a concrete moment, number, or result from the source.");
    }
    fidelity.push(...unmappedClause(line, index, source));
  });
  duplicates.push(...semanticDuplicateNotes(lines));
  duplicates.push(...repeatedAskNotes(lines));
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
  const drifted = qualifierDrift(line, source);
  if (drifted) notes.push(`Line ${index + 1} attaches "${drifted.qualifier}" to "${drifted.anchor}", which the source does not. Split them into separate sentences.`);
  notes.push(...inventedNames(line, index, source));
  return notes;
}

function inventedNames(line: string, index: number, source: string) {
  if (!source.trim()) return [];
  const sourceFold = source.toLowerCase();
  const notes: string[] = [];
  for (const name of ["百度", "谷歌", "LLM"]) {
    if (line.includes(name) && !source.includes(name)) {
      notes.push(`Line ${index + 1} names "${name}", which the source does not.`);
    }
  }
  const names = line.match(/\b[A-Z][A-Za-z0-9]{2,}\b/g) ?? [];
  for (const name of names) {
    if (/^(The|This|Today|With|You|Your|Learn|For|Next|Then|So|And|But|Our|One|Ask|When|More)$/.test(name)) continue;
    if (source.includes(name) || sourceFold.includes(name.toLowerCase())) continue;
    notes.push(`Line ${index + 1} names "${name}", which the source does not.`);
  }
  return notes;
}

const askMark = /种子轮|融资|\bseed round\b|\bthe ask\b/i;

function repeatedAskNotes(lines: string[]) {
  const hits = lines.map((line, index) => (askMark.test(line) ? index : -1)).filter((index) => index >= 0);
  if (hits.length === 0) return [];
  const notes: string[] = [];
  for (const index of hits) {
    if (index === lines.length - 1 && hits.length === 1) continue;
    if (index !== lines.length - 1) notes.push(`Line ${index + 1} states the ask. Say it only once, in the close.`);
  }
  if (hits.length > 1 && hits.at(-1) !== lines.length - 1) {
    notes.push("The ask is spoken more than once. Keep it only in the last line.");
  }
  return notes;
}

function semanticDuplicateNotes(lines: string[]) {
  const sets = lines.map((line) => claimTokens(line));
  const notes: string[] = [];
  for (let left = 0; left < lines.length; left += 1) {
    for (let right = left + 1; right < lines.length; right += 1) {
      const allShared = [...(sets[left] ?? [])].filter((token) => sets[right]?.has(token));
      const minSize = Math.min(sets[left]?.size ?? 0, sets[right]?.size ?? 0);
      const openerClose = left === 0 && right === lines.length - 1;
      const restatesOpener = openerClose && minSize >= 4 && allShared.length >= 3 && allShared.length / minSize >= 0.35;
      const dayA = lines[left]?.match(/\d+\s*天|\b\d+\s+days?\b/gi)?.[0]?.replace(/\s+/g, "").toLowerCase();
      const dayB = lines[right]?.match(/\d+\s*天|\b\d+\s+days?\b/gi)?.[0]?.replace(/\s+/g, "").toLowerCase();
      const differentCases = Boolean(dayA && dayB && dayA !== dayB);
      const sameFact = !openerClose && !differentCases && allShared.length >= 3 && minSize > 0 && allShared.length / minSize >= 0.3;
      if (sameFact) {
        notes.push(`Lines ${left + 1} and ${right + 1} restate the same fact. Keep it in one beat and expand a different source detail in the other.`);
      } else if (restatesOpener) {
        notes.push("The close restates the opening claim. Rewrite the last line so it does not repeat line 1.");
      }
    }
  }
  return notes;
}

function claimTokens(line: string) {
  const found = new Set<string>();
  const words = line.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  for (const word of words) {
    const stemmed = stem(word);
    if (STOP.has(stemmed) || STOP.has(word)) continue;
    found.add(stemmed);
  }
  const han = [...line].filter((char) => /\p{Script=Han}/u.test(char)).join("");
  for (let index = 0; index < han.length - 1; index += 1) found.add(han.slice(index, index + 2));
  return found;
}

function stem(word: string) {
  if (word.endsWith("ies") && word.length > 5) return `${word.slice(0, -3)}y`;
  if (word.endsWith("ing") && word.length > 6) return word.slice(0, -3);
  if (word.endsWith("ed") && word.length > 5) return word.slice(0, -2);
  if (word.endsWith("es") && word.length > 5) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss") && word.length > 4) return word.slice(0, -1);
  return word;
}

function dayNear(source: string, qualifier: string, anchor: string) {
  const number = qualifier.match(/\d+/)?.[0];
  if (!number) return false;
  const probe = source.toLowerCase();
  const needle = new RegExp(`${number}\\s*(?:days?|天)`, "gi");
  let match: RegExpExecArray | null;
  while ((match = needle.exec(probe))) {
    const near = probe.slice(Math.max(0, match.index - 80), match.index + match[0].length + 220);
    if (near.includes(anchor.toLowerCase())) return true;
    if (match.index === needle.lastIndex) needle.lastIndex += 1;
  }
  return false;
}

type QualifierHit = { qualifier: string; anchor: string };

function qualifierDrift(line: string, source: string): QualifierHit | null {
  if (!source.trim()) return null;
  const sentences = source
    .split(/\n+|(?<=[。！？])|(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 6);
  for (const qualifier of qualifiersIn(line)) {
    const home = sentences.filter((sentence) => sentenceIncludesQualifier(sentence, qualifier));
    if (home.length === 0) continue;
    for (const anchor of anchors(line, source)) {
      const mentions = sentences.filter((sentence) => sentence.toLowerCase().includes(anchor.toLowerCase())).length;
      if (mentions > 2) continue;
      if (/xooer/i.test(anchor)) continue;
      if (home.some((sentence) => sentence.toLowerCase().includes(anchor.toLowerCase()))) continue;
      if (/top three/i.test(anchor) && home.some((sentence) => /top\s*3/i.test(sentence))) continue;
      if (/day|天/.test(qualifier) && dayNear(source, qualifier, anchor)) continue;
      return { qualifier, anchor };
    }
  }
  return null;
}

function qualifiersIn(line: string) {
  const found: string[] = [];
  if (/无需信用卡/.test(line)) found.push("无需信用卡");
  if (/免费/.test(line)) found.push("免费");
  if (/\bfree\b/i.test(line)) found.push("free");
  if (/no credit card/i.test(line)) found.push("no credit card");
  const days = line.match(/\b(\d+)\s+days?\b/i);
  if (days) found.push(days[0].toLowerCase());
  const zhDays = line.match(/(\d+)\s*天/);
  if (zhDays?.[0]) found.push(zhDays[0].replace(/\s+/g, ""));
  return found;
}

function sentenceIncludesQualifier(sentence: string, qualifier: string) {
  if (qualifier === "free") return /\bfree\b/i.test(sentence);
  if (qualifier === "no credit card") return /no credit card/i.test(sentence);
  const day = qualifier.match(/^(\d+)/);
  if (day && /day|天/.test(qualifier)) return sentence.includes(day[1] ?? "");
  return sentence.includes(qualifier);
}

function anchors(line: string, source: string) {
  const sourceFold = source.toLowerCase();
  const found: string[] = [];
  const words = line.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g) ?? [];
  for (let size = 3; size >= 2; size -= 1) {
    for (let index = 0; index + size <= words.length; index += 1) {
      const phrase = words.slice(index, index + size).join(" ");
      if (found.some((item) => item.includes(phrase))) continue;
      if (!sourceFold.includes(phrase)) continue;
      if (/\bfree\b|credit card|no credit/.test(phrase)) continue;
      found.push(phrase);
    }
  }
  const compactLine = line.replace(/\s+/g, "");
  const compactSource = source.replace(/\s+/g, "");
  for (let size = 8; size >= 3; size -= 1) {
    for (let index = 0; index + size <= compactLine.length; index += 1) {
      const phrase = compactLine.slice(index, index + size);
      if (!/^\p{Script=Han}+$/u.test(phrase)) continue;
      if (found.some((item) => item.includes(phrase))) continue;
      if (!compactSource.includes(phrase)) continue;
      if (/免费|无需|信用/.test(phrase)) continue;
      found.push(phrase);
    }
  }
  return [...new Set(found)];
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

function vagueOpener(line: string, source: string) {
  if (/取决于|优先解决|ever wondered|in today/i.test(line)) return true;
  if (!source.trim()) return false;
  const hanShare = (value: string) => [...value].filter((char) => /\p{Script=Han}/u.test(char)).length / Math.max(1, value.replace(/\s+/g, "").length);
  if (hanShare(line) > 0.4 !== hanShare(source) > 0.4) return false;
  return !mapsToSource(line, source);
}

/** Transitions are not claims. They must not be scored as spin. */
function isSpokenGlue(clause: string) {
  const bare = clause
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return /^(for example|so|next|then|also|likewise|more importantly|比如|所以|接下来|然后|同样|更重要的是|关键是)$/.test(bare);
}

function mapsToSource(clause: string, source: string) {
  const number = clause.match(/\d+/)?.[0];
  if (number && source.includes(number)) return true;
  if (anchors(clause, source).length > 0) return true;
  const sourceFold = source.toLowerCase();
  const words = clause.toLowerCase().match(/[a-z]{5,}/g) ?? [];
  if (words.some((word) => sourceFold.includes(word))) return true;
  const han = [...clause].filter((char) => /\p{Script=Han}/u.test(char)).join("");
  for (let index = 0; index < han.length - 1; index += 1) {
    if (source.includes(han.slice(index, index + 2))) return true;
  }
  return false;
}

function unmappedClause(line: string, index: number, source: string) {
  if (!source.trim()) return [];
  const hanShare = (value: string) => {
    const han = [...value].filter((char) => /\p{Script=Han}/u.test(char)).length;
    return han / Math.max(1, value.replace(/\s+/g, "").length);
  };
  if (hanShare(line) > 0.4 !== hanShare(source) > 0.4) return [];
  const clauses = line.split(/[，,；;]/).map((clause) => clause.trim()).filter((clause) => clause.length > 8);
  const notes: string[] = [];
  for (const clause of clauses) {
    if (isSpokenGlue(clause)) continue;
    if (mapsToSource(clause, source)) continue;
    notes.push(`Line ${index + 1} has a clause that does not map to the source ("${clip(clause)}"). Drop the spin.`);
  }
  return notes;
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
  if (isFragment(line)) notes.push(`Line ${index + 1} is a fragment. Write one complete sentence with a subject.`);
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

/** A beat that is only a time phrase, a bare verb, or a chopped remnant. */
export function isFragment(line: string) {
  const bare = line.replace(/[.!?。！？]+$/g, "").trim();
  if (!bare) return true;
  if (/dot com/i.test(bare) && /了解|see\b/i.test(bare)) return false;
  const han = [...bare].filter((char) => /\p{Script=Han}/u.test(char)).length;
  if (han >= 2) {
    const compact = bare.replace(/\s+/g, "");
    if (/^\d+天内?$/.test(compact)) return true;
    if (han < 8) return true;
    if (/^让/.test(compact) && compact.includes("，") && han >= 12) return false;
    if (/^(覆盖|支持|让|错过|取决于)/.test(compact)) return true;
    if (/时$/.test(compact) && !compact.includes("，")) return true;
    return false;
  }
  if (/^(making|ensuring|supporting|tested|building)\b/i.test(bare)) return true;
  if (/^(both|this|it)\b/i.test(bare) && bare.split(/\s+/).length < 8) return true;
  return bare.split(/\s+/).length < 5;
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
    let text = stripSpin(normalizeNarration(line), source);
    const spelled = text.match(/\b(fourteen|fifteen|thirty|forty|fifty)\b/i);
    if (spelled) {
      const digits = ({ fourteen: "14", fifteen: "15", thirty: "30", forty: "40", fifty: "50" } as Record<string, string>)[spelled[1].toLowerCase()] ?? "";
      if (digits && source.includes(digits) && !source.toLowerCase().includes(spelled[1].toLowerCase())) {
        dropped.push(spelled[1]);
        text = text.replace(spelled[0], digits);
      }
    }
    const merged = text.match(/\b(\d+)\s+or\s+(\d+)\b/i);
    if (merged && !source.toLowerCase().includes(`${merged[1]} or ${merged[2]}`.toLowerCase())) {
      dropped.push(merged[0]);
      text = text.replace(merged[0], merged[1] ?? "");
    }
    const pieces = splitClauses(text, true);
    const kept = pieces.filter((piece) => {
      const reason = unsupportedClause(piece, source);
      const unmapped = unmappedClause(piece, 0, source).length > 0;
      if (!reason && !unmapped) return true;
      dropped.push(piece.trim());
      return false;
    });
    text = kept.join("").replace(/^[，,\s]*(?:and|but|so)\s+/i, "").replace(/[，,]\s*$/g, "").trim();
    if (!text) continue;
    const parts = splitForClarity(text);
    for (const part of parts) {
      for (const piece of splitQualifierDrift(part, source)) {
        if (piece) next.push(finishSentence(piece));
      }
    }
  }
  const asked = ensureAsk(keepAskInClose(joinFragments(next.map((line) => repairFragment(line))), dropped), source);
  return dropRestatements(asked, dropped);
}

function joinFragments(lines: string[]) {
  const next: string[] = [];
  let pending = "";
  for (const line of lines) {
    const time = line.replace(/[.!?。]+$/g, "").replace(/\s+/g, "");
    if (!isFragment(line)) {
      const sentence = /^\d+天/.test(pending) ? finishSentence(`${pending}，${line.replace(/[.!?。]+$/g, "")}`) : line;
      next.push(sentence);
      pending = "";
      continue;
    }
    if (/^\d+天/.test(time)) pending = time;
  }
  if (pending && next.length > 0) {
    next[next.length - 1] = finishSentence(`${pending}，${next[next.length - 1].replace(/[.!?。]+$/g, "")}`);
  }
  return next.filter((line) => line && !isFragment(line));
}

function stripSpin(text: string, source: string) {
  let next = text;
  const cuts = [
    /,?\s*streamlin\w*[^，,。.]*/gi,
    /,?\s*making\s+[^，,。.]{0,50}\b(clear|organized|simple|easy)\b/gi,
    /,?\s*ensuring only\b[^，,。.]*/gi,
    /，?[^，。]{0,16}(取决于|优先解决|决策|就等于|影响了|推动了)[^，。]*/g,
  ];
  for (const pattern of cuts) {
    next = next.replace(pattern, (match) => (source.includes(match.trim()) ? match : ""));
  }
  return next.replace(/\s{2,}/g, " ").replace(/\s+([，,。])/g, "$1").replace(/^[，,]\s*/, "").trim();
}

function ensureAsk(lines: string[], source: string) {
  if (!askMark.test(source) || lines.some((line) => askMark.test(line))) return lines;
  const sentence = source
    .split(/\n+|(?<=[。！？])|(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .find((item) => askMark.test(item));
  if (!sentence) return lines;
  const clause = sentence.split(/[，,；;]/).map((item) => item.trim()).find((item) => askMark.test(item)) ?? sentence;
  return [...lines, finishSentence(clause)];
}

function repairFragment(line: string) {
  const bare = line.replace(/[.!?。]+$/g, "").trim();
  if (!bare || /\p{Script=Han}/u.test(bare)) return line;
  if (/\b(is|are|was|were|be|been|have|has|had|can|will|do|does|creates|create|measures|measure|choose|see|invites|invite|turn|turns|exports|export|shows|keeps|makes|make|lets|need|needs|supports|support|covers|cover|gets|get|gives|give|checks|check|uses|use|helps|help|puts|put|dominate|dominates|tested|focus|focused|ranks|rank|skip|skips|connects|connect|built|build|keeps|keep)\b/i.test(bare)) {
    return line;
  }
  if (bare.split(/\s+/).length > 8) return line;
  if (/^(tested|built|trusted|measured)\b/i.test(bare)) return `It is ${bare.charAt(0).toLowerCase()}${bare.slice(1)}.`;
  if (/^no credit card/i.test(bare)) return "No credit card is required.";
  if (/^a free audit$/i.test(bare)) return "You can get a free audit.";
  return line;
}

function splitClauses(text: string, keepDelimiter = false) {
  const shielded = text.replace(/(\d),(\d)/g, "$1§$2");
  const parts = shielded.split(/(?<=[，,；;])/).map((piece) => piece.replace(/§/g, ","));
  if (keepDelimiter) return parts.filter((piece) => piece.trim());
  return parts.map((piece) => piece.replace(/[，,；;]\s*$/g, "").trim()).filter(Boolean);
}

function splitQualifierDrift(text: string, source: string) {
  const andSplit = text.split(/\s+\band\b\s+/i);
  if (andSplit.length === 2 && andSplit[0] && andSplit[1] && qualifiersIn(andSplit[0]).length > 0 && qualifiersIn(andSplit[1]).length === 0) {
    return [andSplit[0], andSplit[1]];
  }
  if (!qualifierDrift(text, source)) return [text];
  const pieces = splitClauses(text).flatMap((piece) => piece.split(/\s+\band\b\s+/i))
    .map((piece) => piece.replace(/^(?:and|with|so)\s+/i, "").trim())
    .filter(Boolean);
  if (pieces.length < 2) return [text];
  const kept: string[] = [];
  for (const piece of pieces) {
    if (!qualifierDrift(piece, source)) {
      const previous = kept.at(-1);
      if (previous && qualifiersIn(piece).length > 0 && anchors(piece, source).length === 0) {
        kept[kept.length - 1] = `${previous}, ${piece}`;
      } else {
        kept.push(piece);
      }
      continue;
    }
    kept.push(piece);
  }
  return kept.length > 0 ? kept : [text];
}

function keepAskInClose(lines: string[], dropped: string[]) {
  const askLines = lines.map((line, index) => ({ line, index })).filter((item) => askMark.test(item.line));
  if (askLines.length <= 1 && askMark.test(lines.at(-1) ?? "")) return lines;
  const rewritten = lines
    .map((line, index) => {
      if (index === lines.length - 1 || !askMark.test(line)) return line;
      dropped.push(askClause(line));
      const rest = clauseWithoutAsk(line);
      return rest ? finishSentence(rest) : "";
    })
    .filter(Boolean);
  if (!askMark.test(rewritten.at(-1) ?? "")) {
    const ask = askLines.map((item) => askClause(item.line)).find(Boolean);
    if (ask) rewritten.push(finishSentence(ask));
  }
  return rewritten;
}

function askClause(line: string) {
  const pieces = line.split(/(?<=[，,；;])/).map((piece) => piece.trim()).filter((piece) => askMark.test(piece));
  return pieces.join("").replace(/[，,]\s*$/g, "").trim();
}

function clauseWithoutAsk(line: string) {
  const pieces = line.split(/(?<=[，,；;])/).map((piece) => piece.trim()).filter((piece) => piece && !askMark.test(piece));
  return pieces.join("").replace(/[，,]\s*$/g, "").trim();
}

/** Drop a later line that restates an earlier fact, including a close that repeats the opener. */
export function omitRestatements(lines: string[]) {
  return dropRestatements(lines, []);
}

function dropRestatements(lines: string[], dropped: string[]) {
  const notes = semanticDuplicateNotes(lines);
  if (notes.length === 0) return { lines, dropped };
  const drop = new Set<number>();
  for (const note of notes) {
    const pair = note.match(/Lines (\d+) and (\d+)/);
    if (pair) drop.add(Number(pair[2]) - 1);
    if (note.startsWith("The close restates")) drop.add(lines.length - 1);
  }
  const next = lines.filter((line, index) => {
    if (!drop.has(index)) return true;
    dropped.push(line);
    return false;
  });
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
  let text = normalized.replace(/[？?！!。.!?]+$/u, "").trim();
  if (!text) return "";
  if (/^[a-z]/.test(text)) text = text.charAt(0).toUpperCase() + text.slice(1);
  const han = /\p{Script=Han}/u.test(text);
  if (/[？?]/.test(ending)) return han ? `${text}？` : `${text}?`;
  if (/[！!]/.test(ending)) return han ? `${text}！` : `${text}!`;
  return han ? `${text}。` : `${text}.`;
}

function clip(line: string) {
  return line.length > 80 ? `${line.slice(0, 77)}…` : line;
}
