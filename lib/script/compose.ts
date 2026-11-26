import { estimateNarrationSeconds } from "@/lib/duration";
import { beatRank, classifyCopy, isSeriousSource, type CopyTypeId } from "@/lib/script/copy-type";
import { speakForTts } from "@/lib/pronunciation";
import type { DraftInput, NarrationStyle, VideoLanguage, VideoScript } from "@/lib/script/types";

const NOISE =
  /^(home|menu|about|about us|contact|contact us|log ?in|sign ?in|sign ?up|register|blog|careers|privacy|privacy policy|terms|terms of service|cookies?|cookie policy|accept all|subscribe|follow us|all rights reserved|copyright|search|skip to content|facebook|twitter|linkedin|instagram|首页|登录|注册|关于我们|联系我们|隐私政策|服务条款|订阅|关注我们)$/i;

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "its", "into", "than", "then",
  "also", "just", "here", "there", "about", "have", "has", "been", "will", "can", "not", "but", "our", "their",
  "they", "them", "who", "what", "when", "where", "how", "all", "any",
]);

const END_CARD_SECONDS = 2.5;
const SCENE_GAP_SECONDS = 0.35;

/** One explainer written from the source, arranged by copy type, not a list of lifted lines. */
export function composeExplainer(input: DraftInput): VideoScript {
  const style = input.style ?? "professional";
  const name = productName(input.outline.title);
  const host = spokenPlace(input.outline.url);
  const maxSeconds = input.maxSeconds ?? 60;
  const serious = isSeriousSource(input.outline);
  const type = classifyCopy(input.outline).primary;
  let lines = renderLines({ outline: input.outline, style, name, host, type, language: input.language, serious, expand: false });
  if (scriptSeconds(lines) < failUnder(maxSeconds)) {
    const fuller = renderLines({ outline: input.outline, style, name, host, type, language: input.language, serious, expand: true });
    if (scriptSeconds(fuller) > scriptSeconds(lines)) lines = fuller;
  }
  lines = fitLength(lines, maxSeconds);
  const scenes = lines.map((narration, index, all) => ({
    id: `scene-${index + 1}`,
    narration,
    sourceLine: narration,
    caption: captionClip(narration, input.language),
    focusText: name,
    highlightSelector: index === all.length - 1 ? "#cta, h1" : "h1, h2",
    slideIndex: input.sourceType === "upload" ? Math.min(index, Math.max((input.slideCount ?? 1) - 1, 0)) : undefined,
    zoom: index !== all.length - 1,
  }));
  return {
    title: name,
    language: input.language,
    scenes,
    endCard: {
      headline: captionClip(name, input.language) || name,
      url: input.outline.url,
      contact: "hello@xoomotion.com",
      logoText: "XOOMOTION",
    },
  };
}

/** Spoken form. Captions and the stored narration keep the brand spelling. */
export function narrationSpoken(text: string) {
  return speakForTts(text);
}

/** True when a narration sentence repeats a content word from the captured source. */
export function sharesSourceWords(narration: string, outline: DraftInput["outline"]) {
  const source = contentWords(
    [outline.title, outline.description, ...outline.headings, ...(outline.capture ?? []), outline.url].join(" "),
  );
  return splitSentences(narration).every((line) => {
    const words = contentWords(line);
    if (words.size === 0) return false;
    return [...words].some((word) => source.has(word));
  });
}

export function sourceSentences(outline: DraftInput["outline"]) {
  return collectFacts(outline, false);
}

export function captionClip(value: string, language: VideoLanguage) {
  const text = clause(value);
  if (language === "zh-CN" || language === "zh-TW" || language === "ja" || language === "ko" || language === "th") {
    return [...text].slice(0, 16).join("") || text;
  }
  return text.split(/\s+/).filter(Boolean).slice(0, 8).join(" ");
}

function renderLines(input: {
  outline: DraftInput["outline"];
  style: NarrationStyle;
  name: string;
  host: string;
  type: CopyTypeId;
  language: VideoLanguage;
  serious: boolean;
  expand: boolean;
}) {
  const facts = orderFacts(collectFacts(input.outline, input.expand), input.type);
  const opening = openingLine(input.style, input.name, facts);
  const lines: string[] = [];
  const seen = new Set<string>();
  const push = (value: string) => {
    const narration = oneSentence(value);
    const key = keyOf(narration);
    if (!narration || seen.has(key)) return;
    if (spokenMarks(narration) !== 1) return;
    seen.add(key);
    lines.push(narration);
  };
  push(opening);
  for (const fact of facts) {
    if (keyOf(fact) === keyOf(input.name)) continue;
    const grounded = isFragment(fact) ? `${input.name} includes ${clause(fact)}` : fact;
    push(withTone(grounded, input.style, input.name, input.language, input.serious));
  }
  push(closeLine(input.name, input.host));
  return lines;
}

function openingLine(style: NarrationStyle, name: string, facts: string[]) {
  const titled = sentence(name);
  if (style === "friendly" && estimateNarrationSeconds(titled) <= 5) return titled;
  const short = facts.map((fact) => oneSentence(fact)).filter((line) => estimateNarrationSeconds(line) <= 5);
  if (style === "storytelling") return short[1] ?? short[0] ?? titled;
  return short[0] ?? titled;
}

