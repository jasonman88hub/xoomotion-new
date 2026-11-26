import { explainerTune } from "@/lib/explainer-tune";
import type { DraftInput, VideoScript } from "@/lib/script/types";
import { templateCopy } from "@/lib/script/template-copy";

/** English explainers: hook, problem, two or three benefits, then a spoken domain. */
export function englishExplainer(input: DraftInput): VideoScript {
  const phrases = templateCopy.en;
  const style = input.style ?? "professional";
  const title = hookTitle(input.outline.title);
  const host = siteHost(input.outline.url);
  const problem = firstSentence(input.outline.description) || "The usual way takes too long.";
  const long = (input.maxSeconds ?? 60) >= 90;
  const benefits = benefitLines(input.outline.headings, input.outline.title, input.outline.description, long ? 5 : 3);
  const hook =
    style === "friendly" ? `Meet ${title}.` : style === "storytelling" ? `Picture ${title}.` : `${title}.`;
  const scenes: VideoScript["scenes"] = [
    scene("scene-1", hook, title, benefits[0] ?? title, true),
    scene("scene-2", ensurePeriod(trim(problem)), trim(problem), title, false),
  ];
  benefits.forEach((benefit, index) => {
    const line = ensurePeriod(trim(benefit));
    scenes.push(scene(`scene-${scenes.length + 1}`, line, trim(benefit), benefit, true, index));
  });
  scenes.push(scene(`scene-${scenes.length + 1}`, `Start at ${host}.`, host, title, false));
  return {
    title: input.outline.title,
    language: "en",
    scenes,
    endCard: {
      headline: phrases.endHeadline,
      url: input.outline.url,
      contact: "hello@xoomotion.com",
      logoText: "XOOMOTION",
    },
  };
}

export function siteHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function hookTitle(title: string) {
  const head = title.split(/[|–—]/)[0]?.trim() || title.trim();
  const words = head.split(/\s+/).filter(Boolean).slice(0, explainerTune.hookWords);
  return words.join(" ") || "This";
}

function benefitLines(headings: string[], title: string, description: string, limit = 3) {
  const titleKey = title.toLowerCase();
  const fromHeadings = headings
    .map((heading) => heading.trim())
    .filter((heading) => heading.length > 2 && heading.toLowerCase() !== titleKey);
  const fromDescription = description
    .split(/(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 12);
  const lines = [...fromHeadings, ...fromDescription].slice(0, limit);
  return lines.length >= 2 ? lines : [...lines, "Built for the way the work actually happens."].slice(0, limit);
}

function firstSentence(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return "";
  const split = text.split(/(?<=[.!?])\s+/)[0] ?? text;
  return trim(split);
}

function trim(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= explainerTune.sentenceMaxChars) return text.replace(/[.!?]+$/, "");
  return text.slice(0, explainerTune.sentenceMaxChars).trim().replace(/[.!?]+$/, "");
}

function ensurePeriod(value: string) {
  return /[.!?]$/.test(value) ? value : `${value}.`;
}

function scene(
  id: string,
  narration: string,
  caption: string,
  focusText: string,
  zoom: boolean,
  slideIndex?: number,
): VideoScript["scenes"][number] {
  return {
    id,
    narration,
    caption: caption.slice(0, 80),
    focusText,
    highlightSelector: "h1, h2",
    slideIndex,
    zoom,
  };
}
