import { writeFile } from "node:fs/promises";
import { MISSING_NARRATION_MESSAGE } from "@/lib/delivery-qa";
import { readEnv } from "@/lib/env";
import { chunkSpeech, TTS_CHUNK_CHARS } from "@/lib/long-video";
import { concatClips, probeDuration } from "@/worker/encode";
import { explainerTune } from "@/lib/explainer-tune";
import { speakForTts } from "@/lib/pronunciation";
import type { VideoLanguage } from "@/lib/script/types";
import {
  espeakVoice,
  heygenLanguage,
  pickHeygenVoice,
  videoLanguageProfiles,
  resolveVoiceChoice,
  voiceFromEnv,
  type HeygenListedVoice,
} from "@/lib/video-language";
import {
  assertEspeakFallbackDisabledInProduction,
  currentVoicePolicyEnv,
  espeakFallbackAllowed,
} from "@/lib/voice-policy";
import type { VoiceChoice } from "@/lib/voices";
import { run } from "@/worker/exec";

const voiceCache = new Map<string, string | null>();

export type SpeechWord = { text: string; start: number; end: number };

export async function synthesize(input: {
  text: string;
  language: VideoLanguage;
  outputBase: string;
  voice?: string | null;
  speed?: number;
  /** Internal long jobs try the free local Kokoro voice before the free HeyGen voice. */
  preferLocal?: boolean;
}) {
  assertEspeakFallbackDisabledInProduction();
  const spoken = { ...input, text: speakForTts(input.text) };
  if (!spoken.text.trim()) throw new Error(MISSING_NARRATION_MESSAGE);
  const localVoice = input.preferLocal ? kokoroEndpoint() : null;
  if (localVoice) {
    const outputPath = `${spoken.outputBase}.wav`;
    try {
      await kokoroSpeak(spoken.text, outputPath, localVoice);
      return { provider: "kokoro" as const, path: outputPath, words: [] as SpeechWord[] };
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Kokoro failed";
      console.error(`Kokoro unavailable (${detail}). Using the free premium voice.`);
    }
  }
  const choice = resolveVoiceChoice(input.voice);
  const directVoiceId = input.voice && !choice ? input.voice : null;
  const allowMachineVoice = espeakFallbackAllowed(currentVoicePolicyEnv());
  if (readEnv("HEYGEN_API_KEY")) {
    const voiceId = directVoiceId ?? (await resolveHeygenVoiceId(spoken.language, listHeygenVoices, choice ?? "female"));
    if (!voiceId) {
      if (allowMachineVoice) return speakWithEspeak(spoken);
      throw new Error("Premium voice is unavailable: HeyGen has no voice for this language. This video was not delivered.");
    }
    const outputPath = `${spoken.outputBase}.mp3`;
    try {
      const words = await heygenSpeak({ ...spoken, outputPath, voiceId, speed: input.speed });
      return { provider: "heygen" as const, path: outputPath, words };
    } catch (error) {
      const detail = error instanceof Error ? error.message : "HeyGen failed";
      throw new Error(`Premium voice failed (${detail}). This video was not delivered.`);
    }
  }
  if (allowMachineVoice) return speakWithEspeak(spoken);
  throw new Error("Premium voice is unavailable: HeyGen credentials are missing. This video was not delivered.");
}

function speakWithEspeak(spoken: { text: string; language: VideoLanguage; outputBase: string }) {
  const outputPath = `${spoken.outputBase}.wav`;
  return espeak({ ...spoken, outputPath }).then(() => ({ provider: "espeak" as const, path: outputPath, words: [] as SpeechWord[] }));
}

