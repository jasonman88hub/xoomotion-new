import { readEnv } from "@/lib/env";
import { isVideoLanguage, type VideoLanguage } from "@/lib/script/types";
import { isVoiceChoice, type VoiceChoice } from "@/lib/voices";

export type VideoLanguageProfile = {
  id: VideoLanguage;
  englishName: string;
  /** HeyGen TTS `language` and the public voice-list filter. */
  heygen: string;
  /** Locale sent to the voice list when HeyGen publishes one. */
  heygenLocale?: string;
  /** espeak-ng `-v` voice name. */
  espeak: string;
  direction: "ltr" | "rtl";
};

/**
 * Video languages, also used as the site UI locales in lib/locales.ts.
 * This list is the languages xooer.com advertises (hreflang), plus Thai and Vietnamese.
 * Codes: en-US, zh-CN, zh-TW, es-ES, ar-SA, pt-PT, ru-RU, ja-JP, ko-KR, sv-SE, plus th and vi.
 */
export const videoLanguageProfiles: Record<VideoLanguage, VideoLanguageProfile> = {
  en: { id: "en", englishName: "English", heygen: "en", heygenLocale: "en-US", espeak: "en-us", direction: "ltr" },
  "zh-CN": { id: "zh-CN", englishName: "Simplified Chinese", heygen: "zh", heygenLocale: "zh-CN", espeak: "cmn", direction: "ltr" },
  "zh-TW": { id: "zh-TW", englishName: "Traditional Chinese", heygen: "zh", espeak: "cmn", direction: "ltr" },
  ja: { id: "ja", englishName: "Japanese", heygen: "ja", heygenLocale: "ja-JP", espeak: "ja", direction: "ltr" },
  ko: { id: "ko", englishName: "Korean", heygen: "ko", espeak: "ko", direction: "ltr" },
  th: { id: "th", englishName: "Thai", heygen: "th", heygenLocale: "th-TH", espeak: "th", direction: "ltr" },
  vi: { id: "vi", englishName: "Vietnamese", heygen: "vi", espeak: "vi", direction: "ltr" },
  es: { id: "es", englishName: "Spanish", heygen: "es", heygenLocale: "es-ES", espeak: "es", direction: "ltr" },
  pt: { id: "pt", englishName: "Portuguese", heygen: "pt", espeak: "pt", direction: "ltr" },
  ar: { id: "ar", englishName: "Arabic", heygen: "ar", heygenLocale: "ar-001", espeak: "ar", direction: "rtl" },
  ru: { id: "ru", englishName: "Russian", heygen: "ru", heygenLocale: "ru-RU", espeak: "ru", direction: "ltr" },
  sv: { id: "sv", englishName: "Swedish", heygen: "sv", espeak: "sv", direction: "ltr" },
};

export const captionFontFamily =
  "Noto Sans, Noto Sans Thai, Noto Sans CJK SC, Noto Sans CJK TC, Noto Sans CJK JP, Noto Sans CJK KR, Noto Naskh Arabic, Noto Sans Arabic, DejaVu Sans, sans-serif";

export function textDirection(language: string | null | undefined): "ltr" | "rtl" {
  if (language && isVideoLanguage(language)) return videoLanguageProfiles[language].direction;
  return "ltr";
}

export function heygenVoiceEnvName(language: VideoLanguage): string {
  return `HEYGEN_VOICE_${language.replace(/-/g, "_").toUpperCase()}`;
}

export function heygenLanguage(language: VideoLanguage): string {
  return videoLanguageProfiles[language].heygen;
}

export function espeakVoice(language: VideoLanguage): string {
  return videoLanguageProfiles[language].espeak;
}

export type EnvReader = (name: string) => string | undefined;

/**
 * Gendered id first when a gender is asked for (`HEYGEN_VOICE_EN_FEMALE`), then the
 * language id, then `HEYGEN_VOICE_ZH` for either Chinese locale.
 */
export function voiceFromEnv(
  language: VideoLanguage,
  read: EnvReader = readEnv,
  choice?: VoiceChoice,
): string | undefined {
  if (choice) {
    const suffix = choice.toUpperCase().replace(/-/g, "_");
    const named = read(`${heygenVoiceEnvName(language)}_${suffix}`);
    if (named) return named;
    if (language === "zh-CN" || language === "zh-TW") {
      const shared = read(`HEYGEN_VOICE_ZH_${suffix}`);
      if (shared) return shared;
    }
  }
  const specific = read(heygenVoiceEnvName(language));
  if (specific) return specific;
  if (language === "zh-CN" || language === "zh-TW") return read("HEYGEN_VOICE_ZH");
  return undefined;
}

export function resolveVoiceChoice(value: string | null | undefined): VoiceChoice | null {
  if (value && isVoiceChoice(value)) return value;
  if (value === "young_woman") return "young-woman";
  return null;
}

export type HeygenListedVoice = {
  voice_id?: string;
  language?: string | null;
  locale?: string | null;
  gender?: string | null;
  status?: string | null;
};

/** Public voices are ranked best-first. Prefer the requested locale, then the requested gender. */
export function pickHeygenVoice(
  voices: HeygenListedVoice[],
  language: VideoLanguage,
  gender?: VoiceChoice,
): string | null {
  const usable = voices.filter((voice) => {
    if (!voice.voice_id) return false;
    if (!voice.status) return true;
    return voice.status === "ACTIVE";
  });
  if (usable.length === 0) return null;
  const wanted = gender ?? "female";
  const gendered = usable.filter((voice) => (voice.gender ?? "").toLowerCase() === wanted);
  const pool = gendered.length > 0 ? gendered : usable;
  const locale = videoLanguageProfiles[language].heygenLocale?.toLowerCase();
  const localeHit = locale
    ? pool.find((voice) => (voice.locale ?? "").toLowerCase() === locale)
    : undefined;
  if (localeHit?.voice_id) return localeHit.voice_id;
  if (gendered.length === 0 && wanted === "male" && pool.length > 1) return pool[1]?.voice_id ?? null;
  return pool[0]?.voice_id ?? null;
}
