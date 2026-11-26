import { estimateNarrationSeconds } from "@/lib/duration";
import { speakForTts } from "@/lib/pronunciation";
import type { DraftInput, NarrationStyle, VideoLanguage, VideoScript } from "@/lib/script/types";

const NOISE =
  /^(home|menu|about|about us|contact|contact us|log ?in|sign ?in|sign ?up|register|blog|careers|privacy|privacy policy|terms|terms of service|cookies?|cookie policy|accept all|subscribe|follow us|all rights reserved|copyright|search|skip to content|facebook|twitter|linkedin|instagram|首页|登录|注册|关于我们|联系我们|隐私政策|服务条款|订阅|关注我们)$/i;

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "its", "into", "than", "then",
  "also", "just", "here", "there", "about", "have", "has", "been", "will", "can", "not", "but", "our", "their",
  "they", "them", "who", "what", "when", "where", "how", "all", "any",
]);

const PROBLEM = /\b(problem|hard|slow|struggle|waste|lose|losing|lost|pain|difficult|cannot|without|skipped|fading|wrong|miss|missing|behind|rebuild)\b|太慢|很难|问题|痛点|失去/i;

/** One explainer. Every spoken line is a sentence or name from the source, or the page address. */
export function composeExplainer(input: DraftInput): VideoScript {
  const style = input.style ?? "professional";
  const name = productName(input.outline.title);
  const sentences = sourceSentences(input.outline);
  const hook = pickHook(sentences, name, style);
  const used = new Set<string>([keyOf(hook)]);
  const problem = sentences.find((line) => isProblem(line) && !used.has(keyOf(line)));
  if (problem) used.add(keyOf(problem));
  const proof = sentences.find((line) => isProof(line) && !used.has(keyOf(line)));
  if (proof) used.add(keyOf(proof));
  const benefits = sentences.filter((line) => !used.has(keyOf(line))).slice(0, 3);
  const titleLine = sentence(name);
  const planned = [
    sentence(hook),
    problem ? sentence(problem) : "",
    !used.has(keyOf(titleLine)) && !keyOf(hook).includes(keyOf(titleLine)) ? titleLine : "",
    ...benefits.map((line) => sentence(line)),
    proof ? sentence(proof) : "",
    sentence(spokenPlace(input.outline.url)),
  ].filter((line) => line.length > 0);
  const scenes = trimToLimit(planned, input.maxSeconds ?? 60).map((narration, index, all) => ({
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

/** True when a narration sentence repeats a content word from the title, description, headings, or URL. */
export function sharesSourceWords(narration: string, outline: DraftInput["outline"]) {
  const source = contentWords([outline.title, outline.description, ...outline.headings, outline.url].join(" "));
  return splitSentences(narration).every((line) => {
    const words = contentWords(line);
    if (words.size === 0) return false;
    return [...words].some((word) => source.has(word));
  });
}

export function sourceSentences(outline: DraftInput["outline"]) {
  const raw = [outline.description, ...outline.headings].flatMap(splitSentences);
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const line of raw) {
    if (isNoise(line) || isFragment(line)) continue;
    const key = keyOf(line);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(line);
  }
  return kept;
}

export function captionClip(value: string, language: VideoLanguage) {
  const text = clause(value);
  if (language === "zh-CN" || language === "zh-TW" || language === "ja" || language === "ko" || language === "th") {
    return [...text].slice(0, 16).join("") || text;
  }
  return text.split(/\s+/).filter(Boolean).slice(0, 8).join(" ");
}

function pickHook(sentences: string[], name: string, style: NarrationStyle) {
  const short = sentences.filter((line) => estimateNarrationSeconds(sentence(line)) <= 5);
  const titled = sentence(name);
  if (style === "friendly") return estimateNarrationSeconds(titled) <= 5 ? titled : (short[0] ?? titled);
  if (style === "storytelling") return short[1] ?? short[0] ?? titled;
  return short[0] ?? titled;
}

function trimToLimit(planned: string[], maxSeconds: number) {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of planned) {
    const narration = sentence(item);
    const key = keyOf(narration);
    if (!narration || seen.has(key)) continue;
    if (key.length > 12 && [...seen].some((prev) => prev.includes(key))) continue;
    seen.add(key);
    unique.push(narration);
  }
  while (spokenSeconds(unique) > maxSeconds && unique.length > 2) {
    const drop = unique.findIndex((_, index) => index > 0 && index < unique.length - 1);
    if (drop < 0) break;
    unique.splice(drop, 1);
  }
  return unique;
}

function spokenSeconds(scenes: string[]) {
  return scenes.reduce((sum, line) => sum + estimateNarrationSeconds(line) + 0.35, 0) + 2.5;
}

function isNoise(value: string) {
  return NOISE.test(value.replace(/[.!?。]+$/g, "").trim());
}

function isFragment(value: string) {
  const text = value.trim();
  if (/[.!?。]/.test(text) || /\d/.test(text)) return false;
  const words = text.split(/\s+/).filter(Boolean);
  return text.length < 12 || words.length <= 3;
}

function isProblem(value: string) {
  return PROBLEM.test(value);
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

function keyOf(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}
