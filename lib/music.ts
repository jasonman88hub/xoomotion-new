import type { CreditTier } from "@/lib/tiers";

export const trackIds = [
  "tech-arpent",
  "tech-chronos",
  "warm-city-sunshine",
  "warm-advertime",
  "corporate-inspiration",
  "corporate-tech-talk",
] as const;

export type TrackId = (typeof trackIds)[number];
export type MusicStyle = "tech" | "warm" | "corporate";

/** What the create form may submit. The server stores a track id, or "none" for narration only. */
export const musicRequestIds = [...trackIds, "random", "none"] as const;
export type MusicRequest = (typeof musicRequestIds)[number];
export type MusicChoice = TrackId | "random";
export type StoredMusicId = TrackId | "none";

/** Pre-selected on the new-video form. The server replaces it with one allowed track. */
export const DEFAULT_MUSIC_REQUEST: MusicRequest = "random";
export const FALLBACK_TRACK: TrackId = "tech-arpent";

const legacyTracks: Record<string, TrackId> = {
  tech: "tech-arpent",
  "tech-upbeat": "tech-arpent",
  warm: "warm-city-sunshine",
  "warm-story": "warm-city-sunshine",
  corporate: "corporate-inspiration",
  "calm-corporate": "corporate-inspiration",
};

export function isTrackId(value: string): value is TrackId {
  return (trackIds as readonly string[]).includes(value);
}

export type MusicCatalogTrack = {
  id: TrackId;
  mood: MusicStyle;
  title: string;
  artist: string;
  minimumTier: CreditTier;
  sourceLibrary: string;
  licenseType: string;
  licenseUrl: string;
  durationSec: number;
  fileKey: string;
  previewPath: string;
};

/**
 * CC0 1.0 beds from the FreePD collection at archive.org/details/freepd.
 * Previews live in public/audio/music. The worker reads the R2 fileKey.
 * Attribution is in public/audio/music/CREDITS.md.
 */
export const musicCatalog: MusicCatalogTrack[] = [
  {
    id: "tech-arpent",
    mood: "tech",
    title: "Arpent",
    artist: "Kevin MacLeod",
    minimumTier: "pack1",
    sourceLibrary: "FreePD public domain: Arpent by Kevin MacLeod (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/electronic/Arpent.mp3",
    durationSec: 139,
    fileKey: "music/tech/tech-arpent.mp3",
    previewPath: "/audio/music/tech-arpent.mp3",
  },
  {
    id: "tech-chronos",
    mood: "tech",
    title: "Chronos",
    artist: "Alexander Nakarada",
    minimumTier: "pack1",
    sourceLibrary: "FreePD public domain: Chronos by Alexander Nakarada (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/electronic/Chronos.mp3",
    durationSec: 115,
    fileKey: "music/tech/tech-chronos.mp3",
    previewPath: "/audio/music/tech-chronos.mp3",
  },
  {
    id: "warm-city-sunshine",
    mood: "warm",
    title: "City Sunshine",
    artist: "Kevin MacLeod",
    minimumTier: "pack3",
    sourceLibrary: "FreePD public domain: City Sunshine by Kevin MacLeod (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/upbeat/City%20Sunshine.mp3",
    durationSec: 128,
    fileKey: "music/warm/warm-city-sunshine.mp3",
    previewPath: "/audio/music/warm-city-sunshine.mp3",
  },
  {
    id: "warm-advertime",
    mood: "warm",
    title: "Advertime",
    artist: "Rafael Krux",
    minimumTier: "pack3",
    sourceLibrary: "FreePD public domain: Advertime by Rafael Krux (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/upbeat/Advertime.mp3",
    durationSec: 98,
    fileKey: "music/warm/warm-advertime.mp3",
    previewPath: "/audio/music/warm-advertime.mp3",
  },
  {
    id: "corporate-inspiration",
    mood: "corporate",
    title: "Inspiration",
    artist: "Rafael Krux",
    minimumTier: "pack6",
    sourceLibrary: "FreePD public domain: Inspiration by Rafael Krux (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/upbeat/Inspiration.mp3",
    durationSec: 126,
    fileKey: "music/corporate/corporate-inspiration.mp3",
    previewPath: "/audio/music/corporate-inspiration.mp3",
  },
  {
    id: "corporate-tech-talk",
    mood: "corporate",
    title: "Tech Talk",
    artist: "Kevin MacLeod",
    minimumTier: "pack6",
    sourceLibrary: "FreePD public domain: Tech Talk by Kevin MacLeod (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/Page2/Tech%20Talk.mp3",
    durationSec: 147,
    fileKey: "music/corporate/corporate-tech-talk.mp3",
    previewPath: "/audio/music/corporate-tech-talk.mp3",
  },
];

const tierRank: Record<CreditTier, number> = { pack1: 1, pack3: 3, pack6: 6 };

export function musicTier(music: string | null | undefined): CreditTier {
  const track = canonicalTrack(music);
  return track ? (musicCatalog.find((item) => item.id === track)?.minimumTier ?? "pack1") : "pack1";
}

export function trackAllowed(id: TrackId, tier: CreditTier) {
  return tierRank[tier] >= tierRank[musicTier(id)];
}

export function tracksForTier(tier: CreditTier): TrackId[] {
  return musicCatalog.filter((track) => trackAllowed(track.id, tier)).map((track) => track.id);
}

/** Old style ids and the previous three filenames keep rendering as the new beds. */
export function canonicalTrack(value: string | null | undefined): TrackId | null {
  if (!value) return null;
  if (isTrackId(value)) return value;
  return legacyTracks[value] ?? null;
}

export function pickTrack(tier: CreditTier, seed: string): TrackId {
  const tracks = tracksForTier(tier);
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return tracks[Math.abs(hash) % tracks.length] ?? FALLBACK_TRACK;
}

export function resolveMusicRequest(input: { requested: string | null | undefined; tier: CreditTier; seed: string }) {
  const raw = (input.requested ?? "").trim() || DEFAULT_MUSIC_REQUEST;
  if (raw === "none") return { ok: true as const, musicId: "none" as const };
  if (raw === "random") return { ok: true as const, musicId: pickTrack(input.tier, input.seed) };
  const track = canonicalTrack(raw);
  if (!track) return { ok: false as const, reason: "unknown" as const };
  if (!trackAllowed(track, input.tier)) return { ok: false as const, reason: "locked" as const };
  return { ok: true as const, musicId: track };
}

/** A stored job id, including the retired names, becomes one bed or narration only. */
export function musicForRender(stored: string | null | undefined, seed: string): StoredMusicId {
  if (stored === "none") return "none";
  const track = canonicalTrack(stored);
  if (track) return track;
  if (stored === "random") return pickTrack("pack1", seed);
  return FALLBACK_TRACK;
}

export function musicDisplayTitle(
  id: string | null | undefined,
  labels: { none: string; random: string; unset: string },
) {
  if (!id) return labels.unset;
  if (id === "none") return labels.none;
  if (id === "random") return labels.random;
  return musicCatalog.find((track) => track.id === canonicalTrack(id))?.title ?? labels.unset;
}
