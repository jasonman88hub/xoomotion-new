import { durationBand, estimateScriptSeconds } from "@/lib/duration";
import { captionClip, padNarrations } from "@/lib/script/compose";
import { readEnv } from "@/lib/env";
import { beatShortfalls, buildBeatPlan, closePlan, ensureClose, measureNarration, sourceCoverage, spokenDomain } from "@/lib/script/beats";
import { brandName, classifyCopy, contentCallToAction, isFileTitle, sourceText } from "@/lib/script/copy-type";
import { videoScriptSchema, type DraftInput, type PageOutline, type VideoScript } from "@/lib/script/types";
import { videoLanguageProfiles } from "@/lib/video-language";

/** Enough of the source for the model without sending an unbounded page. */
export const CAPTURE_CHAR_BUDGET = 12000;

const genericHook =
  /in today'?s|digital landscape|modern world|ever wondered|in this day and age|fast-paced|crucial for success/i;

export function scriptSystemPrompt(input: DraftInput): string {
  const name = videoLanguageProfiles[input.language].englishName;
  const style = input.style ?? "professional";
  const band = durationBand(input.maxSeconds ?? 60);
  return [
    `You write short explainer-video scripts natively in ${name} (${input.language}).`,
    "Return JSON only with title, language, scenes, and endCard.",
    "scenes is an array of {id, narration, caption, focusText, zoom}.",
    "Narration is spoken aloud as one tight sentence per scene. English captions are at most 8 words. Chinese captions are at most 16 characters. Never use a raw heading, a nav label, or a fragment such as a two-word title as the caption.",
    "Read the whole outline before you write a word. Write the narration for the ear from the source's real content. Do not string together copied sentences, and do not invent facts, numbers, customers, or awards.",
    "Match the copy type and the beats array in the user payload. Each scene id is that beat's id. Write only that beat's facts, and reach its word or character budget. The caption stays short. Drop a beat that has no facts. Serious topics stay sober in every style.",
    "For a 60 second tier, write 60 to 70 seconds. For a 90 second tier, write 90 to 120 seconds. That is about 144 to 168 English words, or 240 to 280 Chinese characters, for 60 to 70 seconds. Scale other languages by speaking rate. Do not shorten a draft that is already inside the maximum. Never pad with silence or filler.",
    "The first sentence is a hook that can be said in about 5 seconds. Take it from a concrete moment, finding, or end result in the source. It is not a raw heading. Never open with a generic line such as In today's digital landscape, In the modern world, or Ever wondered.",
    "Then the type's middle beats, then one clear turn, then a close that echoes the hook. When the source has a real https domain, the last line says the brand and speaks the domain with the word dot between each label, such as xooer dot com. The end card url stays the real https address. Without an https domain, do not close on a file name or a generic title such as Seed deck or Setup guide. Close on the company or product named in the content, or on a call to action already in the content.",
    "Every script must reach the tier minimum, even when length.thin is true. If the source is thin, explain each real fact more fully: the context, the problem it solves, how it works, who it is for, the benefit, the concrete step, and a recap. Do not invent numbers, names, claims, or features. Speak every listed fact. Explaining a real fact is not padding.",
    "Keep every headline number from the source, including percents. Do not drop a figure such as 42 percent when the source states it.",
    "One sentence per scene, about 4 to 7 seconds. Never speak a file name or an extension such as pptx, pdf, or docx.",
    "Never mention these rules, and never say invented, fixture, or source says.",
    "Drop navigation, footer, cookie, and duplicate lines. Do not invent statistics.",
    "Do not invent filler. Do not put more than one sentence in a scene.",
    "Brand names that start with XOO stay spelled that way in the script. Speech will pronounce XOO as Zoo.",
    `Write the title, narration, captions, and end-card headline as a native ${name} speaker would explain this product.`,
    "Do not translate an English script word by word, and do not leave those fields in English unless the requested language is English.",
    "Keep brand names, product names, URLs, and email addresses as they appear in the outline.",
    "focusText must be copied from the outline headings so the on-screen highlight still matches the page.",
    `Style: ${style}. Professional is crisp and businesslike. Friendly is casual and upbeat. Storytelling opens with a narrative hook.`,
    "Do not invent customer claims that are not in the outline.",
    `The finished video, including the end card, targets ${band.targetMin} to ${band.targetMax} seconds and must not exceed ${band.allowedMax} seconds.`,
  ].join(" ");
}

export function sourceCapture(outline: PageOutline) {
  const parts = [outline.siteName, outline.description, ...outline.headings, ...(outline.capture ?? [])].filter(
    (part): part is string => Boolean(part && part.trim()),
  );
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const part of parts) {
    const text = part.replace(/\s+/g, " ").trim();
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    lines.push(text);
  }
  const joined = lines.join("\n");
  if (joined.length <= CAPTURE_CHAR_BUDGET) return joined;
  return `${joined.slice(0, CAPTURE_CHAR_BUDGET)}\n[capture truncated]`;
}

