import { classifyCopy } from "@/lib/script/copy-type";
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
  const capture = input.slides.flatMap((slide) =>
    [slide.title, ...slide.body, slide.notes].map((line) => line.trim()).filter(Boolean),
  );
  const composed = composeExplainer({
    sourceType: "upload",
    language: input.language,
    style: input.style,
    slideCount: input.slides.length,
    outline: {
      url: input.title,
      title: input.title,
      description: capture.join(" ").slice(0, 500) || input.title,
      headings: capture,
      capture,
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
  const capture = input.slides.flatMap((slide) =>
    [slide.title, ...slide.body, slide.notes].map((line) => line.trim()).filter(Boolean),
  );
  const copy = classifyCopy({
    url: input.title,
    title: input.title,
    description: capture.join(" ").slice(0, 500),
    headings: capture,
    capture,
  });
  const variants = {} as Record<NarrationStyle, StoredScript>;
  for (const style of narrationStyles) {
    variants[style] = {
      provider: "slides",
      copyType: copy.primary,
      ...(copy.secondary ? { copyTypeSecondary: copy.secondary } : {}),
      coreMessage: copy.coreMessage,
      versions: input.languages.map((language) =>
        scriptFromSlides({ slides: input.slides, language, style, title: input.title }),
      ),
    };
  }
  return variants;
}
