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
  const filter = input.zoom
    ? `zoompan=z='min(1+0.08*on/${frames}\\,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${input.width}x${input.height}:fps=${fps}`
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