export function scriptUserMessage(input: DraftInput, revision?: string) {
  const copy = classifyCopy(input.outline);
  const coverage = sourceCoverage(input);
  const band = durationBand(input.maxSeconds ?? 60);
  const unit = input.language === "zh-CN" || input.language === "zh-TW" || input.language === "ja" || input.language === "ko" || input.language === "th" ? "chars" : "words";
  const floor = Math.round(coverage.target * (unit === "chars" ? 4 : 2.4));
  return {
    language: input.language,
    style: input.style ?? "professional",
    sourceType: input.sourceType,
    copyType: copy.primary,
    copyTypeSecondary: copy.secondary ?? null,
    coreMessage: copy.coreMessage,
    brand: brandName(input.outline) || null,
    close: closePlan(input.outline),
    length: {
      thin: coverage.thin,
      ...(coverage.thin ? {} : { minimum: floor }),
      unit,
      targetMin: band.targetMin,
      targetMax: band.targetMax,
      allowedMax: band.allowedMax,
      reason: coverage.reason,
    },
    beats: buildBeatPlan(input),
    sourceCapture: sourceCapture(input.outline),
    outline: input.outline,
    slideCount: input.slideCount ?? null,
    ...(revision ? { revision } : {}),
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
  };
}

export type ModelDraft = VideoScript & { modelAttempts: number; model: string };

/** What still has to change before a model draft is long enough and follows the source. */
export function scriptModel() {
  return readEnv("OPENAI_MODEL") ?? "gpt-4o";
}

export function scriptRevisionNotes(input: DraftInput, script: VideoScript, seconds: number) {
  const notes = beatShortfalls(input, script);
  const coverage = sourceCoverage(input);
  const narration = script.scenes.map((scene) => scene.narration).join(" ");
  const plan = buildBeatPlan(input);
  const unit = plan[0]?.unit ?? (input.language === "zh-CN" || input.language === "zh-TW" ? "chars" : "words");
  const floor = Math.round(coverage.target * (unit === "chars" ? 4 : 2.4));
  const measured = plan.length > 0 ? measureNarration(input.language, narration) : 0;
  const band = durationBand(input.maxSeconds ?? 60);
  if (seconds < band.targetMin || measured < floor) {
    const thinNote = coverage.thin
      ? "The source is thin, so explain each real fact more fully: context, the problem it solves, how it works, who it is for, the benefit, the concrete step, and a recap. Do not invent numbers, names, claims, or features."
      : "Place every unused fact. Do not invent facts.";
    notes.unshift(
      `The draft is ${Math.round(seconds)} seconds and ${measured} ${unit}. Every script must reach ${band.targetMin} to ${band.targetMax} seconds, at least ${floor} ${unit}. ${thinNote}`,
    );
  }
  if (seconds > band.allowedMax) {
    notes.push(
      `The draft is ${Math.round(seconds)} seconds, over the allowed maximum of ${band.allowedMax}. Shorten it without dropping headline numbers or the closing domain. The target is ${band.targetMin} to ${band.targetMax} seconds.`,
    );
  }
  const first = script.scenes[0]?.narration ?? "";
  if (genericHook.test(first)) {
    notes.push(
      "Rewrite the first line from a concrete moment, finding, or end result in the source. Do not open with a generic line.",
    );
  }
  const host = httpsHost(input.outline.url);
  const spoken = spokenDomain(input.outline.url);
  const last = script.scenes.at(-1)?.narration ?? "";
  const brand = brandName(input.outline);
  const lastWithoutDomain = spoken ? last.replace(new RegExp(spoken.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), " ") : last;
  if (spoken && brand && (!last.toLowerCase().includes(spoken.toLowerCase()) || !lastWithoutDomain.toLowerCase().includes(brand.toLowerCase()))) {
    notes.push(`The last line must echo the hook, say ${brand}, and speak the domain as "${spoken}" rather than ${host}.`);
  } else if (!host && brand && !last.toLowerCase().includes(brand.toLowerCase())) {
    notes.push(`The last line must echo the hook and say ${brand}. Do not speak a file name or a generic title.`);
  } else if (!host && !brand && isFileTitle(input.outline, last.replace(/[.!?。]+$/g, "").trim())) {
    notes.push(
      `The last line must be a call to action from the content, not a file title. Use: ${contentCallToAction(input.outline)}`,
    );
  }
  const number = headlineNumber(input.outline);
  const narrationText = script.scenes.map((scene) => scene.narration).join(" ");
  if (number && !narrationText.includes(number)) {
    notes.push(`Keep the headline number ${number} from the source. Do not drop it.`);
  }
  return notes;
}

