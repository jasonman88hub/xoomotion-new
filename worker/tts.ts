import { writeFile } from "node:fs/promises";
import { readEnv } from "@/lib/env";
import { heygenLanguage, type VideoLanguage } from "@/lib/script/types";
import { run } from "@/worker/exec";

const defaultVoice = "83548de556df48ba8c09c42a57c51d85";

export async function synthesize(input: {
  text: string;
  language: VideoLanguage;
  outputBase: string;
}) {
  if (readEnv("HEYGEN_API_KEY")) {
    const outputPath = `${input.outputBase}.mp3`;
    await heygenSpeak({ ...input, outputPath });
    return { provider: "heygen" as const, path: outputPath };
  }
  const outputPath = `${input.outputBase}.wav`;
  await espeak({ ...input, outputPath });
  return { provider: "espeak" as const, path: outputPath };
}

async function heygenSpeak(input: { text: string; language: VideoLanguage; outputPath: string }) {
  const key = readEnv("HEYGEN_API_KEY");
  if (!key) throw new Error("HEYGEN_API_KEY is not set");
  const voiceId =
    input.language === "en"
      ? (readEnv("HEYGEN_VOICE_EN") ?? defaultVoice)
      : (readEnv("HEYGEN_VOICE_ZH") ?? defaultVoice);
  const response = await fetch("https://api.heygen.com/v3/models/audio/tts", {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({
      model: readEnv("HEYGEN_TTS_MODEL") ?? "heygen-voice-1-turbo-free",
      voice_id: voiceId,
      text: input.text,
      language: heygenLanguage(input.language),
      output_format: { encoding: "mp3", sample_rate_hertz: 44100, bitrate_bps: 128000 },
    }),
    signal: AbortSignal.timeout(60000),
  });
  const payload = (await response.json()) as { data?: { audio_url?: string }; error?: { message?: string } };
  if (!response.ok || !payload.data?.audio_url) {
    throw new Error(payload.error?.message || `HeyGen TTS failed (${response.status})`);
  }
  const audio = await fetch(payload.data.audio_url);
  if (!audio.ok) throw new Error(`HeyGen audio download failed (${audio.status})`);
  await writeFile(input.outputPath, Buffer.from(await audio.arrayBuffer()));
}

async function espeak(input: { text: string; language: VideoLanguage; outputPath: string }) {
  const voice = input.language === "en" ? "en-us" : "cmn";
  await run(readEnv("ESPEAK_PATH") ?? "espeak-ng", ["-v", voice, "-s", "148", "-w", input.outputPath, input.text]);
}
