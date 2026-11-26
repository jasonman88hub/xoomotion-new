import { composeExplainer } from "@/lib/script/compose";
import type { NarrationStyle, StoredScript, VideoLanguage, VideoScript } from "@/lib/script/types";
import { narrationStyles } from "@/lib/script/types";

export type SlideDraft = { title: string; body: string[]; notes: string };

export function scriptFromSlides(input: {
  slides: SlideDraft[];
  language: VideoLanguage;
  style: NarrationStyle;
  title: string;
}): VideoScript {
  const notes = input.slides.map((slide) => slide.notes.trim()).filter(Boolean);
  const sentences = input.slides.flatMap((slide) => slide.body.map((line) => line.trim()).filter((line) => line.length > 24));
  const composed = composeExplainer({
    sourceType: "upload",
    language: input.language,
    style: input.style,
    slideCount: input.slides.length,
    outline: {
      url: input.title,
      title: input.title,
      description: notes[0] || sentences[0] || input.title,
      headings: [...notes, ...sentences],
    },
  });
  return {
    ...composed,
    scenes: composed.scenes.map((scene, index) => ({
      ...scene,
      slideIndex: Math.min(index, input.slides.length - 1),
    })),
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
