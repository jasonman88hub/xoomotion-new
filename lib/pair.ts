import { resolveMusicRequest, type StoredMusicId } from "@/lib/music";
import type { CreditTier } from "@/lib/tiers";
import { isVoiceChoice, pack1Voices, voiceChoices, type VoiceChoice } from "@/lib/voices";

export function voicesForTier(tier: CreditTier): VoiceChoice[] {
  return tier === "pack1" ? [...pack1Voices] : [...voiceChoices];
}

/** Music, voice, and burned-in captions chosen on the confirm screen. */
export function pairForRender(input: {
  music: string | null | undefined;
  voice: string | null | undefined;
  captions: boolean;
  tier: CreditTier;
  seed: string;
}):
  | { ok: true; musicId: StoredMusicId; voice: VoiceChoice; burnCaptions: boolean }
  | { ok: false; reason: "music" | "voice" } {
  const music = resolveMusicRequest({ requested: input.music, tier: input.tier, seed: input.seed });
  if (!music.ok) return { ok: false, reason: "music" };
  const allowed = voicesForTier(input.tier);
  const voice = input.voice && isVoiceChoice(input.voice) && allowed.includes(input.voice) ? input.voice : null;
  if (!voice) return { ok: false, reason: "voice" };
  return { ok: true, musicId: music.musicId, voice, burnCaptions: input.captions };
}
