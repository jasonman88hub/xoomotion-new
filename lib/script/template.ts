import type { DraftInput, VideoScript } from "@/lib/script/types";

type Copy = {
  intro: (title: string, description: string) => string;
  point: (heading: string) => string;
  close: (title: string) => string;
  caption: (heading: string) => string;
  endHeadline: string;
};

const copy: Record<DraftInput["language"], Copy> = {
  en: {
    intro: (title, description) =>
      `${title}. ${trimSentence(description)} Here is the short version.`,
    point: (heading) => `${heading}. This is one of the parts worth showing.`,
    close: (title) => `That is ${title}. The link and the contact are on the end card.`,
    caption: (heading) => heading,
    endHeadline: "See it for yourself",
  },
  "zh-CN": {
    intro: (title, description) => `${title}。${trimSentence(description)}下面用几句话讲清楚。`,
    point: (heading) => `${heading}。这一段值得停下来看。`,
    close: (title) => `这就是${title}。网址和联系方式在片尾。`,
    caption: (heading) => heading,
    endHeadline: "自己打开看看",
  },
  "zh-TW": {
    intro: (title, description) => `${title}。${trimSentence(description)}下面用幾句話講清楚。`,
    point: (heading) => `${heading}。這一段值得停下來看。`,
    close: (title) => `這就是${title}。網址和聯絡方式在片尾。`,
    caption: (heading) => heading,
    endHeadline: "自己打開看看",
  },
};

function trimSentence(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= 180) return text;
  return `${text.slice(0, 177).trim()}…`;
}

export function draftWithTemplate(input: DraftInput): VideoScript {
  const phrases = copy[input.language];
  const headings = input.outline.headings.length > 0 ? input.outline.headings : [input.outline.title];
  const points = headings.slice(0, 3);
  const scenes: VideoScript["scenes"] = [
    {
      id: "scene-1",
      narration: phrases.intro(input.outline.title, input.outline.description),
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
      narration: phrases.point(heading),
      caption: phrases.caption(heading),
      focusText: heading,
      highlightSelector: "h2",
      slideIndex: input.sourceType === "upload" ? Math.min(index, (input.slideCount ?? 1) - 1) : undefined,
      zoom: true,
    });
  });

  scenes.push({
    id: `scene-${scenes.length + 1}`,
    narration: phrases.close(input.outline.title),
    caption: phrases.caption(input.outline.title),
    focusText: headings[headings.length - 1],
    highlightSelector: "#cta, h1",
    slideIndex:
      input.sourceType === "upload" ? Math.max((input.slideCount ?? 1) - 1, 0) : undefined,
    zoom: false,
  });

  const url = input.sourceType === "url" ? input.outline.url : input.outline.url;
  return {
    title: input.outline.title,
    language: input.language,
    scenes,
    endCard: {
      headline: phrases.endHeadline,
      url,
      contact: "hello@xoomotion.com",
      logoText: "XOOMOTION",
    },
  };
}
