import { wrapCaption } from "@/worker/line-break";

export type TimedText = { text: string; start: number; end: number };

/** One caption line stays inside a centred bar even when every glyph is full width. */
export const CAPTION_LINE_CHARS = 16;

/**
 * Caption cues for one spoken clip.
 * Word stamps from the voice engine are grouped into readable lines.
 * Without stamps, the measured speech is split by sentence weight.
 */
export function captionCues(
  narration: string,
  audioSeconds: number,
  language: string,
  words: TimedText[] = [],
): TimedText[] {
  const duration = Math.max(0.2, audioSeconds);
  const stamped = words.filter((word) => word.end > word.start && word.text.trim());
  const cues = stamped.length > 0 ? groupWords(stamped, language, duration) : weighPhrases(splitPhrases(narration, language), duration);
  return cues.flatMap((cue) => fitCue(cue, language));
}

/** Where each scene's audio begins in the finished file, after the open-card crossfade. */
export function sceneAudioStarts(openSeconds: number, transitionSeconds: number, sceneDurations: number[]) {
  const starts: number[] = [];
  let cursor = Math.max(0, openSeconds - transitionSeconds);
  for (const duration of sceneDurations) {
    starts.push(cursor);
    cursor += Math.max(0, duration - transitionSeconds);
  }
  return starts;
}

function groupWords(words: TimedText[], language: string, duration: number) {
  const cues: TimedText[] = [];
  let bucket: TimedText[] = [];
  const flush = () => {
    const first = bucket[0];
    const last = bucket[bucket.length - 1];
    if (!first || !last) return;
    cues.push({
      text: bucket.map((word) => word.text).join(language.startsWith("zh") ? "" : " "),
      start: clamp(first.start, 0, duration),
      end: clamp(last.end, 0, duration),
    });
    bucket = [];
  };
  for (const word of words) {
    bucket.push(word);
    const text = bucket.map((item) => item.text).join(language.startsWith("zh") ? "" : " ");
    const ended = /[.!?。！？]$/.test(word.text.trim());
    if (ended || text.length >= (language.startsWith("zh") ? 16 : 42)) flush();
  }
  flush();
  return cues.filter((cue) => cue.end > cue.start + 0.05);
}

function splitPhrases(narration: string, language: string) {
  const text = narration.replace(/\s+/g, " ").trim();
  const parts = text
    .split(/(?<=[.!?。！？])\s+|(?<=[，,;；])\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const limit = language.startsWith("zh") ? 18 : 48;
  const phrases: string[] = [];
  for (const part of parts.length > 0 ? parts : [text]) {
    if (part.length <= limit) {
      phrases.push(part);
      continue;
    }
    const words = language.startsWith("zh") ? [...part] : part.split(/\s+/);
    const size = language.startsWith("zh") ? 16 : 7;
    for (let index = 0; index < words.length; index += size) {
      phrases.push(words.slice(index, index + size).join(language.startsWith("zh") ? "" : " "));
    }
  }
  return phrases.filter((phrase) => phrase.trim().length > 0);
}

function weighPhrases(phrases: string[], duration: number) {
  if (phrases.length === 0) return [];
  const weights = phrases.map((phrase) => Math.max(1, [...phrase].length));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = 0;
  return phrases.map((phrase, index) => {
    const share = (weights[index] ?? 1) / total * duration;
    const start = cursor;
    const end = index === phrases.length - 1 ? duration : cursor + share;
    cursor = end;
    return { text: phrase, start, end: Math.max(start + 0.05, end) };
  });
}

/** A cue that would overflow one or two lines becomes several shorter cues. */
function fitCue(cue: TimedText, language: string): TimedText[] {
  const lines = wrapCaption(cue.text, CAPTION_LINE_CHARS, language).filter((line) => line.trim().length > 0);
  if (lines.length <= 2) return [cue];
  const groups: string[] = [];
  for (let index = 0; index < lines.length; index += 2) groups.push(lines.slice(index, index + 2).join("\n"));
  const weights = groups.map((group) => Math.max(1, [...group].length));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const span = Math.max(0.05, cue.end - cue.start);
  let cursor = cue.start;
  return groups.map((text, index) => {
    const share = ((weights[index] ?? 1) / total) * span;
    const start = cursor;
    const end = index === groups.length - 1 ? cue.end : cursor + share;
    cursor = end;
    return { text, start, end: Math.max(start + 0.05, end) };
  });
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
