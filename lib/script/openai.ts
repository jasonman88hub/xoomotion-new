import { readEnv } from "@/lib/env";
import { videoScriptSchema, type DraftInput, type VideoScript } from "@/lib/script/types";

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
          content:
            `You write short explainer-video scripts. Return JSON only with title, language, scenes, and endCard. scenes is an array of {id, narration, caption, focusText, zoom}. Narration is spoken aloud, one or two sentences. caption is under 80 characters. Write in the requested language. Style: ${input.style ?? "professional"}. Professional is crisp and businesslike. Friendly is casual and upbeat. Storytelling opens with a narrative hook. Do not invent customer claims that are not in the outline.`,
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
