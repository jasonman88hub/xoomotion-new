import { z } from "zod";

export const videoLanguages = ["en", "zh-CN", "zh-TW"] as const;
export type VideoLanguage = (typeof videoLanguages)[number];

export const sceneSchema = z.object({
  id: z.string(),
  narration: z.string().min(1),
  caption: z.string().min(1),
  focusText: z.string().optional(),
  highlightSelector: z.string().optional(),
  slideIndex: z.number().int().nonnegative().optional(),
  zoom: z.boolean().default(true),
});

export const videoScriptSchema = z.object({
  title: z.string().min(1),
  language: z.enum(videoLanguages),
  scenes: z.array(sceneSchema).min(1),
  endCard: z.object({
    headline: z.string().min(1),
    url: z.string().min(1),
    contact: z.string().min(1),
    logoText: z.string().min(1),
  }),
});

export const storedScriptSchema = z.object({
  provider: z.string(),
  warning: z.string().optional(),
  versions: z.array(videoScriptSchema).min(1),
});

export type Scene = z.infer<typeof sceneSchema>;
export type VideoScript = z.infer<typeof videoScriptSchema>;
export type StoredScript = z.infer<typeof storedScriptSchema>;

export type PageOutline = {
  url: string;
  title: string;
  description: string;
  headings: string[];
};

export const narrationStyles = ["professional", "friendly", "storytelling"] as const;
export type NarrationStyle = (typeof narrationStyles)[number];

export function isNarrationStyle(value: string): value is NarrationStyle {
  return (narrationStyles as readonly string[]).includes(value);
}

export type DraftInput = {
  sourceType: "url" | "upload";
  language: VideoLanguage;
  outline: PageOutline;
  slideCount?: number;
  style?: NarrationStyle;
};

export function isVideoLanguage(value: string): value is VideoLanguage {
  return (videoLanguages as readonly string[]).includes(value);
}

export function heygenLanguage(language: VideoLanguage): "en" | "zh" {
  switch (language) {
    case "en":
      return "en";
    case "zh-CN":
    case "zh-TW":
      return "zh";
    default: {
      const exhaustive: never = language;
      return exhaustive;
    }
  }
}