export async function resolveHeygenVoiceId(
  language: VideoLanguage,
  list: (language: VideoLanguage) => Promise<HeygenListedVoice[]> = listHeygenVoices,
  gender: VoiceChoice = "female",
): Promise<string | null> {
  const fromEnv = voiceFromEnv(language, readEnv, gender);
  if (fromEnv) return fromEnv;
  const cacheKey = `${language}:${gender}`;
  const cacheable = list === listHeygenVoices;
  if (cacheable && voiceCache.has(cacheKey)) return voiceCache.get(cacheKey) ?? null;
  const picked = pickHeygenVoice(await list(language), language, gender);
  if (cacheable) voiceCache.set(cacheKey, picked);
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

export function heygenSpeechBody(input: { text: string; language: VideoLanguage; voiceId: string; model: string; speed?: number }) {
  const speed = input.speed ?? explainerTune.heygenSpeed;
  return {
    model: input.model,
    voice_id: input.voiceId,
    text: input.text,
    language: heygenLanguage(input.language),
    speed: Math.min(0.95, Math.max(0.75, speed)),
    output_format: { encoding: "mp3", sample_rate_hertz: 44100, bitrate_bps: 128000 },
  };
}

export function kokoroEndpoint() {
  const value = readEnv("KOKORO_ENDPOINT")?.trim();
  if (!value || !/^https?:\/\//.test(value)) return null;
  return value;
}

async function heygenSpeak(input: { text: string; language: VideoLanguage; outputPath: string; voiceId: string; speed?: number }) {
  const parts = chunkSpeech(input.text, TTS_CHUNK_CHARS);
  if (parts.length <= 1) return heygenSpeakOnce(input);
  const files: string[] = [];
  const words: SpeechWord[] = [];
  let offset = 0;
  for (const [index, text] of parts.entries()) {
    const outputPath = `${input.outputPath}.part${index}.mp3`;
    const partWords = await heygenSpeakOnce({ ...input, text, outputPath });
    files.push(outputPath);
    for (const word of partWords) words.push({ text: word.text, start: word.start + offset, end: word.end + offset });
    offset += await probeDuration(outputPath);
  }
  await concatClips(files, input.outputPath);
  return words;
}

async function kokoroSpeak(text: string, outputPath: string, endpoint: string) {
  const parts = chunkSpeech(text, TTS_CHUNK_CHARS);
  if (parts.length <= 1) {
    await kokoroOnce(parts[0] ?? "", outputPath, endpoint);
    return;
  }
  const files: string[] = [];
  for (const [index, part] of parts.entries()) {
    const file = `${outputPath}.part${index}.wav`;
    await kokoroOnce(part, file, endpoint);
    files.push(file);
  }
  await concatClips(files, outputPath);
}

async function kokoroOnce(text: string, outputPath: string, endpoint: string) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "audio/wav, audio/mpeg, application/octet-stream" },
    body: JSON.stringify({ text, voice: "af_heart", speed: 1 }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`Kokoro failed (${response.status})`);
  await writeFile(outputPath, Buffer.from(await response.arrayBuffer()));
}

async function heygenSpeakOnce(input: { text: string; language: VideoLanguage; outputPath: string; voiceId: string; speed?: number }) {
  const key = readEnv("HEYGEN_API_KEY");
  if (!key) throw new Error("HEYGEN_API_KEY is not set");
  const response = await fetch("https://api.heygen.com/v3/models/audio/tts", {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify(
      heygenSpeechBody({
        text: input.text,
        language: input.language,
        voiceId: input.voiceId,
        model: readEnv("HEYGEN_TTS_MODEL") ?? "heygen-voice-1-turbo-free",
        speed: input.speed,
      }),
    ),
    signal: AbortSignal.timeout(60000),
  });
  const payload = (await response.json()) as { data?: Record<string, unknown>; error?: { message?: string } };
  const audioUrl = typeof payload.data?.audio_url === "string" ? payload.data.audio_url : "";
  if (!response.ok || !audioUrl) {
    throw new Error(payload.error?.message || `HeyGen TTS failed (${response.status})`);
  }
  const audio = await fetch(audioUrl);
  if (!audio.ok) throw new Error(`HeyGen audio download failed (${audio.status})`);
  await writeFile(input.outputPath, Buffer.from(await audio.arrayBuffer()));
  return readSpeechWords(payload.data);
}

function readSpeechWords(data: Record<string, unknown> | undefined): SpeechWord[] {
  if (!data) return [];
  const raw = data.words ?? data.word_timestamps ?? data.timestamps;
  if (!Array.isArray(raw)) return [];
  const words: SpeechWord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const text = String(record.word ?? record.text ?? "").trim();
    const start = Number(record.start ?? record.start_time ?? record.start_ms);
    const end = Number(record.end ?? record.end_time ?? record.end_ms);
    if (!text || !Number.isFinite(start) || !Number.isFinite(end)) continue;
    const scale = start > 20 ? 0.001 : 1;
    words.push({ text, start: start * scale, end: end * scale });
  }
  return words;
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
