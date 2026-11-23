export const voiceOptions = [
  { id: "avery", group: "en" },
  { id: "jordan", group: "en" },
  { id: "lin", group: "zh" },
  { id: "chen", group: "zh" },
] as const;

export type VoiceId = (typeof voiceOptions)[number]["id"];

export function isVoiceId(value: string): value is VoiceId {
  return voiceOptions.some((voice) => voice.id === value);
}

export function defaultVoice(language: string): VoiceId {
  return language.startsWith("zh") ? "lin" : "avery";
}
