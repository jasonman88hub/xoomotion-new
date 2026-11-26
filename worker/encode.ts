import { explainerTune } from "@/lib/explainer-tune";
import { narrationMusicFilter } from "@/worker/music";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { readEnv } from "@/lib/env";
import { run } from "@/worker/exec";

const fps = 30;

/** Filter graph used when a job has a music bed. See worker/music.ts. */
export const musicMixFilter = narrationMusicFilter;

export async function encodeStill(input: {
  imagePath: string;
  audioPath: string;
  outputPath: string;
  width: number;
  height: number;
  zoom: boolean;
}) {
  const duration = await probeDuration(input.audioPath);
  const frames = Math.max(fps, Math.round(duration * fps));
  const zoom = explainerTune.kenBurnsZoom;
  const drift = explainerTune.kenBurnsDriftPx;
  const filter = input.zoom
    ? `zoompan=z='min(1+${zoom}*on/${frames}\\,${1 + zoom})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)+${drift}*on/${frames}':d=${frames}:s=${input.width}x${input.height}:fps=${fps}`
    : `scale=${input.width}:${input.height},fps=${fps}`;
  await run(ffmpeg(), [
    "-y",
    "-loop",
    "1",
    "-i",
    input.imagePath,
    "-i",
    input.audioPath,
    "-t",
    duration.toFixed(3),
    "-vf",
    filter,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(fps),
    "-c:a",
    "aac",
    "-ar",
    "44100",
    "-ac",
    "2",
    "-shortest",
    "-movflags",
    "+faststart",
    input.outputPath,
  ]);
}

export async function encodeHold(input: {
  imagePath: string;
  outputPath: string;
  width: number;
  height: number;
  seconds: number;
}) {
  await run(ffmpeg(), [
    "-y",
    "-loop",
    "1",
    "-i",
    input.imagePath,
    "-f",
    "lavfi",
    "-t",
    String(input.seconds),
    "-i",
    "anullsrc=channel_layout=stereo:sample_rate=44100",
    "-t",
    String(input.seconds),
    "-vf",
    `scale=${input.width}:${input.height},fps=${fps}`,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-shortest",
    "-movflags",
    "+faststart",
    input.outputPath,
  ]);
}

export async function concatCrossfade(clips: string[], outputPath: string) {
  if (clips.length < 2) {
    await concatClips(clips, outputPath);
    return;
  }
  const durations: number[] = [];
  for (const clip of clips) durations.push(await probeDuration(clip));
  const shortest = Math.min(...durations);
  const transition = Math.min(explainerTune.transitionSec, Math.max(0.15, shortest / 3));
  const args = ["-y"];
  for (const clip of clips) args.push("-i", clip);
  const filters: string[] = [];
  let video = "[0:v]";
  let audio = "[0:a]";
  let offset = durations[0] - transition;
  for (let index = 1; index < clips.length; index += 1) {
    const videoOut = index === clips.length - 1 ? "[vout]" : `[v${index}]`;
    const audioOut = index === clips.length - 1 ? "[aout]" : `[a${index}]`;
    filters.push(
      `${video}[${index}:v]xfade=transition=fade:duration=${transition.toFixed(3)}:offset=${Math.max(0, offset).toFixed(3)}${videoOut}`,
    );
    filters.push(`${audio}[${index}:a]acrossfade=d=${transition.toFixed(3)}${audioOut}`);
    video = videoOut;
    audio = audioOut;
    offset += durations[index] - transition;
  }
  args.push(
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[vout]",
    "-map",
    "[aout]",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-ar",
    "44100",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    outputPath,
  );
  await run(ffmpeg(), args);
}

export async function concatClips(clips: string[], outputPath: string) {
  const list = clips.map((clip) => `file '${clip.replace(/'/g, "'\\''")}'`).join("\n");
  const listPath = `${outputPath}.txt`;
  await writeFile(listPath, list);
  await run(ffmpeg(), ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", "-movflags", "+faststart", outputPath]);
}

export async function probeDuration(file: string) {
  const raw = await run(ffprobe(), [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "csv=p=0",
    file,
  ]);
  const duration = Number(raw.trim());
  return Number.isFinite(duration) && duration > 0.4 ? duration : 2;
}

function ffmpeg() {
  return readEnv("FFMPEG_PATH") ?? "ffmpeg";
}

function ffprobe() {
  return readEnv("FFPROBE_PATH") ?? "ffprobe";
}

export function clipName(dir: string, language: string, format: string, index: number) {
  return path.join(dir, `${language}-${format.replace(":", "x")}-${index}.mp4`);
}
