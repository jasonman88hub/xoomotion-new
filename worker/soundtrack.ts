import { rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { explainerTune } from "@/lib/explainer-tune";
import { isMusicId, musicCatalog, type MusicId } from "@/lib/music";
import { readCatalogObject } from "@/lib/storage";
import { readEnv } from "@/lib/env";
import { probeDuration } from "@/worker/encode";
import { runCaptured } from "@/worker/exec";
import { loudnormFilter, narrationMusicFilter } from "@/worker/music";

export async function materializeMusicBed(musicId: string | null | undefined, directory: string) {
  if (!musicId || musicId === "none") return null;
  if (!isMusicId(musicId)) throw new Error(`Unknown music choice: ${musicId}`);
  const track = musicCatalog.find((item) => item.choice === musicId);
  if (!track) throw new Error(`Music catalog has no ${musicId} track`);
  console.log(`Loading music bed ${track.fileKey}`);
  const bytes = await readCatalogObject(track.fileKey);
  const dest = path.join(directory, `${musicId}-bed.mp3`);
  await writeFile(dest, bytes);
  return dest;
}

export async function applySoundtrack(videoPath: string, bedPath: string | null) {
  const duration = await probeDuration(videoPath);
  const fadeAt = Math.max(0, duration - explainerTune.musicFadeOutSec);
  const mix = bedPath ? narrationMusicFilter(fadeAt) : "";
  const measured = await measureLoudness(videoPath, bedPath, mix);
  const normal = loudnormFilter(measured);
  const filter = bedPath ? `${mix},[mix]${normal}[aout]` : `[0:a]${normal}[aout]`;
  const out = `${videoPath}.loud.mp4`;
  const args = ["-y", "-i", videoPath];
  if (bedPath) args.push("-stream_loop", "-1", "-i", bedPath);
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
  const args = ["-i", videoPath];
  if (bedPath) args.push("-stream_loop", "-1", "-i", bedPath);
  args.push("-filter_complex", filter, "-f", "null", "-");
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

export function musicChoice(value: string | null | undefined): MusicId | "none" {
  if (value === "none") return "none";
  if (value && isMusicId(value)) return value;
  return "tech";
}
