import { z } from "zod";

export const videoLanguages = [
  "en",
  "zh-CN",
  "zh-TW",
  "ja",
  "ko",
  "th",
  "vi",
  "es",
  "pt",
  "ar",
  "ru",
  "sv",
] as const;
export type VideoLanguage = (typeof videoLanguages)[number];

export const sceneSchema = z.object({
  id: z.string(),
  narration: z.string().min(1),
  /** Source-language line. Translations replace narration and leave this in place. */
  sourceLine: z.string().optional(),
  caption: z.string().min(1),
  focusText: z.string().optional(),
  highlightSelector: z.string().optional(),
  slideIndex: z.number().int().nonnegative().optional(),
  /** Beat id from the copy-type plan. The renderer ignores it. */
  beat: z.string().optional(),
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
  /** Primary copy type chosen from the source. Internal metadata, not spoken. */
  copyType: z.string().optional(),
  /** Second type when two patterns fit. It lends one beat; it does not replace the order. */
  copyTypeSecondary: z.string().optional(),
  /** One-sentence core message. Internal, never spoken. */
  coreMessage: z.string().optional(),
  /** Model calls used for this draft, including the first attempt. */
  modelAttempts: z.number().int().positive().optional(),
  /** Chat model that wrote the draft, when the model path ran. */
  model: z.string().optional(),
  /** Claims the fidelity pass checked, including ones it dropped. */
  fidelityClaims: z
    .array(z.object({ claim: z.string(), sourceSentence: z.string(), supported: z.boolean() }))
    .optional(),
  /** What the extra length retry did when a draft was still under the minimum. */
  lengthNote: z.string().optional(),
  /** Source text the render can mine for one longer pass. Not spoken as stored. */
  sourceText: z.string().optional(),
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
  /** og:site_name when the page publishes one. */
  siteName?: string;
  /**
   * Whole-source capture in reading order: website hero, nav, sections, meta and footer;
   * deck slide titles, body and speaker notes; document headings, intro, conclusion and tables.
   */
  capture?: string[];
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
  /** Target cap for this draft. $59.90 accounts use 90. Others stay at 60. */
  maxSeconds?: number;
};

export function isVideoLanguage(value: string): value is VideoLanguage {
  return (videoLanguages as readonly string[]).includes(value);
}
