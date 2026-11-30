import { explainerTune } from "@/lib/explainer-tune";
import { LONG_SEGMENT_SCENES, segmentBounds } from "@/lib/long-video";
import { narrationMusicFilter } from "@/worker/music";
import { unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { readEnv } from "@/lib/env";
import { run } from "@/worker/exec";

const fps = 30;

/** One encoder thread. A 2GB machine cannot hold a multi-clip 1080p filter graph. */
function memoryArgs() {
  return ["-threads", "1", "-filter_threads", "1"];
}

function videoAudioArgs() {
  return [
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-ar",
    "44100",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
  ];
}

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
    ...memoryArgs(),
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
    "-r",
    String(fps),
    ...videoAudioArgs(),
    "-shortest",
    input.outputPath,
  ]);
}

/** Adds quiet time at the end of a narration file. This does not change the speaking rate. */
export async function appendSilence(audioPath: string, seconds: number) {
  if (seconds <= 0) return audioPath;
  const padded = `${audioPath}.pause.m4a`;
  await run(ffmpeg(), [
    "-y",
    ...memoryArgs(),
    "-i",
    audioPath,
    "-af",
    `apad=pad_dur=${seconds.toFixed(3)}`,
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-ar",
    "44100",
    "-ac",
    "2",
    padded,
  ]);
  return padded;
}

/**
 * One-second cover with a slow push-in. The hold length does not change.
 * The picture starts on the full frame and moves about 4 percent.
 */
export async function encodeCoverMotion(input: {
  imagePath: string;
  outputPath: string;
  width: number;
  height: number;
  seconds: number;
}) {
  const frames = Math.max(fps, Math.round(input.seconds * fps));
  const zoom = 0.04;
  const filter = `zoompan=z='min(1+${zoom}*on/${frames}\\,${(1 + zoom).toFixed(3)})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${input.width}x${input.height}:fps=${fps}`;
  await run(ffmpeg(), [
    "-y",
    ...memoryArgs(),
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
    filter,
    ...videoAudioArgs(),
    "-shortest",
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
    ...memoryArgs(),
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
    ...videoAudioArgs(),
    "-shortest",
    input.outputPath,
  ]);
}

/**
 * Crossfades two clips at a time, then joins the pieces with stream copy.
 * One filter graph of every 1080p scene exceeds the 2GB worker.
 */
export async function encodeCaptionedStill(input: {
  imagePath: string;
  audioPath: string;
  outputPath: string;
  width: number;
  height: number;
  zoom: boolean;
  overlays: { png: string; start: number; end: number }[];
}) {
  if (input.overlays.length === 0) {
    await encodeStill(input);
    return;
  }
  const duration = await probeDuration(input.audioPath);
  const frames = Math.max(fps, Math.round(duration * fps));
  const zoom = explainerTune.kenBurnsZoom;
  const drift = explainerTune.kenBurnsDriftPx;
  const base = input.zoom
    ? `zoompan=z='min(1+${zoom}*on/${frames}\\,${1 + zoom})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)+${drift}*on/${frames}':d=${frames}:s=${input.width}x${input.height}:fps=${fps}`
    : `scale=${input.width}:${input.height},fps=${fps}`;
  const args = ["-y", ...memoryArgs(), "-loop", "1", "-i", input.imagePath, "-i", input.audioPath];
  for (const overlay of input.overlays) args.push("-loop", "1", "-i", overlay.png);
  let chain = `[0:v]${base}[base0]`;
  input.overlays.forEach((overlay, index) => {
    const start = Math.max(0, overlay.start).toFixed(3);
    const end = Math.max(overlay.start + 0.05, overlay.end).toFixed(3);
    const next = index === input.overlays.length - 1 ? "vout" : `base${index + 1}`;
    chain += `;[base${index}][${index + 2}:v]overlay=0:0:enable='between(t,${start},${end})'[${next}]`;
  });
  await run(ffmpeg(), [
    ...args,
    "-filter_complex",
    chain,
    "-map",
    "[vout]",
    "-map",
    "1:a",
    "-t",
    duration.toFixed(3),
    "-r",
    String(fps),
    ...videoAudioArgs(),
    "-shortest",
    input.outputPath,
  ]);
}

export async function concatCrossfade(clips: string[], outputPath: string, transitionSec: number = explainerTune.transitionSec) {
  if (clips.length < 2) {
    await concatClips(clips, outputPath);
    return;
  }
  const durations: number[] = [];
  for (const clip of clips) durations.push(await probeDuration(clip));
  const shortest = Math.min(...durations);
  const transition = Math.min(transitionSec, Math.max(0.15, shortest / 3));
  const parts: string[] = [];
  const temporary: string[] = [];
  try {
    for (let index = 0; index < clips.length; index += 1) {
      const head = index === 0 ? 0 : transition;
      const tail = index === clips.length - 1 ? 0 : transition;
      const body = durations[index] - head - tail;
      if (body > 0.05) {
        const bodyPath = segmentPath(outputPath, `body-${index}`);
        temporary.push(bodyPath);
        await trimEncode(clips[index], head, body, bodyPath);
        parts.push(bodyPath);
      }
      if (index < clips.length - 1) {
        const fadePath = segmentPath(outputPath, `fade-${index}`);
        temporary.push(fadePath);
        await fadePair(clips[index], durations[index], clips[index + 1], transition, fadePath);
        parts.push(fadePath);
      }
    }
    await concatClips(parts, outputPath);
  } finally {
    await Promise.all(temporary.map((file) => unlink(file).catch(() => undefined)));
  }
}

