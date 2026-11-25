import type { NarrationStyle, StoredScript, VideoLanguage, VideoScript } from "@/lib/script/types";
import { narrationStyles } from "@/lib/script/types";

export type SlideDraft = { title: string; body: string[]; notes: string };

export function scriptFromSlides(input: {
  slides: SlideDraft[];
  language: VideoLanguage;
  style: NarrationStyle;
  title: string;
}): VideoScript {
  const scenes = input.slides.map((slide, index) => {
    const narration = narrationFor(slide, input.style);
    return {
      id: `slide-${index + 1}`,
      narration,
      caption: slide.title,
      focusText: slide.title,
      slideIndex: index,
      zoom: index % 2 === 0,
    };
  });
  return {
    title: input.title,
    language: input.language,
    scenes,
    endCard: {
      headline: input.title,
      url: "xoomotion.com",
      contact: "hello@xoomotion.com",
      logoText: "XOOMOTION",
    },
  };
}

export function variantsFromSlides(input: { slides: SlideDraft[]; languages: VideoLanguage[]; title: string }) {
  const variants = {} as Record<NarrationStyle, StoredScript>;
  for (const style of narrationStyles) {
    variants[style] = {
      provider: "slides",
      versions: input.languages.map((language) =>
        scriptFromSlides({ slides: input.slides, language, style, title: input.title }),
      ),
    };
  }
  return variants;
}

function narrationFor(slide: SlideDraft, style: NarrationStyle) {
  const notes = slide.notes.trim();
  if (notes.length > 0) return clip(notes);
  const line = [slide.title, ...slide.body].filter(Boolean).join(". ");
  const prefix = style === "friendly" ? "Here is the idea. " : style === "storytelling" ? "Picture this. " : "";
  return clip(`${prefix}${line}`);
}

function clip(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > 420 ? `${text.slice(0, 417)}...` : text;
}
