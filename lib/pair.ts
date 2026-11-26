import { resolveMusicRequest, type StoredMusicId } from "@/lib/music";
import type { CreditTier } from "@/lib/tiers";
import { extendedVoices, isVoiceChoice, pack1Voices, type VoiceChoice } from "@/lib/voices";

export function voicesForTier(tier: CreditTier): VoiceChoice[] {
  return tier === "pack1" ? [...pack1Voices] : [...extendedVoices];
}

/** $9.90 stores female/male. Upper packs use the four sampled voices, and those two ids are the young pair. */
export function voiceForTier(stored: string | null | undefined, tier: CreditTier): VoiceChoice {
  const allowed = voicesForTier(tier);
  let choice = stored ?? "";
  if (tier !== "pack1" && choice === "female") choice = "young-woman";
  if (tier !== "pack1" && choice === "male") choice = "young-man";
  if (isVoiceChoice(choice) && allowed.includes(choice)) return choice;
  return allowed[0];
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
  let requested = input.voice ?? "";
  if (input.tier !== "pack1" && requested === "female") requested = "young-woman";
  if (input.tier !== "pack1" && requested === "male") requested = "young-man";
  const voice = isVoiceChoice(requested) && allowed.includes(requested) ? requested : null;
  if (!voice) return { ok: false, reason: "voice" };
  return { ok: true, musicId: music.musicId, voice, burnCaptions: input.captions };
}
