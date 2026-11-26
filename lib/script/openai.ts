import { readEnv } from "@/lib/env";
import { videoScriptSchema, type DraftInput, type VideoScript } from "@/lib/script/types";
import { videoLanguageProfiles } from "@/lib/video-language";

export function scriptSystemPrompt(input: DraftInput): string {
  const name = videoLanguageProfiles[input.language].englishName;
  const style = input.style ?? "professional";
  return [
    `You write short explainer-video scripts natively in ${name} (${input.language}).`,
    "Return JSON only with title, language, scenes, and endCard.",
    "scenes is an array of {id, narration, caption, focusText, zoom}.",
    "Narration is spoken aloud as one tight sentence per scene. English captions are at most 8 words. Chinese captions are at most 16 characters. Never use a raw heading, a nav label, or a fragment such as a two-word title as the caption.",
    "Structure the scenes in this order: a hook that can be said in 5 seconds, one problem sentence, the product, three benefits taken from the outline, one proof sentence only if the outline states it, then a call to action that speaks the real URL.",
    "Drop navigation, footer, cookie, and duplicate lines. Do not invent statistics.",
    "Do not pad with filler. Do not put more than one sentence in a scene.",
    "Brand names that start with XOO stay spelled that way in the script. Speech will pronounce XOO as Zoo.",
    `Write the title, narration, captions, and end-card headline as a native ${name} speaker would explain this product.`,
    "Do not translate an English script word by word, and do not leave those fields in English unless the requested language is English.",
    "Keep brand names, product names, URLs, and email addresses as they appear in the outline.",
    "focusText must be copied from the outline headings so the on-screen highlight still matches the page.",
    `Style: ${style}. Professional is crisp and businesslike. Friendly is casual and upbeat. Storytelling opens with a narrative hook.`,
    "Do not invent customer claims that are not in the outline.",
    `The finished video, including the end card, must be at most ${input.maxSeconds ?? 60} seconds. Write to that length and do not go over.`,
  ].join(" ");
}

export async function draftWithOpenAI(input: DraftInput): Promise<VideoScript> {
  const key = readEnv("OPENAI_API_KEY");
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const model = readEnv("OPENAI_MODEL") ?? "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: scriptSystemPrompt(input),
        },
        {
          role: "user",
          content: JSON.stringify({
            language: input.language,
            style: input.style ?? "professional",
            sourceType: input.sourceType,
            outline: input.outline,
            slideCount: input.slideCount ?? null,
            shape: {
              title: "string",
              language: input.language,
              scenes: [
                {
                  id: "scene-1",
                  narration: "string",
                  caption: "string",
                  focusText: "a heading from the outline",
                  zoom: true,
                },
              ],
              endCard: {
                headline: "string",
                url: input.outline.url,
                contact: "hello@xoomotion.com",
                logoText: "XOOMOTION",
              },
            },
          }),
        },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) {
    throw new Error(`OpenAI request failed (${response.status})`);
  }
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty script");
  const parsed = videoScriptSchema.parse(JSON.parse(content));
  return { ...parsed, language: input.language };
}
