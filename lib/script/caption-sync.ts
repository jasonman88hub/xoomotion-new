export type TimedText = { text: string; start: number; end: number };

/** Visual width of one caption line. Latin is narrower than Han, and a word is never cut. */
export const CAPTION_LINE_UNITS = 24;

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
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (!word) continue;
    bucket.push(word);
    const text = bucket.map((item) => item.text).join(language.startsWith("zh") ? "" : " ");
    const next = words[index + 1];
    const midWord = /[A-Za-z0-9]$/.test(word.text) && Boolean(next && /^[A-Za-z0-9]/.test(next.text));
    const ended = /[.!?。！？]$/.test(word.text.trim());
    if (!midWord && (ended || glyphUnits(text) >= CAPTION_LINE_UNITS)) flush();
  }
  flush();
  return cues.filter((cue) => cue.end > cue.start + 0.05);
}

function splitPhrases(narration: string, language: string) {
  void language;
  const text = narration.replace(/\s+/g, " ").trim();
  const parts = text
    .split(/(?<=[.!?。！？])\s+|(?<=[，,;；])\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  return parts.length > 0 ? parts : [text];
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
  void language;
  const lines = packLines(cue.text, CAPTION_LINE_UNITS);
  if (lines.length <= 2) return [{ ...cue, text: lines.join("\n") }];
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

function packLines(text: string, maxUnits: number) {
  const tokens = text.match(/[A-Za-z0-9]+(?:[.'’-][A-Za-z0-9]+)*|\s+|[、，,;；：:]|./g) ?? [text];
  const lines: string[] = [];
  let current = "";
  const push = () => {
    if (current.trim()) lines.push(current.trim());
    current = "";
  };
  for (const token of tokens) {
    if (/^\s+$/.test(token)) {
      if (current && glyphUnits(current + " ") <= maxUnits) current += " ";
      continue;
    }
    if (current && glyphUnits(current + token) > maxUnits) {
      if (/^[、，,;；：:]/.test(token)) {
        current += token;
        push();
        continue;
      }
      push();
    }
    current = current ? `${current}${token}` : token;
  }
  push();
  return lines.length > 0 ? lines : [text.trim()];
}

function glyphUnits(text: string) {
  let units = 0;
  for (const char of text) units += /[A-Za-z0-9]/.test(char) ? 0.62 : 1;
  return units;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
