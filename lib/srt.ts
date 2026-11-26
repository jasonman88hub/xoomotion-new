export type SrtCue = { start: number; end: number; text: string };

export function formatSrtStamp(seconds: number) {
  const safe = Math.max(0, seconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const whole = Math.floor(safe % 60);
  const millis = Math.round((safe - Math.floor(safe)) * 1000);
  const pad = (value: number, size = 2) => String(value).padStart(size, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(whole)},${pad(millis, 3)}`;
}

export function buildSrt(cues: SrtCue[]) {
  return cues
    .filter((cue) => cue.text.trim() && cue.end > cue.start)
    .map((cue, index) => `${index + 1}\n${formatSrtStamp(cue.start)} --> ${formatSrtStamp(cue.end)}\n${cue.text.trim()}\n`)
    .join("\n");
}
