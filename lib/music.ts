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
 * FreePD public-domain tracks, mirrored at archive.org/details/freepd.
 * The files in public/audio/placeholders are the beds the preview button plays.
 * The worker reads the same audio from the R2 fileKey and fails the render if it is missing.
 */
export const musicCatalog: MusicCatalogTrack[] = [
  {
    id: "tech-upbeat",
    mood: "tech",
    choice: "tech",
    title: "Tech upbeat",
    sourceLibrary: "FreePD public domain: Screen Saver by Kevin MacLeod (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/upbeat/Screen%20Saver.mp3",
    durationSec: 90,
    fileKey: "music/tech/tech-upbeat.mp3",
    previewPath: "/audio/placeholders/tech-upbeat.mp3",
  },
  {
    id: "warm-story",
    mood: "warm",
    choice: "warm",
    title: "Warm storytelling",
    sourceLibrary: "FreePD public domain: The Story by Alexander Nakarada (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/world/The%20Story.mp3",
    durationSec: 90,
    fileKey: "music/warm/warm-story.mp3",
    previewPath: "/audio/placeholders/warm-story.mp3",
  },
  {
    id: "calm-corporate",
    mood: "corporate",
    choice: "corporate",
    title: "Calm corporate",
    sourceLibrary: "FreePD public domain: Calm Sketch for Piano by Kevin MacLeod (archive.org/details/freepd)",
    licenseType: "CC0 1.0",
    licenseUrl: "https://archive.org/download/freepd/Page2/Calm%20Sketch%20for%20Piano.mp3",
    durationSec: 64,
    fileKey: "music/corporate/calm-corporate.mp3",
    previewPath: "/audio/placeholders/calm-corporate.mp3",
  },
];

export function musicPreviewPath(id: MusicId) {
  return musicCatalog.find((track) => track.choice === id)?.previewPath ?? null;
}