function segmentPath(outputPath: string, name: string) {
  return path.join(path.dirname(outputPath), `.${path.basename(outputPath)}.${name}.mp4`);
}

async function trimEncode(input: string, startSec: number, seconds: number, output: string) {
  await run(ffmpeg(), [
    "-y",
    ...memoryArgs(),
    "-i",
    input,
    "-ss",
    startSec.toFixed(3),
    "-t",
    seconds.toFixed(3),
    ...videoAudioArgs(),
    output,
  ]);
}

async function fadePair(left: string, leftSeconds: number, right: string, transition: number, output: string) {
  const start = Math.max(0, leftSeconds - transition);
  await run(ffmpeg(), [
    "-y",
    ...memoryArgs(),
    "-ss",
    start.toFixed(3),
    "-t",
    transition.toFixed(3),
    "-i",
    left,
    "-t",
    transition.toFixed(3),
    "-i",
    right,
    "-filter_complex",
    `[0:v][1:v]xfade=transition=fade:duration=${transition.toFixed(3)}:offset=0[v];[0:a][1:a]acrossfade=d=${transition.toFixed(3)}[a]`,
    "-map",
    "[v]",
    "-map",
    "[a]",
    ...videoAudioArgs(),
    output,
  ]);
}

/**
 * Crossfade inside small groups, then join the groups with stream copy.
 * A 15-minute 1080p graph does not fit in 2048MB.
 */
export async function concatInSegments(
  clips: string[],
  outputPath: string,
  transitionSec: number,
  segmentSize = LONG_SEGMENT_SCENES,
) {
  if (clips.length <= segmentSize) {
    await concatCrossfade(clips, outputPath, transitionSec);
    return;
  }
  const segments: string[] = [];
  try {
    for (const [index, bound] of segmentBounds(clips.length, segmentSize).entries()) {
      const slice = clips.slice(bound.start, bound.end);
      const segment = segmentPath(outputPath, `seg-${index}`);
      await concatCrossfade(slice, segment, transitionSec);
      segments.push(segment);
      await Promise.all(slice.map((file) => unlink(file).catch(() => undefined)));
    }
    await concatClips(segments, outputPath);
  } finally {
    await Promise.all(segments.map((file) => unlink(file).catch(() => undefined)));
  }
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

/**
 * Replace the opening cover and keep the rest of the picture.
 * The original audio is copied, so integrated loudness stays where the mix left it.
 */
export async function swapOpeningCover(input: {
  videoPath: string;
  imagePath: string;
  outputPath: string;
  width: number;
  height: number;
  coverSec: number;
}) {
  const duration = await probeDuration(input.videoPath);
  const cover = Math.min(input.coverSec, Math.max(0.5, duration - 0.35));
  const fade = Math.min(0.2, cover / 3);
  const restStart = Math.max(0, cover - fade);
  await run(ffmpeg(), [
    "-y",
    ...memoryArgs(),
    "-loop",
    "1",
    "-i",
    input.imagePath,
    "-i",
    input.videoPath,
    "-filter_complex",
    [
      `[0:v]scale=${input.width}:${input.height}:force_original_aspect_ratio=increase,crop=${input.width}:${input.height},zoompan=z='min(1+0.04*on/${Math.max(1, Math.round(cover * fps) - 1)}\\,1.040)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${Math.max(fps, Math.round(cover * fps))}:s=${input.width}x${input.height}:fps=${fps},format=yuv420p,trim=duration=${cover.toFixed(3)},setpts=PTS-STARTPTS[cover]`,
      `[1:v]trim=start=${restStart.toFixed(3)},setpts=PTS-STARTPTS,fps=${fps},format=yuv420p[rest]`,
      `[cover][rest]xfade=transition=fade:duration=${fade.toFixed(3)}:offset=${Math.max(0, cover - fade).toFixed(3)}[v]`,
    ].join(";"),
    "-map",
    "[v]",
    "-map",
    "1:a",
    "-t",
    duration.toFixed(3),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "copy",
    "-movflags",
    "+faststart",
    input.outputPath,
  ]);
}

export function clipName(dir: string, language: string, format: string, index: number) {
  return path.join(dir, `${language}-${format.replace(":", "x")}-${index}.mp4`);
}
