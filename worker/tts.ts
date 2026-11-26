import { writeFile } from "node:fs/promises";
import { readEnv } from "@/lib/env";
import type { VideoLanguage } from "@/lib/script/types";
import {
  espeakVoice,
  heygenLanguage,
  pickHeygenVoice,
  videoLanguageProfiles,
  voiceFromEnv,
  type HeygenListedVoice,
} from "@/lib/video-language";
import { run } from "@/worker/exec";

const voiceCache = new Map<VideoLanguage, string | null>();

export async function synthesize(input: {
  text: string;
  language: VideoLanguage;
  outputBase: string;
}) {
  if (readEnv("HEYGEN_API_KEY")) {
    const voiceId = await resolveHeygenVoiceId(input.language);
    if (voiceId) {
      const outputPath = `${input.outputBase}.mp3`;
      await heygenSpeak({ ...input, outputPath, voiceId });
      return { provider: "heygen" as const, path: outputPath };
    }
  }
  const outputPath = `${input.outputBase}.wav`;
  await espeak({ ...input, outputPath });
  return { provider: "espeak" as const, path: outputPath };
}

export async function resolveHeygenVoiceId(
  language: VideoLanguage,
  list: (language: VideoLanguage) => Promise<HeygenListedVoice[]> = listHeygenVoices,
): Promise<string | null> {
  const fromEnv = voiceFromEnv(language);
  if (fromEnv) return fromEnv;
  const cacheable = list === listHeygenVoices;
  if (cacheable && voiceCache.has(language)) return voiceCache.get(language) ?? null;
  const picked = pickHeygenVoice(await list(language), language);
  if (cacheable) voiceCache.set(language, picked);
  return picked;
}

export async function listHeygenVoices(language: VideoLanguage): Promise<HeygenListedVoice[]> {
  const profile = videoLanguageProfiles[language];
  if (profile.heygenLocale) {
    const localed = await fetchPublicVoices(profile.heygen, profile.heygenLocale);
    if (localed.length > 0) return localed;
  }
  return fetchPublicVoices(profile.heygen);
}

async function fetchPublicVoices(language: string, locale?: string): Promise<HeygenListedVoice[]> {
  const key = readEnv("HEYGEN_API_KEY");
  if (!key) return [];
  const url = new URL("https://api.heygen.com/v3/models/audio/voices");
  url.searchParams.set("type", "public");
  url.searchParams.set("language", language);
  url.searchParams.set("limit", "20");
  if (locale) url.searchParams.set("locale", locale);
  const response = await fetchHeyGen(url, {
    headers: { "x-api-key": key, accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 400) return [];
  if (!response.ok) {
    throw new Error(`HeyGen voice list failed (${response.status})`);
  }
  const payload = (await response.json()) as { data?: HeygenListedVoice[] };
  return Array.isArray(payload.data) ? payload.data : [];
}

async function fetchHeyGen(url: URL, init: RequestInit) {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, init);
      if (response.ok || response.status === 400 || (response.status < 500 && response.status !== 429)) {
        return response;
      }
      lastError = new Error(`HeyGen voice list failed (${response.status})`);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("HeyGen voice list failed");
    }
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
  }
  throw lastError ?? new Error("HeyGen voice list failed");
}

async function heygenSpeak(input: { text: string; language: VideoLanguage; outputPath: string; voiceId: string }) {
  const key = readEnv("HEYGEN_API_KEY");
  if (!key) throw new Error("HEYGEN_API_KEY is not set");
  const response = await fetch("https://api.heygen.com/v3/models/audio/tts", {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({
      model: readEnv("HEYGEN_TTS_MODEL") ?? "heygen-voice-1-turbo-free",
      voice_id: input.voiceId,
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
  await run(readEnv("ESPEAK_PATH") ?? "espeak-ng", [
    "-v",
    espeakVoice(input.language),
    "-s",
    "148",
    "-w",
    input.outputPath,
    input.text,
  ]);
}
