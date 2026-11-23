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

function styledCaption(style: NonNullable<DraftInput["style"]>, heading: string) {
  if (style === "friendly") return heading;
  if (style === "storytelling") return heading;
  return heading;
}

function styledNarration(
  style: NonNullable<DraftInput["style"]>,
  line: string,
  part: "open" | "point" | "close",
) {
  if (style === "friendly") {
    if (part === "open") return `Okay, here is the friendly version. ${line}`;
    if (part === "close") return `That is the whole thing, and it is ready when you are. ${line}`;
    return `You are going to like this part. ${line}`;
  }
  if (style === "storytelling") {
    if (part === "open") return `It starts here. ${line}`;
    if (part === "close") return `And that is how the story lands. ${line}`;
    return `Then the story turns. ${line}`;
  }
  if (part === "open") return `Here is the brief. ${line}`;
  return line;
}

function trimSentence(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= 180) return text;
  return `${text.slice(0, 177).trim()}…`;
}

export function draftWithTemplate(input: DraftInput): VideoScript {
  const phrases = copy[input.language];
  const style = input.style ?? "professional";
  const headings = input.outline.headings.length > 0 ? input.outline.headings : [input.outline.title];
  const points = headings.slice(0, 3);
  const scenes: VideoScript["scenes"] = [
    {
      id: "scene-1",
      narration: styledNarration(style, phrases.intro(input.outline.title, input.outline.description), "open"),
      caption: styledCaption(style, phrases.caption(input.outline.title)),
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
      narration: styledNarration(style, phrases.point(heading), "point"),
      caption: styledCaption(style, phrases.caption(heading)),
      focusText: heading,
      highlightSelector: "h2",
      slideIndex: input.sourceType === "upload" ? Math.min(index, (input.slideCount ?? 1) - 1) : undefined,
      zoom: true,
    });
  });

  scenes.push({
    id: `scene-${scenes.length + 1}`,
    narration: styledNarration(style, phrases.close(input.outline.title), "close"),
    caption: styledCaption(style, phrases.caption(input.outline.title)),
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
