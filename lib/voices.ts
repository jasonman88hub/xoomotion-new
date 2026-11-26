import { readEnv } from "@/lib/env";
import { isVideoLanguage, type VideoLanguage } from "@/lib/script/types";
import { heygenVoiceEnvName, voiceFromEnv } from "@/lib/video-language";

/** $9.90 pack. */
export const pack1Voices = ["female", "male"] as const;
/** $24.90 and $39.90. */
export const extendedVoices = ["young-woman", "young-man", "deep-male", "mature-female"] as const;
export const voiceChoices = [...pack1Voices, ...extendedVoices] as const;
export type VoiceChoice = (typeof voiceChoices)[number];

const envSuffix: Record<VoiceChoice, string> = {
  female: "FEMALE",
  male: "MALE",
  "young-woman": "YOUNG_WOMAN",
  "young-man": "YOUNG_MAN",
  "deep-male": "DEEP_MALE",
  "mature-female": "MATURE_FEMALE",
};

export function isVoiceChoice(value: string): value is VoiceChoice {
  return (voiceChoices as readonly string[]).includes(value);
}

export function isPack1Voice(value: string): value is (typeof pack1Voices)[number] {
  return value === "female" || value === "male";
}

export function defaultVoice(): VoiceChoice {
  return "female";
}

/** Env name such as HEYGEN_VOICE_EN_YOUNG_WOMAN. Falls back to HEYGEN_VOICE_EN. */
export function voiceEnvName(language: VideoLanguage, choice: VoiceChoice) {
  return `${heygenVoiceEnvName(language)}_${envSuffix[choice]}`;
}

/** HeyGen voice id for this language and choice, or the logical choice when no env id is set. */
export function storedVoiceId(language: string, choice: VoiceChoice): string {
  if (!isVideoLanguage(language)) return choice;
  return voiceFromEnv(language, readEnv, choice) ?? choice;
}
