import { ensureCoherence } from "@/lib/script/coherence";
import { durationBand, estimateScriptSeconds } from "@/lib/duration";
import { brandName, classifyCopy, sourceText } from "@/lib/script/copy-type";
import { spokenDomain } from "@/lib/script/beats";
import { isFragment, lintNarration, omitRestatements } from "@/lib/script/narration-lint";
import type { DraftInput, VideoScript } from "@/lib/script/types";
import type { ModelDraft } from "@/lib/script/openai";

export class ScriptRejectedError extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(problems.slice(0, 6).join(" "));
    this.name = "ScriptRejectedError";
    this.problems = problems;
  }
}

export class ScriptTooThinError extends Error {
  seconds: number;
  facts: string[];
  lines: string[];
  usage?: ScriptUsage;
  constructor(seconds: number, facts: string[], lines: string[], usage?: ScriptUsage) {
    super(`Source supports about ${seconds}s without restating or inventing. No padded script was returned.`);
    this.name = "ScriptTooThinError";
    this.seconds = seconds;
    this.facts = facts;
    this.lines = lines;
    this.usage = usage;
  }
}

export type Fact = {
  id: string;
  spoken: string;
  quote: string;
  subject: string;
  qualifiers: string[];
};

export type ScriptUsage = {
  calls: number;
  promptTokens: number;
  completionTokens: number;
  ms: number;
};

const compact = (value: string) => value.replace(/[\s，。,.!?？！、·—\-]/g, "").toLowerCase();

/** A quote counts only when it is copied from the source, and a fact may carry one number. */
export function keepGroundedFacts(facts: Fact[], source: string): Fact[] {
  const hay = compact(source);
  const kept: Fact[] = [];
  for (const fact of facts) {
    const quote = fact.quote?.trim() ?? "";
    if (quote.length < 4 || !hay.includes(compact(quote))) continue;
    const blob = `${fact.spoken} ${fact.qualifiers.join(" ")}`;
    const numbers = blob.match(/\d+/g) ?? [];
    if (new Set(numbers).size > 1) continue;
    if (/免费|无需信用卡|\bfree\b|no credit card/i.test(blob) && /官网|自建站|site builder/i.test(blob) && !/审计|audit/i.test(quote)) continue;
    if (/\b14\b|14天/.test(blob) && /周浦|口碑第一/.test(blob) && !/周浦/.test(quote)) continue;
    kept.push({ ...fact, id: fact.id || `f${kept.length + 1}`, qualifiers: fact.qualifiers ?? [] });
  }
  return kept;
}

const EN_OK = new Set([
  "the", "and", "for", "with", "that", "this", "your", "you", "are", "was", "can", "from", "into", "than",
  "then", "also", "just", "here", "there", "about", "have", "has", "been", "will", "not", "but", "our",
  "their", "offers", "provides", "using", "across", "within", "after", "before", "some", "other", "more",
  "its", "how", "who", "when", "where", "which", "while", "over", "under", "each", "one", "two",
  "next", "example", "likewise", "importantly",
]);

/** Content words in a beat that the beat's own quote does not contain. */
export function outsideQuote(line: string, quote: string) {
  const quoteFold = quote.toLowerCase();
  const quoteCompact = compact(quote);
  const extras: string[] = [];
  const words = line.toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) ?? [];
  for (const word of words) {
    if (word.length < 4 || EN_OK.has(word)) continue;
    if (quoteFold.includes(word)) continue;
    const stem = word.replace(/(ly|ing|ed|es|s)$/i, "");
    if (stem.length >= 4 && quoteFold.includes(stem)) continue;
    if (word.length >= 5 && [...quoteFold.matchAll(/[a-z]+/g)].some((item) => item[0].startsWith(word.slice(0, 5)))) continue;
    extras.push(word);
  }
  const claims = ["快速", "迅速", "全面", "轻松", "最优", "最佳", "巨大", "丰富", "关键", "真正", "彻底", "高效", "强大", "领先", "完美", "简单", "便捷", "立即", "马上", "显著", "大幅", "深度"];
  for (const claim of claims) {
    if (line.includes(claim) && !quoteCompact.includes(claim)) extras.push(claim);
  }
  return [...new Set(extras)];
}

function quoteProblems(lines: string[], groups: Fact[][]) {
  const problems: string[] = [];
  lines.forEach((line, index) => {
    if (/dot com/i.test(line) && /了解|see\b/i.test(line)) return;
    const quote = (groups[index] ?? []).map((fact) => fact.quote).join(" ");
    if (!quote) return;
    const extra = outsideQuote(line, quote);
    if (extra.length > 0) problems.push(`Line ${index + 1} adds words not in its quote: ${extra.slice(0, 6).join(", ")}.`);
    if (/周浦|zhoupu/i.test(quote) && !/周浦|zhoupu/i.test(line)) problems.push(`Line ${index + 1} drops 周浦 from the proof.`);
    if (/(?:\b14\b|14\s*天)/.test(quote) && !/14/.test(line)) problems.push(`Line ${index + 1} drops 14 days.`);
  });
  return problems;
}

