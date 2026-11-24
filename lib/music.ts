export const musicIds = ["tech", "warm", "corporate", "none"] as const;
export type MusicId = (typeof musicIds)[number];

/** Pre-selected on the new-video form. Change it before drafting if you want another bed, or none. */
export const DEFAULT_MUSIC: MusicId = "tech";

export function isMusicId(value: string): value is MusicId {
  return (musicIds as readonly string[]).includes(value);
}

export type MusicCatalogTrack = {
  id: string;
  mood: "tech" | "warm" | "corporate";
  choice: Exclude<MusicId, "none">;
  title: string;
  sourceLibrary: string;
  licenseType: string;
  licenseUrl: string;
  durationSec: number;
  fileKey: string;
  previewPath: string;
};

/**
 * Catalog metadata only. These rows describe where a royalty-free file will live in R2.
 * No audio is downloaded or committed.
 */
export const musicCatalog: MusicCatalogTrack[] = [
  {
    id: "tech-upbeat",
    mood: "tech",
    choice: "tech",
    title: "Tech upbeat",
    sourceLibrary: "Pixabay Music",
    licenseType: "Pixabay Content License",
    licenseUrl: "https://pixabay.com/service/license-summary/",
    durationSec: 96,
    fileKey: "music/tech/tech-upbeat.mp3",
    previewPath: "/audio/placeholders/tech-upbeat.mp3",
  },
  {
    id: "warm-story",
    mood: "warm",
    choice: "warm",
    title: "Warm storytelling",
    sourceLibrary: "FreePD",
    licenseType: "CC0",
    licenseUrl: "https://freepd.com/",
    durationSec: 104,
    fileKey: "music/warm/warm-story.mp3",
    previewPath: "/audio/placeholders/warm-story.mp3",
  },
  {
    id: "calm-corporate",
    mood: "corporate",
    choice: "corporate",
    title: "Calm corporate",
    sourceLibrary: "YouTube Audio Library",
    licenseType: "YouTube Audio Library, commercial use",
    licenseUrl: "https://www.youtube.com/audiolibrary",
    durationSec: 90,
    fileKey: "music/corporate/calm-corporate.mp3",
    previewPath: "/audio/placeholders/calm-corporate.mp3",
  },
];

export function musicPreviewPath(id: MusicId) {
  return musicCatalog.find((track) => track.choice === id)?.previewPath ?? null;
}
