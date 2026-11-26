import { englishExplainer, siteHost } from "@/lib/script/explainer";
import type { DraftInput, NarrationStyle, VideoScript } from "@/lib/script/types";
import { templateCopy } from "@/lib/script/template-copy";

export function draftWithTemplate(input: DraftInput): VideoScript {
  if (input.language === "en") return englishExplainer(input);
  const phrases = templateCopy[input.language];
  const style: NarrationStyle = input.style ?? "professional";
  const lines = phrases[style];
  const headings = input.outline.headings.length > 0 ? input.outline.headings : [input.outline.title];
  const points = headings.slice(0, 3);
  const scenes: VideoScript["scenes"] = [
    {
      id: "scene-1",
      narration: lines.intro(input.outline.title, input.outline.description),
      caption: phrases.caption(input.outline.title),
      focusText: headings[0],
      highlightSelector: "h1",
      slideIndex: input.sourceType === "upload" ? 0 : undefined,
      zoom: true,
    },
  ];

  points.forEach((heading, index) => {
    if (index === 0) return;
    scenes.push({
      id: `scene-${scenes.length + 1}`,
      narration: lines.point(heading),
      caption: phrases.caption(heading),
      focusText: heading,
      highlightSelector: "h2",
      slideIndex: input.sourceType === "upload" ? Math.min(index, (input.slideCount ?? 1) - 1) : undefined,
      zoom: true,
    });
  });

  const host = siteHost(input.outline.url);
  scenes.push({
    id: `scene-${scenes.length + 1}`,
    narration: `${lines.close(input.outline.title)} ${host}.`,
    caption: phrases.caption(input.outline.title),
    focusText: headings[headings.length - 1],
    highlightSelector: "#cta, h1",
    slideIndex: input.sourceType === "upload" ? Math.max((input.slideCount ?? 1) - 1, 0) : undefined,
    zoom: false,
  });

  return {
    title: input.outline.title,
    language: input.language,
    scenes,
    endCard: {
      headline: phrases.endHeadline,
      url: input.outline.url,
      contact: "hello@xoomotion.com",
      logoText: "XOOMOTION",
    },
  };
}
