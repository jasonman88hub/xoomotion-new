import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { applySoundtrack } from "@/worker/soundtrack";
import { concatCrossfade } from "@/worker/encode";
import { run } from "@/worker/exec";

/**
 * Peak RSS of the final 1080p concat and audio mix. Scene clips are already
 * encoded; this is the step that previously held every clip in one filter graph.
 */
test("final encode stays under 700MB for a 70s and a 120s 1080p film", { timeout: 900_000 }, async () => {
  const root = await mkdtemp(path.join(tmpdir(), "xoomotion-rss-"));
  try {
    const seventy = await measureFilm(root, "70s", 7, 10);
    const oneTwenty = await measureFilm(root, "120s", 12, 10);
    console.log(`encode-rss 70s=${seventy.toFixed(1)}MB 120s=${oneTwenty.toFixed(1)}MB`);
    assert.ok(seventy < 700, `70s peak RSS ${seventy.toFixed(1)}MB`);
    assert.ok(oneTwenty < 700, `120s peak RSS ${oneTwenty.toFixed(1)}MB`);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

async function measureFilm(root: string, name: string, clips: number, secondsEach: number) {
  const dir = path.join(root, name);
  await run("mkdir", ["-p", dir]);
  const bed = path.join(dir, "bed.mp3");
  await run("ffmpeg", [
    "-y",
    "-threads",
    "1",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=220:sample_rate=44100",
    "-t",
    "30",
    "-c:a",
    "libmp3lame",
    "-q:a",
    "6",
    bed,
  ]);
  const paths: string[] = [];
  for (let index = 0; index < clips; index += 1) {
    const file = path.join(dir, `clip-${index}.mp4`);
    await run("ffmpeg", [
      "-y",
      "-threads",
      "1",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=1920x1080:rate=30",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=44100",
      "-t",
      String(secondsEach),
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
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
      "-shortest",
      file,
    ]);
    paths.push(file);
  }
  const output = path.join(dir, "film.mp4");
  const peakKb = await peakFfmpegKb(async () => {
    await concatCrossfade(paths, output);
    await applySoundtrack(output, bed);
  });
  const peakMb = peakKb / 1024;
  console.log(`encode-rss ${name} peak=${peakMb.toFixed(1)}MB`);
  return peakMb;
}

async function peakFfmpegKb(work: () => Promise<void>) {
  let peak = 0;
  let stop = false;
  const sampler = (async () => {
    while (!stop) {
      peak = Math.max(peak, await currentFfmpegKb());
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    peak = Math.max(peak, await currentFfmpegKb());
  })();
  try {
    await work();
  } finally {
    stop = true;
    await sampler;
  }
  return peak;
}

async function currentFfmpegKb() {
  let max = 0;
  const entries = await readdir("/proc");
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    let command = "";
    try {
      command = await readFile(`/proc/${entry}/cmdline`, "utf8");
    } catch {
      continue;
    }
    if (!command.includes("ffmpeg")) continue;
    let status = "";
    try {
      status = await readFile(`/proc/${entry}/status`, "utf8");
    } catch {
      continue;
    }
    const hwm = Number(status.match(/VmHWM:\s+(\d+)/)?.[1] ?? 0);
    const rss = Number(status.match(/VmRSS:\s+(\d+)/)?.[1] ?? 0);
    max = Math.max(max, hwm, rss);
  }
  return max;
}
