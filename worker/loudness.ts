import { readEnv } from "@/lib/env";
import { parseLoudnormLufs } from "@/lib/delivery-qa";
import { runCaptured } from "@/worker/exec";

/** Integrated loudness of a finished file. Null when ffmpeg does not return a report. */
export async function measureIntegratedLufs(file: string) {
  const { stderr } = await runCaptured(ffmpeg(), [
    "-i",
    file,
    "-af",
    "loudnorm=I=-14:TP=-1:LRA=11:print_format=json",
    "-f",
    "null",
    "-",
  ]);
  return parseLoudnormLufs(stderr);
}

function ffmpeg() {
  return readEnv("FFMPEG_PATH") ?? "ffmpeg";
}