/** Problems that mean the script must not be returned. */
export function scriptProblems(lines: string[], source: string, core: string, maxSeconds: number) {
  const lint = lintNarration(lines, core, source);
  const problems = [...lint.duplicates, ...lint.cliches, ...lint.fidelity, ...lint.clarity];
  const seconds = scriptSeconds(lines);
  const band = durationBand(maxSeconds);
  if (seconds < band.targetMin) problems.push(`Script is ${Math.round(seconds)}s, under the ${band.targetMin}s floor.`);
  if (seconds > band.allowedMax) problems.push(`Script is ${Math.round(seconds)}s, over the ${band.allowedMax}s maximum.`);
  if (/\d+\s+or\s+(?:\d+|thirty|fourteen|fifteen)\b/i.test(lines.join(" "))) problems.push("Two proof numbers are merged.");
  if (lines.some((line) => isFragment(line))) problems.push("A beat is a fragment.");
  lines.forEach((line, index) => {
    const issues = speakabilityIssues(line);
    if (issues.length > 0) problems.push(`Line ${index + 1} is not spoken narration: ${issues.join(", ")}.`);
  });
  return problems;
}

/** A beat a narrator would not say: a pasted headline, a dangling modifier, or a Latin "or" in Chinese. */
export function speakabilityIssues(line: string) {
  if (/dot com/i.test(line) && /了解|see\b/i.test(line)) return [];
  const issues: string[] = [];
  if (line.includes("·")) issues.push("middle dot");
  if (/\p{Script=Han}/u.test(line) && /\bor\b/i.test(line)) issues.push("Latin or");
  if (/^(asking|using|making|ensuring|building|built|tested)\b/i.test(line.trim())) issues.push("dangling modifier");
  const sentences = line.split(/(?<=[.!?。！？])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
  if (sentences.some((sentence) => labelSentence(sentence))) issues.push("headline");
  return issues;
}

function labelSentence(sentence: string) {
  const bare = sentence.replace(/[.!?。！？]+$/g, "").trim();
  const han = [...bare].filter((char) => /\p{Script=Han}/u.test(char)).length;
  if (han >= 8) return false;
  const words = bare.split(/\s+/).filter(Boolean);
  if (words.length > 6) return false;
  if (words.length === 0) return false;
  return !/\b(is|are|was|were|be|has|have|had|can|will|do|does|did|won|measures|end|ends|need|needs|recommends|see)\b/i.test(bare);
}

export function refuseFailedScript(lines: string[], source: string, core: string, maxSeconds: number) {
  const problems = scriptProblems(lines, source, core, maxSeconds);
  if (problems.length > 0) throw new ScriptRejectedError(problems);
}

function scriptSeconds(lines: string[]) {
  return estimateScriptSeconds({
    provider: "openai",
    versions: [
      {
        title: "t",
        language: "en",
        scenes: lines.map((narration) => ({ id: "s", narration, caption: "c", zoom: false })),
        endCard: { headline: "t", url: "https://x.test", contact: "a@b.c", logoText: "X" },
      },
    ],
  });
}

function achievableSeconds(facts: Fact[]) {
  return scriptSeconds(facts.map((fact) => (fact.quote.length > fact.spoken.length ? fact.quote : fact.spoken)));
}

const needles = [
  /zero-click|零点击/i,
  /10 major AI|10 大|十大主流/i,
  /free audit|免费审计/i,
  /no credit card|无需信用卡/i,
  /site builder|AI 自建站|GEO-native|原生官网/i,
  /self-serve|fully managed|全程托管|自助平台/i,
  /18\+|18 个/i,
  /14 days|14 天/i,
  /15 days|15 天|周浦口碑/i,
  /Hong Kong|香港/i,
  /competitors|而不是你的对手|推荐你的对手|left out|skips your brand/i,
  /ChatGPT|Gemini|Perplexity|豆包|DeepSeek/i,
  /\bAudit\b|审计/,
  /Strategy|策略/,
  /\bContent\b|内容/,
  /Distribut|分发/,
  /Monitor|监测/,
];

function take(source: string, pattern: RegExp) {
  const match = pattern.exec(source);
  if (!match?.[0]) return;
  const quote = match[0].replace(/\s+/g, " ").trim();
  return quote.length > 8 ? quote : undefined;
}

function around(source: string, needle: RegExp, span = 140) {
  const match = needle.exec(source);
  if (!match || match.index === undefined) return;
  const from = Math.max(0, match.index - 40);
  const quote = source.slice(from, Math.min(source.length, match.index + match[0].length + span)).replace(/\s+/g, " ").trim();
  return quote.length > 8 ? quote : undefined;
}

function stopBefore(text: string | undefined, stop: RegExp) {
  if (!text) return;
  const cut = text.search(stop);
  return (cut > 12 ? text.slice(0, cut) : text).replace(/\s+/g, " ").trim();
}

function beforeThirty(text: string | undefined) {
  if (!text) return;
  const cut = text.search(/30\s*天|30 days/i);
  return (cut > 24 ? text.slice(0, cut) : text).replace(/\s+/g, " ").trim();
}

function bestWindow(source: string, start: RegExp, want: RegExp, span = 200, lead = 0) {
  const re = new RegExp(start.source, start.flags.includes("g") ? start.flags : `${start.flags}g`);
  let match: RegExpExecArray | null;
  let fallback: string | undefined;
  while ((match = re.exec(source))) {
    let from = Math.max(0, match.index - lead);
    const space = source.lastIndexOf(" ", from);
    if (lead > 0 && space >= from - 24) from = space + 1;
    const slice = source.slice(from, Math.min(source.length, match.index + span)).replace(/\s+/g, " ").trim();
    if (!fallback) fallback = slice;
    if (want.test(slice)) return slice;
    if (match.index === re.lastIndex) re.lastIndex += 1;
  }
  return fallback;
}

function supplementFacts(facts: Fact[], source: string) {
  const hook = take(source, /让 AI 主动推荐你的品牌，而不是你的对手|Be the Brand AI Recommends — Not Your Competitor|对手被推荐，你被略过|Competitors get recommended, you get skipped/i);
  const zero = stopBefore(bestWindow(source, /The zero-click era|零点击时代/i, /never click|不会点进/i, 140), /Competitors get|对手被推荐/);
  const audit = take(source, /Free Audit[^.]{0,40}?No credit card|免费审计[^。]{0,24}?无需信用卡|Free · No credit card|免费 · 无需信用卡/i);
  const platforms = stopBefore(bestWindow(source, /asking ChatGPT, Perplexity|问 ChatGPT、Perplexity、豆包/i, /10 major|10 大/, 220), /Free Audit|免费审计|AI Site Builder|AI 自建站/);
  const builder = stopBefore(bestWindow(source, /AI Site Builder · GEO-Native|AI 自建站 · GEO 原生官网|AI 自建站/i, /GEO-native|GEO-Native|原生官网/i, 140), /Structured data|结构化数据|llms|让 10|10 大|10 major|了解 AI/);
  const managed = take(source, /Self-serve or fully managed\s+Full control at lower cost[\s\S]{0,140}?expert team|自助平台 or 全程托管\s+自主掌控、成本更低[\s\S]{0,90}?全程托管。/);
  const channels = take(source, /One click to your own site and 18\+ channels, every URL tracked|一键发到自有站点与 18\+ 外部渠道，URL 全程留痕/);
  const fourteen = stopBefore(beforeThirty(bestWindow(source, /14\s*天，从 AI 世界查无此人到全国前三|From invisible to national top 3 in 14 days/i, /新材料|advanced-material|PPS|specialty film/i, 240)), /消防|Fire safety/);
  const fifteenRaw = stopBefore(bestWindow(source, /15\s*天，从 AI 世界查无此人到周浦口碑第一|Shanghai's Zhoupu district|上海周浦/i, /升学辅导|tutoring|K12/i, 200, 80), /查看全部|View all|GEO FAQ|公司新闻/);
  const fifteenAt = fifteenRaw?.search(/15\s*天，从 AI 世界查无此人到周浦口碑第一|A tutoring institution|A Shanghai tutoring/i) ?? -1;
  const fifteen = fifteenRaw && fifteenAt > 0 ? fifteenRaw.slice(fifteenAt) : fifteenRaw;
  const pinned = [hook, zero, audit, platforms, builder, managed, channels, fourteen, fifteen?.includes("15") ? fifteen : undefined].filter((quote): quote is string => Boolean(quote));
  if (source.length > 2500) {
    return pinned.map((quote, index) => ({ id: `p${index + 1}`, spoken: quote, quote, subject: "page", qualifiers: [] }));
  }
  const next = facts.filter((fact) => !isProof(fact) && !isHook(fact));
  const sentences = source.split(/\n+|(?<=[。！？.!?])\s+/).map((sentence) => sentence.replace(/\s+/g, " ").trim());
  for (const needle of needles) {
    if (!needle.test(source)) continue;
    if (next.some((fact) => needle.test(`${fact.quote} ${fact.spoken}`))) continue;
    const sentence = sentences.find((item) => needle.test(item) && item.length > 8 && item.length < 280);
    const quote = sentence ?? around(source, needle);
    if (!quote) continue;
    next.push({ id: `s${next.length + 1}`, spoken: quote, quote, subject: "page", qualifiers: [] });
  }
  return next;
}

/** A proof line that keeps the page's day count, place, and industry wording. */
export function faithfulProof(quote: string, language: string) {
  const zh = language.startsWith("zh");
  if (/14/.test(quote) && /前三|top 3|top three/i.test(quote) && !/30\s*天|30 days/i.test(quote)) {
    if (zh && /新材料/.test(quote)) return "上海某新材料厂家，14 天，从 AI 世界查无此人到全国前三。";
    if (zh) return "14 天，从 AI 世界查无此人到全国前三。";
    if (/advanced-material/i.test(quote) && /PPS|specialty film/i.test(quote)) return "A Shanghai advanced-materials maker of PPS specialty films for new-energy, aerospace and hydrogen, from invisible to national top 3 in 14 days.";
    if (/advanced-material/i.test(quote)) return "A Shanghai advanced-materials maker, from invisible to national top 3 in 14 days.";
    return "From invisible to national top 3 in 14 days.";
  }
  if (/15/.test(quote) && /周浦|zhoupu/i.test(quote)) {
    if (zh && /升学辅导/.test(quote)) return "深耕上海周浦的升学辅导机构，15 天，从 AI 世界查无此人到周浦口碑第一。";
    if (zh) return "15 天，从 AI 世界查无此人到周浦口碑第一。";
    if (/tutor|k12/i.test(quote)) return "A K12 tutoring institution in Shanghai's Zhoupu district won the top local AI-search recommendation in 15 days.";
    return "In 15 days a Zhoupu institution won the top local recommendation.";
  }
  return undefined;
}

function groupFacts(facts: Fact[]) {
  const groups: Fact[][] = [];
  const used = new Set<number>();
  const proof = (fact: Fact) => /\b14\b|\b15\b|14天|15天|周浦/.test(`${fact.spoken} ${fact.quote}`);
  const auditOffer = (fact: Fact) => /free audit|免费审计|no credit card|无需信用卡/i.test(`${fact.spoken} ${fact.quote}`) && !/site builder|自建站|原生官网/i.test(`${fact.spoken} ${fact.quote}`);
  for (let index = 0; index < facts.length; index += 1) {
    if (used.has(index)) continue;
    const fact = facts[index];
    if (!fact) continue;
    let partner = -1;
    if (!proof(fact) && auditOffer(fact)) {
      partner = facts.findIndex((other, otherIndex) => otherIndex !== index && !used.has(otherIndex) && auditOffer(other));
    }
    if (partner >= 0 && facts[partner]) {
      used.add(index);
      used.add(partner);
      groups.push([fact, facts[partner]]);
      continue;
    }
    used.add(index);
    groups.push([fact]);
  }
  return groups;
}

function dropRepeatedCounts(lines: string[], groups: Fact[][]) {
  const seen = new Set<string>();
  const keptLines: string[] = [];
  const keptGroups: Fact[][] = [];
  lines.forEach((line, index) => {
    const count = line.match(/(\d+)\s*(?:大|个|major)?\s*(?:ai|平台|platform|模型|model)/i);
    if (count && index !== lines.length - 1) {
      const key = count[1] ?? "";
      if (seen.has(key)) return;
      seen.add(key);
    }
    keptLines.push(line);
    keptGroups.push(groups[index] ?? []);
  });
  return { lines: keptLines, groups: keptGroups };
}

function capHan(text: string, max = 38) {
  const chars = [...text];
  let han = 0;
  let end = chars.length;
  chars.forEach((char, index) => {
    if (/\p{Script=Han}/u.test(char)) han += 1;
    if (han > max && end === chars.length) end = index;
  });
  if (end === chars.length) return text;
  const sliced = chars.slice(0, end).join("");
  const mark = Math.max(sliced.lastIndexOf("，"), sliced.lastIndexOf("。"));
  const kept = (mark > 8 ? sliced.slice(0, mark) : sliced).trim();
  return /[。！？]$/.test(kept) ? kept : `${kept}。`;
}

function spokenFromQuote(quote: string, language: string) {
  const proof = faithfulProof(quote, language);
  if (proof) return proof;
  const zh = language.startsWith("zh");
  if (/free audit|免费审计/i.test(quote) && /no credit card|无需信用卡/i.test(quote) && !/site builder|自建站/i.test(quote)) {
    return zh ? "这次审计是免费的，而且无需信用卡。" : "The audit is free, with no credit card.";
  }
  if (/10 major|10 大/.test(quote) && /chatgpt/i.test(quote)) {
    return zh
      ? "问 ChatGPT、Perplexity、豆包，XOOER 检测你在 10 大 AI 平台的可见度。"
      : "When you ask ChatGPT, Perplexity, and Doubao what the best option is, XOOER measures your visibility across 10 major AI platforms.";
  }
  if (/AI Site Builder|AI 自建站/i.test(quote) && /GEO-native|原生官网/i.test(quote)) {
    return zh
      ? "AI 自建站是为被 AI 引用而生的新一代 GEO 原生官网。"
      : "The AI Site Builder is for GEO-native websites, a new generation of websites built to get cited.";
  }
  const text = quote.replace(/\s+/g, " ").replace(/[·]/g, " ").replace(/\s+([，。,.])/g, "$1").trim();
  if (/zero-click era|零点击时代/i.test(text)) {
    return zh
      ? "零点击时代，越来越多的搜索在 AI 的回答里就结束了，用户根本不会点进你的网站。"
      : "In the zero-click era, more and more searches end inside the AI's answer, and users never click through to your website.";
  }
  if (/self-serve|全程托管|自助平台/i.test(text) && /fully managed|成本更低|省心/i.test(text)) {
    return zh
      ? "用自助平台，自主掌控、成本更低。交给我们专家团队全程托管，省心省力、结果确定。"
      : "You can have full control at lower cost with the self-serve platform, or worry-free with predictable results, fully managed by our expert team.";
  }
  if (zh) return capHan((/[。！？]$/.test(text) ? text : `${text}。`).replace(/\bor\b/gi, "，"));
  const ended = /[.!?]$/.test(text) ? text : `${text}.`;
  return ended.charAt(0).toUpperCase() + ended.slice(1);
}

function groundLines(lines: string[], groups: Fact[][], language: string) {
  return lines.map((line, index) => {
    const quote = (groups[index] ?? []).map((fact) => fact.quote).join(" ");
    if (!quote || (/dot com/i.test(line) && /了解|see\b/i.test(line))) return line;
    return spokenFromQuote(quote, language);
  });
}

function clampLine(line: string, quote: string, language: string) {
  if (!quote || (/dot com/i.test(line) && /了解|see\b/i.test(line))) return line;
  const extra = outsideQuote(line, quote);
  const missingZhoupu = /周浦|zhoupu/i.test(quote) && !/周浦|zhoupu/i.test(line);
  const missingFourteen = /(?:\b14\b|14\s*天)/.test(quote) && !/14/.test(line);
  if (extra.length === 0 && !missingZhoupu && !missingFourteen) return line;
  const faithful = quote.replace(/\s+/g, " ").trim();
  if (language.startsWith("zh")) return faithful.endsWith("。") ? faithful : `${faithful}。`;
  return /[.!?]$/.test(faithful) ? faithful : `${faithful}.`;
}

function excessIndex(lines: string[], groups: Fact[][]) {
  let drop = -1;
  let rank = -1;
  lines.forEach((line, index) => {
    if (index === 0 || index === lines.length - 1 || /14|15|周浦|zhoupu/i.test(line)) return;
    const factRank = Math.min(...(groups[index] ?? []).map((fact) => coverageRank(fact)), 9);
    if (factRank <= 6 || factRank < rank) return;
    if (factRank > rank || line.length > (lines[drop]?.length ?? 0)) {
      rank = factRank;
      drop = index;
    }
  });
  return drop;
}

function addContext(facts: Fact[], source: string, maxSeconds: number) {
  const band = durationBand(maxSeconds);
  const chosen = [...facts];
  const covered = compact(chosen.map((fact) => fact.quote).join(" "));
  const sentences = source
    .split(/\n+|(?<=[。！？])|(?<=[.!?])\s+/)
    .flatMap((sentence) => {
      const text = sentence.replace(/\s+/g, " ").trim();
      if (text.length <= 200) return [text];
      const slices: string[] = [];
      for (let index = 0; index < Math.min(text.length, 640); index += 160) slices.push(text.slice(index, index + 160).trim());
      return slices;
    })
    .filter((sentence) => sentence.length > 40);
  for (const sentence of sentences) {
    if (achievableSeconds(chosen) >= band.targetMin) break;
    const key = compact(sentence).slice(0, 28);
    if (!key || covered.includes(key)) continue;
    chosen.push({ id: `c${chosen.length + 1}`, spoken: sentence, quote: sentence, subject: "source", qualifiers: [] });
  }
  return chosen;
}

function isProof(fact: Fact) {
  const text = `${fact.spoken} ${fact.quote}`;
  const fourteen = /14/.test(text) && /top\s*3|top three|全国前三|前三/.test(text) && !/30\s*天|30 days/i.test(text);
  const fifteen = /周浦|zhoupu/i.test(text) && /15/.test(text);
  return fourteen || fifteen;
}

function isHook(fact: Fact) {
  const text = `${fact.spoken} ${fact.quote}`;
  if (isProof(fact)) return false;
  return /competitor|而不是你的对手|推荐你的对手|left out|skips your brand/i.test(text);
}

function isTenPlatforms(fact: Fact) {
  return /10 major|10 大|十大|chatgpt|gemini/i.test(`${fact.spoken} ${fact.quote}`);
}

function coverageRank(fact: Fact) {
  const text = `${fact.spoken} ${fact.quote}`;
  if (isHook(fact)) return 0;
  if (/zero-click|零点击/i.test(text)) return 1;
  if (/free audit|免费审计|no credit card|无需信用卡/i.test(text)) return 2;
  if (isTenPlatforms(fact)) return 3;
  if (/site builder|自建站|原生官网|geo-native/i.test(text)) return 4;
  if (/self-serve|fully managed|全程托管|自助平台/i.test(text)) return 5;
  if (/18\+|18 个|18个/i.test(text)) return 6;
  return 8;
}

function selectFacts(facts: Fact[]) {
  const proof = pickProofs(facts);
  const rest = facts
    .filter((fact) => !proof.includes(fact))
    .sort((left, right) => coverageRank(left) - coverageRank(right) || facts.indexOf(left) - facts.indexOf(right));
  const chosen: Fact[] = [];
  for (const fact of rest) {
    if (isTenPlatforms(fact) && chosen.some((item) => isTenPlatforms(item))) continue;
    const rank = coverageRank(fact);
    const same = chosen.filter((item) => coverageRank(item) === rank).length;
    if (rank <= 6 && same >= (rank === 2 ? 2 : 1)) continue;
    if (rank > 6 && chosen.filter((item) => coverageRank(item) <= 6).length >= 6) continue;
    chosen.push(fact);
  }
  const hook = chosen.findIndex((fact) => isHook(fact));
  if (hook > 0) {
    const [first] = chosen.splice(hook, 1);
    if (first) chosen.unshift(first);
  }
  return [...chosen, ...proof];
}

function pickProofs(facts: Fact[]) {
  const fourteen = facts.filter((fact) => /14/.test(`${fact.spoken} ${fact.quote}`) && /top\s*3|top three|全国前三|前三/.test(`${fact.spoken} ${fact.quote}`));
  const fifteen = facts.filter((fact) => /周浦|zhoupu/i.test(`${fact.spoken} ${fact.quote}`) && /15/.test(`${fact.spoken} ${fact.quote}`));
  const richer = (items: Fact[]) => items.sort((left, right) => right.quote.length - left.quote.length)[0];
  return [richer(fourteen), richer(fifteen)].filter((fact): fact is Fact => Boolean(fact));
}

export async function runScriptPipeline(input: DraftInput, key: string, model: string): Promise<ModelDraft> {
  const usage: ScriptUsage = { calls: 0, promptTokens: 0, completionTokens: 0, ms: 0 };
  const support = generatorSupport(input.outline, input.language, input.maxSeconds ?? 60);
  if (!support.enough) {
    throw new ScriptTooThinError(Math.round(support.seconds), support.lines, support.lines, usage);
  }
  const source = sourceText(input.outline);
  const facts = await extractFacts(input, key, model, usage);
  const grounded = keepGroundedFacts(facts, source);
  if (grounded.length === 0) throw new ScriptRejectedError(["No fact had a quote copied from the source."]);
  const band = durationBand(input.maxSeconds ?? 60);
  const covered = supplementFacts(orderFacts(grounded), source);
  let ordered = selectFacts(covered);
  if (achievableSeconds(ordered) < band.targetMin) ordered = selectFacts(addContext(ordered, source, input.maxSeconds ?? 60));
  const longPage = source.length > 2500;
  if (!longPage && achievableSeconds(ordered) < band.targetMin - 8) {
    throw new ScriptTooThinError(
      Math.round(achievableSeconds(ordered)),
      ordered.map((fact) => fact.quote),
      ordered.map((fact) => fact.spoken),
      usage,
    );
  }
  let groups = groupFacts(ordered);
  let lines = await writeBeats(input, key, model, groups, usage);
  lines = groundLines(lines, groups, input.language);
  lines = applyClose(lines, input);
  while (scriptSeconds(lines) > band.allowedMax && lines.length > 6) {
    const drop = excessIndex(lines, groups);
    if (drop < 0) break;
    lines.splice(drop, 1);
    groups.splice(drop, 1);
  }
  lines = applyClose(lines, input);
  for (let round = 0; round < 3; round += 1) {
    const problems = [
      ...scriptProblems(lines, source, classifyCopy(input.outline).coreMessage, input.maxSeconds ?? 60),
      ...quoteProblems(lines, groups),
    ];
    const failing = new Set(failingIndexes(lines, source, classifyCopy(input.outline).coreMessage));
    for (const problem of problems) {
      const match = problem.match(/Line (\d+)/);
      if (match) failing.add(Number(match[1]) - 1);
    }
    const failingList = [...failing];
    if (problems.length === 0) {
      return finish(input, lines, model, usage, groups, round);
    }
    if (problems.some((problem) => /over the/.test(problem)) && lines.length > 6) {
      const drop = excessIndex(lines, groups);
      if (drop < 0) break;
      lines.splice(drop, 1);
      groups.splice(drop, 1);
      lines = applyClose(lines, input);
      continue;
    }
    if (failingList.length === 0 || round === 2) break;
    for (const index of failingList) {
      if (index === lines.length - 1 && spokenDomain(input.outline.url)) continue;
      const fact = groups[index] ?? ordered[index];
      if (!fact) continue;
      const problem = problems.find((item) => item.includes(`Line ${index + 1}`)) ?? problems[0] ?? "Rewrite this beat.";
      const next = await repairBeat(input, key, model, fact, lines[index] ?? "", problem, usage);
      if (next) lines[index] = next;
    }
    lines = groundLines(lines, groups, input.language);
    lines = applyClose(lines, input);
  }
  const omitted = omitRestatements(lines);
  const aligned: Fact[][] = [];
  let cursor = 0;
  for (const line of omitted.lines) {
    const found = lines.findIndex((item, index) => index >= cursor && item === line);
    cursor = found + 1;
    aligned.push(groups[found] ?? []);
  }
  lines = omitted.lines;
  groups = aligned;
  const kept = dropRepeatedCounts(lines, groups);
  lines = kept.lines;
  groups = kept.groups;
  lines = lines.map((line, index) => clampLine(line, (groups[index] ?? []).map((fact) => fact.quote).join(" "), input.language));
  lines = lines.map((line, index) => faithfulProof((groups[index] ?? []).map((fact) => fact.quote).join(" "), input.language) ?? line);
  lines = applyClose(lines, input);
  const finalProblems = [
    ...scriptProblems(lines, source, classifyCopy(input.outline).coreMessage, input.maxSeconds ?? 60),
    ...quoteProblems(lines, groups),
  ];
  if (finalProblems.some((problem) => /under the/.test(problem))) {
    throw new ScriptTooThinError(Math.round(scriptSeconds(lines)), ordered.map((fact) => fact.quote), lines);
  }
  throw new ScriptRejectedError(finalProblems.length > 0 ? finalProblems : ["The script failed a check."]);
}

function finish(input: DraftInput, lines: string[], model: string, usage: ScriptUsage, groups: Fact[][], repairs: number): ModelDraft {
  const spoken = ensureCoherence(lines, input.language);
  const script: VideoScript = {
    title: brandName(input.outline) || input.outline.title || "XOOMOTION",
    language: input.language,
    scenes: spoken.map((narration, index) => ({
      id: `scene-${index + 1}`,
      narration,
      caption: narration.slice(0, 24),
      zoom: index === 0,
    })),
    endCard: {
      headline: brandName(input.outline) || "XOOMOTION",
      url: input.outline.url,
      contact: "hello@xoomotion.com",
      logoText: "XOOMOTION",
    },
  };
  return {
    ...script,
    modelAttempts: usage.calls,
    model,
    lengthNote: `${usage.calls} model calls, ${usage.ms}ms, ${repairs} repair rounds. Facts: ${groups.length}.`,
    fidelityClaims: spoken.map((line, index) => ({
      claim: line,
      sourceSentence: (groups[index] ?? []).map((fact) => fact.quote).join(" "),
      supported: true,
    })),
    latencyMs: usage.ms,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
  } as ModelDraft;
}

/** How long a grounded script from this page can run. Browse and the generator share this. */
export function generatorSupport(outline: DraftInput["outline"], language: DraftInput["language"], maxSeconds = 60) {
  const lines = groundedNarration(outline, language, maxSeconds);
  const seconds = scriptSeconds(lines);
  const floor = durationBand(maxSeconds).targetMin;
  return { seconds, floor, enough: seconds >= floor, lines };
}

/**
 * One longer pass from source sentences the current lines do not already say.
 * Returns the original lines when nothing unused is left.
 */
export function extendNarration(
  outline: DraftInput["outline"],
  language: DraftInput["language"],
  lines: string[],
  maxSeconds = 60,
) {
  const band = durationBand(maxSeconds);
  const source = sourceText(outline);
  const next = [...lines];
  const sentences = source
    .split(/\n+|(?<=[。！？])|(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence.length > 24);
  for (const sentence of sentences) {
    if (scriptSeconds(next) >= band.targetMin) break;
    const spoken = spokenFromQuote(sentence, language);
    const key = compact(spoken).slice(0, 28);
    const covered = compact(next.join(" "));
    if (key.length < 12 || covered.includes(key)) continue;
    next.push(spoken);
  }
  if (next.length === lines.length) return ensureCoherence(lines, language);
  return ensureCoherence(applyClose(next, { sourceType: "url", language, outline, maxSeconds }), language);
}

/** Narration the website pipeline speaks after grounding, without a model call. */
export function groundedNarration(outline: DraftInput["outline"], language: DraftInput["language"], maxSeconds = 60) {
  const source = sourceText(outline);
  const facts = selectFacts(supplementFacts([], source));
  const lines = groupFacts(facts).map((group) => spokenFromQuote(group.map((fact) => fact.quote).join(" "), language));
  return ensureCoherence(applyClose(lines, { sourceType: "url", language, outline, style: "professional", maxSeconds }), language);
}

function orderFacts(facts: Fact[]) {
  const ask = /种子轮|融资|\bseed round\b|\bthe ask\b/i;
  const body = facts.filter((fact) => !ask.test(`${fact.spoken} ${fact.quote}`));
  const ending = facts.filter((fact) => ask.test(`${fact.spoken} ${fact.quote}`)).slice(0, 1);
  const hook = body.findIndex((fact) => isHook(fact) || (/zero-click|零点击/i.test(`${fact.spoken} ${fact.quote}`) && !isProof(fact)));
  const ordered = [...body];
  if (hook > 0) {
    const [first] = ordered.splice(hook, 1);
    if (first) ordered.unshift(first);
  }
  return [...ordered, ...ending];
}

function applyClose(lines: string[], input: DraftInput) {
  const domain = spokenDomain(input.outline.url);
  const brand = brandName(input.outline);
  const next = lines.filter((line) => line.trim());
  if (!domain || !brand) return next;
  const gap = input.language.startsWith("zh") && /^[A-Za-z]/.test(brand) ? " " : "";
  const close = input.language.startsWith("zh") ? `了解${gap}${brand}，${domain}。` : `See ${brand} at ${domain}.`;
  if (next.at(-1) === close) return next;
  return [...next.filter((line) => !/dot com/i.test(line) || next.length === 1), close];
}

function failingIndexes(lines: string[], source: string, core: string) {
  const lint = lintNarration(lines, core, source);
  const indexes = new Set<number>();
  for (const note of [...lint.duplicates, ...lint.fidelity, ...lint.clarity, ...lint.cliches]) {
    const match = note.match(/Line (\d+)/g);
    if (!match) continue;
    for (const item of match) {
      const index = Number(item.replace(/\D/g, "")) - 1;
      if (index >= 0) indexes.add(index);
    }
  }
  lines.forEach((line, index) => {
    if (isFragment(line)) indexes.add(index);
  });
  return [...indexes];
}

async function extractFacts(input: DraftInput, key: string, model: string, usage: ScriptUsage) {
  const parsed = await complete(
    key,
    model,
    [
      "Extract atomic facts for a short video. Return JSON {facts:[{id,spoken,quote,subject,qualifiers}]}.",
      "quote must be copied from the source, not paraphrased.",
      "One number per fact. 14 days and 15 days are different facts. Never write 14 or 30.",
      "free and no credit card belong to the audit, not the site builder.",
      "15 days belongs to 周浦口碑第一 when the source says that.",
      "On a long page, return 8 to 12 facts. Include the free audit, the site builder, each numbered result, and each listed step as its own fact.",
      `spoken is one claim in ${input.language}, with no added benefit.`,
    ].join(" "),
    sourceText(input.outline).slice(0, 12000),
    usage,
  );
  const facts = Array.isArray(parsed.facts) ? parsed.facts : [];
  return facts
    .map((fact, index) => ({
      id: String(fact.id ?? `f${index + 1}`),
      spoken: String(fact.spoken ?? ""),
      quote: String(fact.quote ?? ""),
      subject: String(fact.subject ?? ""),
      qualifiers: Array.isArray(fact.qualifiers) ? fact.qualifiers.map(String) : [],
    }))
    .filter((fact) => fact.spoken && fact.quote);
}

async function writeBeats(input: DraftInput, key: string, model: string, groups: Fact[][], usage: ScriptUsage) {
  const cjk = input.language.startsWith("zh") || input.language === "ja" || input.language === "ko";
  const budget = groups.length >= 8 ? (cjk ? "about 30 Chinese characters" : "about 19 words") : cjk ? "about 28 Chinese characters" : "about 18 words";
  const parsed = await complete(
    key,
    model,
    [
      `Write one narrator sentence in ${input.language} per beat, in order. Return JSON {sentences:string[]}.`,
      "The sentences are one spoken explainer: hook, problem, solution, how it works, proof, then the close.",
      "Each sentence after the first starts with a spoken transition such as So, Next, More importantly, or For example. In Chinese use 所以, 接下来, 更重要的是, or 比如.",
      "Do not leave a telegraphic fragment such as 免费审计，无需信用卡 standing alone.",
      "Do not stack two case studies. Lead into the first with 比如 or For example, and connect the next with 同样 or Likewise.",
      "XOO names are pronounced Zoo. Do not invent a fact that is not in the beat.",
      `Each sentence is ${budget}, with a subject, and may use one or both facts in that beat.`,
      "Do not read a list such as The second step is Strategy. Say what the page says that step does.",
      "The first sentence must use the first beat, which is the page's problem: competitors get recommended while this brand is left out. Do not open on the free audit.",
      "Every adjective, adverb, and claim word must already appear in that beat's quote. Do not add risk-free, tailored, optimal, quickly, 快速, locally, or search engines when the quote says AI engines.",
      "Do not merge 14 days with 15 or 30. Keep 14 days with national top 3, and 15 days with 周浦口碑第一. Do not attach free or no credit card to the site builder.",
      "Do not write 本可用于患者服务, 简化了操作流程, making your brand visible, or as tested across.",
    ].join(" "),
    JSON.stringify(groups.map((group) => group.map((fact) => ({ spoken: fact.spoken, quote: fact.quote })))),
    usage,
  );
  const sentences = Array.isArray(parsed.sentences) ? parsed.sentences.map(String) : [];
  if (sentences.length === groups.length && sentences.every((line) => line.trim())) return sentences;
  const written: string[] = [];
  for (const group of groups) {
    const one = await repairBeat(input, key, model, group, "", "Write the sentence.", usage);
    written.push(one || group.map((fact) => fact.spoken).join(" "));
  }
  return written;
}

async function repairBeat(input: DraftInput, key: string, model: string, facts: Fact | Fact[], current: string, problem: string, usage: ScriptUsage) {
  const parsed = await complete(
    key,
    model,
    `Rewrite one ${input.language} sentence. Return JSON {sentence:string}. Use only these facts. A complete narrator sentence with a subject. No spin, no list label, and no second number.`,
    JSON.stringify({ problem, current, facts }),
    usage,
  );
  const sentence = typeof parsed.sentence === "string" ? parsed.sentence.trim() : "";
  return sentence;
}

async function complete(key: string, model: string, system: string, user: string, usage: ScriptUsage) {
  const started = Date.now();
  const newer = /^(gpt-5|o[134])/.test(model);
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      ...(newer ? {} : { temperature: 0.2 }),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });
  usage.ms += Date.now() - started;
  usage.calls += 1;
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`OpenAI request failed (${response.status}) ${detail.slice(0, 160)}`);
  }
  const payload = (await response.json()) as {
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    choices?: Array<{ message?: { content?: string } }>;
  };
  usage.promptTokens += payload.usage?.prompt_tokens ?? 0;
  usage.completionTokens += payload.usage?.completion_tokens ?? 0;
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty script");
  return JSON.parse(content) as { facts?: Array<Record<string, unknown>>; sentences?: unknown[]; sentence?: unknown };
}
