import { durationBand, estimateNarrationSeconds } from "@/lib/duration";
import { brandName, classifyCopy, contentCallToAction, isSeriousSource, type CopyTypeId } from "@/lib/script/copy-type";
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
  const named = brandName(input.outline);
  const name = named || (/^https?:\/\//i.test(input.outline.url) ? productName(input.outline.title) : "");
  const host = spokenPlace(input.outline.url);
  const maxSeconds = input.maxSeconds ?? 60;
  const serious = isSeriousSource(input.outline);
  const type = classifyCopy(input.outline).primary;
  const lines = fitLength(
    renderLines({ outline: input.outline, style, name, host, type, language: input.language, serious }),
    maxSeconds,
  );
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
}) {
  const facts = collectFacts(input.outline, false).filter(
    (line) => ((wordCount(line) >= 4 && !/^how to\b/i.test(line)) || /\d/.test(line)),
  );
  const hookSource = hookFact(input.type, facts) ?? facts[0] ?? input.name;
  const hook = hookLine(hookSource, input.style, input.name, input.serious);
  const used = [hook, hookSource];
  const middle = facts.filter((fact) => !overlaps(fact, used)).slice(0, 3);
  used.push(...middle);
  const turn = facts.find((fact) => isTurn(input.type, fact) && !overlaps(fact, used));
  if (turn) used.push(turn);
  if (middle.length + (turn ? 1 : 0) < 1) {
    const extra = headingLines(input.outline, input.name).filter((line) => !overlaps(line, used)).slice(0, 2);
    middle.push(...extra);
  }
  const lines: string[] = [];
  const push = (value: string, allowEcho = false) => {
    const narration = oneSentence(value);
    const key = keyOf(narration);
    if (!narration || lines.some((line) => keyOf(line) === key)) return;
    if (!allowEcho && lines.some((line) => overlaps(line, [narration]))) return;
    if (spokenMarks(narration) !== 1) return;
    if (isFileName(narration) || isMeta(narration)) return;
    lines.push(narration);
  };
  const titled = sentence(input.name);
  if (input.style === "friendly" && estimateNarrationSeconds(titled) <= 5) push(titled);
  push(hook);
  for (const fact of middle) push(fact);
  if (turn) push(turn);
  const echo = echoPhrase(hook, input.name || input.outline.title).toLowerCase();
  const close = input.host
    ? closeLine(input.name || productName(input.outline.title), input.host, echo)
    : input.name
      ? closeLine(input.name, null, echo)
      : contentCallToAction(input.outline);
  push(close, true);
  return lines;
}

