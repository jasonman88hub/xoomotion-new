import { rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { explainerTune } from "@/lib/explainer-tune";
import { musicCatalog, musicForRender } from "@/lib/music";
import { readCatalogObject } from "@/lib/storage";
import { readEnv } from "@/lib/env";
import { probeDuration } from "@/worker/encode";
import { runCaptured } from "@/worker/exec";
import { bedCopiesNeeded, fittedBedFilter, loudnormFilter, musicSpansVideo, narrationMusicFilter } from "@/worker/music";

export async function materializeMusicBed(musicId: string | null | undefined, directory: string, seed = directory) {
  const resolved = musicForRender(musicId, seed);
  if (resolved === "none") return null;
  const track = musicCatalog.find((item) => item.id === resolved);
  if (!track) throw new Error(`Music catalog has no ${resolved} track`);
  console.log(`Loading music bed ${track.fileKey}`);
  const bytes = await readCatalogObject(track.fileKey);
  const dest = path.join(directory, `${resolved}-bed.mp3`);
  await writeFile(dest, bytes);
  return dest;
}

export async function fitMusicBed(bedPath: string, videoSeconds: number, directory: string) {
  const bedSeconds = await probeDuration(bedPath);
  const copies = bedCopiesNeeded(bedSeconds, videoSeconds, explainerTune.musicLoopCrossfadeSec);
  const out = path.join(directory, "bed-fitted.wav");
  const args = ["-y", "-threads", "1", "-filter_threads", "1"];
  for (let index = 0; index < copies; index += 1) args.push("-i", bedPath);
  args.push("-filter_complex", fittedBedFilter(bedSeconds, videoSeconds), "-map", "[bed]", "-c:a", "pcm_s16le", out);
  await runCaptured(ffmpeg(), args);
  const fitted = await probeDuration(out);
  if (!musicSpansVideo(fitted, videoSeconds)) {
    throw new Error(
      `Music is ${fitted.toFixed(3)}s and the video is ${videoSeconds.toFixed(3)}s. The bed must match the picture within 0.1s.`,
    );
  }
  return out;
}

export async function applySoundtrack(videoPath: string, bedPath: string | null) {
  const duration = await probeDuration(videoPath);
  const fitted = bedPath ? await fitMusicBed(bedPath, duration, path.dirname(videoPath)) : null;
  const mix = fitted ? narrationMusicFilter(Math.max(0, duration - explainerTune.musicFadeOutSec)) : "";
  const measured = await measureLoudness(videoPath, fitted, mix);
  const normal = loudnormFilter(measured);
  const filter = fitted ? `${mix},[mix]${normal}[aout]` : `[0:a]${normal}[aout]`;
  const out = `${videoPath}.loud.mp4`;
  const args = ["-y", "-threads", "1", "-filter_threads", "1", "-i", videoPath];
  if (fitted) args.push("-i", fitted);
  args.push(
    "-filter_complex",
    filter,
    "-map",
    "0:v",
    "-map",
    "[aout]",
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-ar",
    "44100",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    out,
  );
  await runCaptured(ffmpeg(), args);
  await rename(out, videoPath);
}

async function measureLoudness(videoPath: string, bedPath: string | null, mix: string) {
  const normal = loudnormFilter();
  const filter = bedPath ? `${mix},[mix]${normal}` : `[0:a]${normal}`;
  const args = ["-threads", "1", "-filter_threads", "1", "-i", videoPath];
  if (bedPath) args.push("-i", bedPath);
  args.push("-filter_complex", filter, "-vn", "-f", "null", "-");
  const { stderr } = await runCaptured(ffmpeg(), args);
  const start = stderr.lastIndexOf("{");
  const end = stderr.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Loudness measurement did not return a loudnorm report");
  const parsed = JSON.parse(stderr.slice(start, end + 1)) as {
    input_i?: string;
    input_tp?: string;
    input_lra?: string;
    input_thresh?: string;
    target_offset?: string;
  };
  if (!parsed.input_i || !parsed.input_tp || !parsed.input_lra || !parsed.input_thresh || !parsed.target_offset) {
    throw new Error("Loudness measurement was incomplete");
  }
  return {
    input_i: parsed.input_i,
    input_tp: parsed.input_tp,
    input_lra: parsed.input_lra,
    input_thresh: parsed.input_thresh,
    target_offset: parsed.target_offset,
  };
}

function ffmpeg() {
  return readEnv("FFMPEG_PATH") ?? "ffmpeg";
}

export function musicChoice(value: string | null | undefined) {
  return musicForRender(value, "render");
}
