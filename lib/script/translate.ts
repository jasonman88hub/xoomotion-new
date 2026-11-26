import { readEnv } from "@/lib/env";
import { captionClip } from "@/lib/script/compose";
import type { StoredScript, VideoLanguage, VideoScript } from "@/lib/script/types";
import { isVideoLanguage, videoLanguages } from "@/lib/script/types";
import { videoLanguageProfiles } from "@/lib/video-language";

const pairs: Record<VideoLanguage, string> = {
  en: "en",
  "zh-CN": "zh-CN",
  "zh-TW": "zh-TW",
  ja: "ja",
  ko: "ko",
  th: "th",
  vi: "vi",
  es: "es",
  pt: "pt",
  ar: "ar",
  ru: "ru",
  sv: "sv",
};

export function detectSourceLanguage(text: string): VideoLanguage {
  if (/[\u3040-\u30ff]/.test(text)) return "ja";
  if (/[\uac00-\ud7af]/.test(text)) return "ko";
  if (/[\u0e00-\u0e7f]/.test(text)) return "th";
  if (/[\u0600-\u06ff]/.test(text)) return "ar";
  if (/[\u0400-\u04ff]/.test(text)) return "ru";
  if (/[\u4e00-\u9fff]/.test(text)) return /[臺灣體國門東車書學]/.test(text) ? "zh-TW" : "zh-CN";
  return "en";
}

/** Translate each source line. The result has the same number of lines and no added claims. */
export async function translateLines(lines: string[], target: VideoLanguage, source: VideoLanguage): Promise<string[]> {
  if (target === source || lines.length === 0) return lines;
  const key = readEnv("OPENAI_API_KEY");
  if (key) {
    try {
      return await openAiLines(lines, target, key);
    } catch {
      // The public translator is the fallback when the model is unavailable.
    }
  }
  try {
    return await memoryLines(lines, source, target);
  } catch {
    return lines;
  }
}

export async function scriptInLanguage(script: StoredScript, target: VideoLanguage): Promise<StoredScript> {
  const versions: VideoScript[] = [];
  for (const version of script.versions) {
    const sources = version.scenes.map((scene) => scene.sourceLine || scene.narration);
    const from = detectSourceLanguage(sources.join(" "));
    const translated = await translateLines(sources, target, from);
    versions.push({
      ...version,
      language: target,
      scenes: version.scenes.map((scene, index) => {
        const narration = translated[index] || scene.narration;
        return { ...scene, sourceLine: sources[index], narration, caption: captionClip(narration, target) || scene.caption };
      }),
    });
  }
  return { ...script, versions };
}

async function openAiLines(lines: string[], target: VideoLanguage, key: string) {
  const name = videoLanguageProfiles[target].englishName;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: readEnv("OPENAI_MODEL") ?? "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Translate each string into ${name}. Return JSON {"lines": string[]} with the same length and order. Do not add facts, numbers, names, or sentences. Keep URLs and numbers unchanged.`,
        },
        { role: "user", content: JSON.stringify({ lines }) },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("translate failed");
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("empty translation");
  const parsed = JSON.parse(content) as { lines?: unknown };
  if (!Array.isArray(parsed.lines) || parsed.lines.length !== lines.length) throw new Error("bad translation");
  return parsed.lines.map((line, index) => (typeof line === "string" && line.trim() ? line.trim() : lines[index]!));
}

async function memoryLines(lines: string[], source: VideoLanguage, target: VideoLanguage) {
  const out: string[] = [];
  for (const line of lines) {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(line)}&langpair=${pairs[source]}|${pairs[target]}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("memory failed");
    const payload = (await response.json()) as { responseData?: { translatedText?: string } };
    const text = payload.responseData?.translatedText?.trim();
    out.push(text && !text.startsWith("MYMEMORY WARNING") ? text : line);
  }
  return out;
}

export function isKnownLanguage(value: string): value is VideoLanguage {
  return isVideoLanguage(value) && (videoLanguages as readonly string[]).includes(value);
}