function hookFact(type: CopyTypeId, facts: string[]) {
  const pain = facts.find((fact) => isPain(fact));
  const proof = facts.find((fact) => isProof(fact));
  const result = facts.find((fact) => /by the end|you can|you'll|publish|able to/i.test(fact));
  const desire = facts.find((fact) => /shop|price|ship|need|cart/i.test(fact));
  if (type === "tutorial" || type === "process") return result ?? facts[0];
  if (type === "report") return proof ?? facts[0];
  if (type === "marketplace") return desire ?? facts[0];
  if (type === "pitch" || type === "product") return pain ?? desire ?? facts[0];
  return pain ?? desire ?? proof ?? facts[0];
}

function hookLine(fact: string, style: NarrationStyle, name: string, serious: boolean) {
  const task = fact.match(/\byou can\s+(.+)/i)?.[1];
  if (task && !serious) {
    const spoken = oneSentence(`You can ${clause(task)}`);
    if (estimateNarrationSeconds(spoken) <= 5 && spokenMarks(spoken) === 1) return spoken;
  }
  const short = shorten(fact);
  if (serious || style === "storytelling" || keyOf(short) === keyOf(name)) return short;
  if (/^(shop|need|want)\b/i.test(clause(short))) {
    const question = `${clause(short)}?`;
    if (estimateNarrationSeconds(question) <= 5) return question;
  }
  return short;
}

function headingLines(outline: DraftInput["outline"], name: string) {
  return outline.headings
    .map((heading) => heading.trim())
    .filter((heading) => isFragment(heading) && !isNoise(heading) && keyOf(heading) !== keyOf(name))
    .map((heading) => speakHeading(name, heading));
}

function speakHeading(name: string, heading: string) {
  const text = clause(heading);
  if (/^(find|open|ship|plan|shop|add|get|book|join|see|hold|order|create|invite|export)\b/i.test(text)) {
    return oneSentence(`${name} lets you ${lowerFirst(text)}`);
  }
  return oneSentence(`${name} covers ${text}`);
}

function closeLine(name: string, host: string | null, echo: string) {
  if (host) {
    const withEcho = oneSentence(`See ${name} for ${echo} at ${host}`);
    if (echo && spokenMarks(withEcho) === 1 && estimateNarrationSeconds(withEcho) <= 7) return withEcho;
    return oneSentence(`See ${name} at ${host}`);
  }
  if (/^(publish|find|open|shop|get|build|create|invite|order)\b/i.test(echo)) {
    const acted = oneSentence(`${echo.charAt(0).toUpperCase()}${echo.slice(1)} with ${name}`);
    if (spokenMarks(acted) === 1 && estimateNarrationSeconds(acted) <= 7) return acted;
  }
  const landed = oneSentence(`${name} is for ${echo || name}`);
  if (spokenMarks(landed) === 1 && estimateNarrationSeconds(landed) <= 7) return landed;
  return oneSentence(name);
}

function echoPhrase(hook: string, name: string) {
  const task = hook.match(/\byou can\s+(.+)/i)?.[1];
  if (task) return clause(task).split(/\s+/).slice(0, 5).join(" ");
  const weak = new Set([
    "each", "week", "guide", "this", "that", "full", "same", "just", "only", "back", "end", "your", "they", "them",
    "with", "from", "into", "over", "than", "then", "have", "been", "will", "here", "there", "lose", "lost",
  ]);
  const words = clause(hook).match(/[\p{L}\p{N}]{4,}/gu) ?? [];
  const picked = words.filter((word) => !STOP.has(word.toLowerCase()) && !weak.has(word.toLowerCase()) && word.toLowerCase() !== name.toLowerCase());
  const pool = picked.length > 0 ? picked : words;
  const take = /shop|price|factory/i.test(hook) ? pool.slice(-2) : pool.slice(0, 2);
  return take.join(" ") || name;
}

function isTurn(type: CopyTypeId, fact: string) {
  if (type === "tutorial" || type === "process") return /warning|do not|don't/i.test(fact);
  if (type === "marketplace") return /cart|order|checkout|browse|filter/i.test(fact);
  if (type === "pitch" || type === "report" || type === "product") return isProof(fact);
  return isProof(fact);
}

function overlaps(value: string, others: string[]) {
  return others.some((other) => keyOf(value) === keyOf(other) || nearDuplicate(value, other));
}

function nearDuplicate(a: string, b: string) {
  const left = contentWords(a);
  const right = contentWords(b);
  if (left.size < 2 || right.size < 2) return false;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared += 1;
  return shared / Math.min(left.size, right.size) >= 0.72;
}

function shorten(value: string) {
  const words = clause(value).split(/\s+/).filter(Boolean);
  const weakEnd = /^(a|an|the|of|to|for|and|or|can|you|with|in|on|at|by|do|still|they|hand)$/i;
  let count = words.length;
  while (count > 4 && estimateNarrationSeconds(oneSentence(words.slice(0, count).join(" "))) > 5) count -= 1;
  while (count > 4 && weakEnd.test(words[count - 1] ?? "")) count -= 1;
  return oneSentence(words.slice(0, count).join(" "));
}

function lowerFirst(value: string) {
  if (!value || /^[A-Z0-9]{2,}/.test(value)) return value;
  return `${value.charAt(0).toLowerCase()}${value.slice(1)}`;
}

function wordCount(value: string) {
  return value.split(/\s+/).filter(Boolean).length;
}

function isPain(value: string) {
  return /\b(problem|hard|slow|struggle|waste|lose|losing|lost|pain|difficult|cannot|without|paperwork)\b/i.test(value);
}

/** Internal note. A thin source is still expanded until the script fills the tier. */
export function thinScriptWarning(_seconds: number, _maxSeconds = 60, sourceThin = false) {
  if (!sourceThin) return undefined;
  return "The source is thin. Each real fact is explained more fully so the script still fills the tier. No numbers, names, claims, or features were added.";
}

const expandFrames = {
  en: [
    (fact: string) => `In context, ${lowerFirst(fact)}.`,
    (fact: string) => `The problem this solves is that ${lowerFirst(fact)}.`,
    (fact: string) => `In practice, ${lowerFirst(fact)}.`,
    (fact: string) => `For the people involved, ${lowerFirst(fact)}.`,
    (fact: string) => `The benefit is that ${lowerFirst(fact)}.`,
    (fact: string) => `As a concrete step, ${lowerFirst(fact)}.`,
    (fact: string) => `To recap, ${lowerFirst(fact)}.`,
  ],
  zh: [
    (fact: string) => `就背景来说，${fact}`,
    (fact: string) => `它要解决的问题是，${fact}`,
    (fact: string) => `具体做法是，${fact}`,
    (fact: string) => `这是给相关的人，${fact}`,
    (fact: string) => `好处在于，${fact}`,
    (fact: string) => `落到步骤上，${fact}`,
    (fact: string) => `再记一次，${fact}`,
  ],
};

/** Restate real lines until the narration is inside the tier band. */
export function padNarrations(lines: string[], maxSeconds = 60) {
  const band = durationBand(maxSeconds);
  const next = [...lines];
  const facts = next.map((line) => clause(line)).filter((line) => line.length > 8 && !/\.[a-z]{2,}\b/i.test(line));
  if (facts.length === 0) return next;
  let frame = 0;
  let blocked = 0;
  while (scriptSeconds(next) < band.targetMin && blocked < 12) {
    const fact = facts[frame % facts.length] ?? "";
    const cjk = /[\u3400-\u9fff]/.test(fact);
    const frames = cjk ? expandFrames.zh : expandFrames.en;
    const built = frames[Math.floor(frame / facts.length) % frames.length]?.(fact) ?? fact;
    const line = cjk ? `${clause(built)}。` : oneSentence(built);
    frame += 1;
    const marks = (line.match(/[.!?。]/g) ?? []).length;
    if (!line || marks !== 1 || next.some((item) => keyOf(item) === keyOf(line))) {
      blocked += 1;
      continue;
    }
    const at = next.length <= 1 ? next.length : next.length - 1;
    next.splice(at, 0, line);
    if (scriptSeconds(next) > band.allowedMax) {
      next.splice(at, 1);
      blocked += 1;
    } else {
      blocked = 0;
    }
  }
  return next;
}

/** Dots inside a hostname are not sentence breaks. */
function spokenMarks(value: string) {
  return (value.replace(/[\p{L}\p{N}]\.[\p{L}\p{N}]/gu, (match) => match.replace(".", "")).match(/[.!?]/g) ?? []).length;
}

export function collectFacts(outline: DraftInput["outline"], expand: boolean) {
  const raw = [outline.description, ...(outline.capture ?? []), ...outline.headings];
  const seen = new Set<string>();
  const kept: string[] = [];
  const add = (line: string) => {
    if (isNoise(line) || isLabelList(line) || isMeta(line) || isFileName(line)) return;
    if (!expand && isFragment(line)) return;
    const key = keyOf(line);
    if (!key || seen.has(key) || kept.some((prev) => nearDuplicate(prev, line))) return;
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
  const unique = padNarrations(lines, maxSeconds);
  const band = durationBand(maxSeconds);
  const floor = band.targetMin;
  const aim = (band.targetMin + band.targetMax) / 2;
  while (scriptSeconds(unique) > band.allowedMax && unique.length > 2) {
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
      if (remain <= band.allowedMax && remain >= floor && Math.abs(remain - aim) < best) {
        best = Math.abs(remain - aim);
        drop = index;
      }
    }
    unique.splice(best === Number.POSITIVE_INFINITY ? fallback : drop, 1);
  }
  return unique;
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

function isMeta(value: string) {
  return /\b(invented|fixture|source says|placeholder|do not invent)\b/i.test(value);
}

function isFileName(value: string) {
  return /\.(pptx|docx|pdf|ppt|doc|txt)\b/i.test(value);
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
  if (!/^https?:\/\//i.test(url)) return "";
  try {
    const host = new URL(url).hostname.replace(/^www\./i, "");
    if (!host.includes(".") || isFileName(host)) return "";
    return host;
  } catch {
    return "";
  }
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
  return /\?\s*$/.test(value.trim()) ? `${text}?` : `${text}.`;
}

function keyOf(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}