function withTone(fact: string, style: NarrationStyle, name: string, language: VideoLanguage, serious: boolean) {
  const base = oneSentence(fact);
  if (language !== "en" || serious || style === "professional" || isProof(fact)) return base;
  const body = clause(base);
  const toned =
    style === "friendly" ? `${body}, which is there for you` : `${name} reaches the moment of ${body}`;
  const spoken = oneSentence(toned);
  if (estimateNarrationSeconds(spoken) > 7) return base;
  if ((spoken.match(/[.!?]/g) ?? []).length !== 1) return base;
  return spoken;
}

function closeLine(name: string, host: string) {
  const line = oneSentence(`See ${name} at ${host}`);
  if (spokenMarks(line) === 1 && estimateNarrationSeconds(line) <= 7) return line;
  return oneSentence(host);
}

/** Dots inside a hostname are not sentence breaks. */
function spokenMarks(value: string) {
  return (value.replace(/[\p{L}\p{N}]\.[\p{L}\p{N}]/gu, (match) => match.replace(".", "")).match(/[.!?]/g) ?? []).length;
}

function orderFacts(facts: string[], type: CopyTypeId) {
  return facts
    .map((fact, index) => ({ fact, index, rank: beatRank(type, fact) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((item) => item.fact);
}

export function collectFacts(outline: DraftInput["outline"], expand: boolean) {
  const raw = [outline.description, ...(outline.capture ?? []), ...outline.headings];
  const seen = new Set<string>();
  const kept: string[] = [];
  const add = (line: string) => {
    if (isNoise(line) || isLabelList(line)) return;
    if (!expand && isFragment(line)) return;
    const key = keyOf(line);
    if (!key || seen.has(key)) return;
    seen.add(key);
    kept.push(line.trim());
  };
  for (const block of raw) {
    for (const line of splitSentences(block)) add(line);
    if (expand) add(block.replace(/\s+/g, " ").trim());
  }
  return kept;
}

function fitLength(lines: string[], maxSeconds: number) {
  const unique = [...lines];
  const floor = maxSeconds >= 90 ? 70 : 45;
  const aim = maxSeconds >= 90 ? 80 : 52;
  while (scriptSeconds(unique) > maxSeconds && unique.length > 2) {
    let drop = 1;
    let best = Number.POSITIVE_INFINITY;
    let fallback = 1;
    let fallbackSize = Number.POSITIVE_INFINITY;
    for (let index = 1; index < unique.length - 1; index += 1) {
      const size = estimateNarrationSeconds(unique[index] ?? "") + SCENE_GAP_SECONDS;
      const remain = scriptSeconds(unique) - size;
      if (size < fallbackSize) {
        fallbackSize = size;
        fallback = index;
      }
      if (remain <= maxSeconds && remain >= floor && Math.abs(remain - aim) < best) {
        best = Math.abs(remain - aim);
        drop = index;
      }
    }
    unique.splice(best === Number.POSITIVE_INFINITY ? fallback : drop, 1);
  }
  return unique;
}

function failUnder(maxSeconds: number) {
  return maxSeconds >= 90 ? 60 : 40;
}

function scriptSeconds(lines: string[]) {
  return lines.reduce((sum, line) => sum + estimateNarrationSeconds(line) + SCENE_GAP_SECONDS, 0) + END_CARD_SECONDS;
}

function isNoise(value: string) {
  return NOISE.test(value.replace(/[.!?。]+$/g, "").trim());
}

/** A comma pile such as "Problem, solution, market, and the ask" is not a spoken line. */
function isLabelList(value: string) {
  return (value.match(/,/g) ?? []).length >= 3;
}

function isFragment(value: string) {
  const text = value.trim();
  if (/[.!?。]/.test(text) || /\d/.test(text)) return false;
  const words = text.split(/\s+/).filter(Boolean);
  return text.length < 12 || words.length <= 3;
}

function isProof(value: string) {
  return /\d|%|customer|trusted|award|since 20|客户|获奖|用户/i.test(value);
}

function splitSentences(value: string) {
  return value
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?。])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 2);
}

function productName(title: string) {
  const head = title.split(/[|–—]/)[0]?.trim() || title.trim();
  return head.split(/\s+/).slice(0, 8).join(" ") || "This";
}

function spokenPlace(url: string) {
  if (/^https?:\/\//i.test(url)) {
    try {
      return new URL(url).hostname.replace(/^www\./i, "");
    } catch {
      return url;
    }
  }
  return url.replace(/\s+/g, " ").trim() || url;
}

function contentWords(value: string) {
  const words = value.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  return new Set(words.filter((word) => !STOP.has(word)));
}

function clause(value: string) {
  return value.replace(/\s+/g, " ").trim().replace(/[.!?。]+$/g, "");
}

function sentence(value: string) {
  const text = clause(value);
  if (!text) return "";
  return /[.!?。]$/.test(value.trim()) ? value.trim() : `${text}.`;
}

function oneSentence(value: string) {
  const first = splitSentences(value)[0] ?? value;
  const text = clause(first);
  if (!text) return "";
  return `${text}.`;
}

function keyOf(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}