export async function draftWithOpenAI(input: DraftInput): Promise<ModelDraft> {
  const key = readEnv("OPENAI_API_KEY");
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const maxAttempts = 5;
  let revision = "";
  let best: ModelDraft | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let script;
    try {
      script = await requestScript(input, key, revision);
    } catch (error) {
      if (attempt === maxAttempts && !best) throw error;
      revision = "The last reply was not valid script JSON. Include endCard.contact and endCard.logoText as strings, and reach the length minimum with the listed facts.";
      continue;
    }
    const seconds = estimateScriptSeconds({ provider: "openai", versions: [script] });
    const notes = scriptRevisionNotes(input, script, seconds);
    const lengthBand = durationBand(input.maxSeconds ?? 60);
    const aim = (lengthBand.targetMin + lengthBand.targetMax) / 2;
    const under = Math.max(0, lengthBand.targetMin - seconds);
    const over = Math.max(0, seconds - lengthBand.allowedMax);
    const score = (under + over) * 500 + notes.length * 200 + Math.abs(seconds - aim);
    if (!best || score < bestScore) {
      best = { ...script, modelAttempts: attempt, model: scriptModel() };
      bestScore = score;
    }
    const inBand = seconds >= lengthBand.targetMin && seconds <= lengthBand.allowedMax;
    if ((inBand && notes.length === 0) || attempt === maxAttempts) {
      const chosen = best ?? { ...script, modelAttempts: attempt, model: scriptModel() };
      return { ...finishDraft(chosen, input), modelAttempts: attempt, model: scriptModel() };
    }
    revision = notes.join(" ");
  }
  if (!best) throw new Error("OpenAI returned an empty script");
  return { ...finishDraft(best, input), modelAttempts: best.modelAttempts, model: scriptModel() };
}

function finishDraft(script: ModelDraft, input: DraftInput): ModelDraft {
  const maxSeconds = input.maxSeconds ?? 60;
  const closed = ensureClose(fillToBand(script, maxSeconds), input.outline);
  const band = durationBand(maxSeconds);
  const scenes = [...closed.scenes];
  while (estimateScriptSeconds({ provider: "openai", versions: [{ ...closed, scenes }] }) > band.allowedMax && scenes.length > 2) {
    const expandAt = scenes.findIndex((scene, index) => index > 0 && index < scenes.length - 1 && scene.id.startsWith("expand-"));
    if (expandAt < 0) break;
    scenes.splice(expandAt, 1);
  }
  return { ...script, ...closed, scenes };
}

function fillToBand(script: VideoScript, maxSeconds: number): VideoScript {
  const lines = padNarrations(script.scenes.map((scene) => scene.narration), maxSeconds);
  return {
    ...script,
    scenes: lines.map((narration, index) => {
      const existing = script.scenes.find((scene) => scene.narration === narration);
      if (existing) return existing;
      return {
        id: `expand-${index}`,
        narration,
        caption: captionClip(narration, script.language),
        focusText: captionClip(narration, script.language),
        zoom: false,
        beat: "expand",
      };
    }),
  };
}

async function requestScript(input: DraftInput, key: string, revision: string) {
  const model = scriptModel();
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
        { role: "system", content: scriptSystemPrompt(input) },
        { role: "user", content: JSON.stringify(scriptUserMessage(input, revision || undefined)) },
      ],
    }),
    signal: AbortSignal.timeout(40000),
  });
  if (!response.ok) throw new Error(`OpenAI request failed (${response.status})`);
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned an empty script");
  const raw = JSON.parse(content) as { endCard?: { headline?: unknown; url?: unknown; contact?: unknown; logoText?: unknown } };
  const endCard = raw.endCard ?? {};
  const parsed = videoScriptSchema.parse({
    ...raw,
    endCard: {
      headline: typeof endCard.headline === "string" && endCard.headline ? endCard.headline : brandName(input.outline) || input.outline.title || "XOOMOTION",
      url: typeof endCard.url === "string" && endCard.url ? endCard.url : input.outline.url,
      contact: typeof endCard.contact === "string" && endCard.contact ? endCard.contact : "hello@xoomotion.com",
      logoText: typeof endCard.logoText === "string" && endCard.logoText ? endCard.logoText : "XOOMOTION",
    },
  });
  return { ...parsed, language: input.language };
}

function httpsHost(url: string) {
  if (!/^https?:\/\//i.test(url)) return "";
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

function headlineNumber(outline: PageOutline) {
  const match = sourceText(outline).match(/\b(\d+(?:\.\d+)?)\s*(?:%|percent)\b/i);
  return match?.[1] ?? "";
}
