import { durationBand, estimateScriptSeconds } from "@/lib/duration";
import { readEnv } from "@/lib/env";
import { claimGrounded, cleanUnsupported, lintNarration, normalizeNarration, omitRestatements } from "@/lib/script/narration-lint";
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
    "Match the copy type and the beats array. Each scene id is that beat's id. Elaborate only that beat's listed facts into new sentences until you reach its budget: what the fact means for the viewer, why it matters, how it works, and one concrete detail that is already in the fact. Do not copy a fact into a second scene. The caption stays short. Drop a beat that has no facts. Serious topics stay sober in every style.",
    "For a 60 second tier, write 60 to 70 seconds. For a 90 second tier, write 90 to 120 seconds. That is about 144 to 168 English words, or 240 to 280 Chinese characters, for 60 to 70 seconds. Scale other languages by speaking rate. Do not shorten a draft that is already inside the maximum. Never pad with silence or filler.",
    "The first sentence is a hook that can be said in about 5 seconds. Take it from a concrete moment, finding, or end result in the source. It is not a raw heading. Never open with a generic line such as In today's digital landscape, In the modern world, or Ever wondered.",
    "Then the type's middle beats, then one clear turn, then a close that echoes the hook. When the source has a real https domain, the last line says the brand and speaks the domain with the word dot between each label, such as xooer dot com. The end card url stays the real https address. Without an https domain, do not close on a file name or a generic title such as Seed deck or Setup guide. Close on the company or product named in the content, or on a call to action already in the content.",
    "Every script must reach the tier minimum, even when length.thin is true. Elaborate only what the source says. No market-size, speed, superlative, or outcome claim unless those words are in the source. Never write 关键时机, 丰富的行业经验, or 市场空间巨大 unless the source states that phrase. Never blend two case studies: a number and its result must appear together in one source sentence, so do not write 15天拿下本地口碑第一 unless the source states that exact result. State each number as the source states it. Never merge two figures into a phrase such as 14 or 30 days. Every sentence says one specific thing from the source, in at most 25 English words or 40 Chinese characters. The first line is a clear hook from a real moment, number, or result. Do not open with In today's digital age, a fast-paced world, or a vague line such as 帮助品牌优先解决问题.",
    "Do not repeat a sentence, a near-copy, or the same fact in different words. Two beats must not carry the same claim. The last line must not restate the opening claim. The ask, such as a seed round, is spoken only once, in the last line. A qualifier such as free, no credit card, or a number of days stays on the noun the source attaches it to. Split it into its own sentence when it belongs to a different fact.",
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
    beats: buildBeatPlan(input).map((beat) => ({
      ...beat,
      elaborate: `Write new sentences that explain only these facts until you reach ${beat.budget} ${beat.unit}. One idea per sentence. Do not add a claim the fact does not make, and do not repeat a sentence.`,
    })),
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

export type FidelityClaim = { claim: string; sourceSentence: string; supported: boolean };

export type ModelDraft = VideoScript & {
  modelAttempts: number;
  model: string;
  fidelityClaims?: FidelityClaim[];
  /** What the extra length retry did when the draft was still under the minimum. */
  lengthNote?: string;
};

/** What still has to change before a model draft is long enough and follows the source. */
export function scriptModel() {
  return readEnv("OPENAI_MODEL") ?? "gpt-4.1";
}

export function scriptStrongerModel() {
  return "gpt-4.1";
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
  const lint = lintNarration(
    script.scenes.map((scene) => scene.narration),
    classifyCopy(input.outline).coreMessage,
    sourceText(input.outline),
  );
  for (const note of lint.duplicates) notes.push(note);
  for (const note of lint.cliches) notes.push(`Replace the cliché with a specific source fact. ${note}`);
  for (const note of lint.fidelity) notes.push(note);
  for (const note of lint.clarity) notes.push(note);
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
  const primaryName = scriptModel();
  const primary = await draftWithModel(input, key, primaryName);
  if (primary && draftAcceptable(primary, input)) return applyFidelityReview(primary, input, key);
  if (primaryName !== scriptStrongerModel()) {
    let stronger: ModelDraft | null = null;
    try {
      stronger = await draftWithModel(input, key, scriptStrongerModel());
    } catch {
      stronger = null;
    }
    if (stronger && (!primary || rankDraft(stronger, input) < rankDraft(primary, input))) return applyFidelityReview(stronger, input, key);
  }
  if (primary) return applyFidelityReview(primary, input, key);
  throw new Error("OpenAI returned an empty script");
}

function trimIfOver(script: ModelDraft, input: DraftInput): ModelDraft {
  const band = durationBand(input.maxSeconds ?? 60);
  const scenes = [...script.scenes];
  while (estimateScriptSeconds({ provider: "openai", versions: [{ ...script, scenes }] }) > band.allowedMax && scenes.length > 3) {
    let drop = 1;
    let shortest = Number.POSITIVE_INFINITY;
    for (let index = 1; index < scenes.length - 1; index += 1) {
      const seconds = estimateScriptSeconds({
        provider: "openai",
        versions: [{ ...script, scenes: [scenes[index]!] }],
      });
      if (seconds < shortest) {
        shortest = seconds;
        drop = index;
      }
    }
    scenes.splice(drop, 1);
  }
  return { ...script, scenes };
}

function draftAcceptable(script: ModelDraft, input: DraftInput) {
  const seconds = estimateScriptSeconds({ provider: "openai", versions: [script] });
  const band = durationBand(input.maxSeconds ?? 60);
  const lint = reviewOf(script, input);
  return (
    seconds >= band.targetMin &&
    seconds <= band.allowedMax &&
    lint.duplicates.length === 0 &&
    lint.cliches.length === 0 &&
    lint.fidelity.length === 0 &&
    lint.clarity.length === 0
  );
}

function reviewOf(script: ModelDraft, input: DraftInput) {
  return lintNarration(
    script.scenes.map((scene) => scene.narration),
    classifyCopy(input.outline).coreMessage,
    sourceText(input.outline),
  );
}

function rankDraft(script: ModelDraft, input: DraftInput) {
  return (draftAcceptable(script, input) ? 0 : 1_000_000) + scoreDraft(script, input);
}

function scoreDraft(script: ModelDraft, input: DraftInput) {
  const seconds = estimateScriptSeconds({ provider: "openai", versions: [script] });
  const band = durationBand(input.maxSeconds ?? 60);
  const lint = reviewOf(script, input);
  const aim = (band.targetMin + band.targetMax) / 2;
  return (
    Math.max(0, band.targetMin - seconds) * 500 +
    Math.max(0, seconds - band.allowedMax) * 500 +
    (lint.duplicates.length + lint.cliches.length + lint.fidelity.length + lint.clarity.length) * 1000 +
    Math.abs(seconds - aim)
  );
}

async function applyFidelityReview(script: ModelDraft, input: DraftInput, key: string): Promise<ModelDraft> {
  const trimmed = trimIfOver(script, input);
  let reviewed = trimmed;
  try {
    reviewed = await requestFidelityReview(input, key, trimmed);
  } catch {
    reviewed = trimmed;
  }
  let grounded = groundDraft(reviewed, input);
  const band = durationBand(input.maxSeconds ?? 60);
  let seconds = estimateScriptSeconds({ provider: "openai", versions: [grounded] });
  let lengthNote = `No length retry. The draft was ${Math.round(seconds)} seconds after unsupported claims were dropped.`;
  if (seconds < band.targetMin) {
    const started = Math.round(seconds);
    try {
      const elaborated = await requestElaboration(input, key, grounded);
      const again = groundDraft(elaborated, input);
      const after = estimateScriptSeconds({ provider: "openai", versions: [again] });
      grounded = {
        ...again,
        modelAttempts: grounded.modelAttempts + 1,
        fidelityClaims: [...(grounded.fidelityClaims ?? []), ...(again.fidelityClaims ?? [])],
      };
      seconds = after;
      lengthNote = `Length retry elaborated each real step, what the user sees and why it matters, from ${started}s to ${Math.round(after)}s. Unsupported claims were dropped before this retry and again after it.`;
    } catch {
      lengthNote = `Length retry failed. The fidelity-safe draft stayed at ${started}s.`;
    }
  }
  const capped = trimIfOver({ ...grounded, lengthNote }, input);
  const cappedSeconds = Math.round(estimateScriptSeconds({ provider: "openai", versions: [capped] }));
  if (cappedSeconds !== Math.round(seconds)) {
    return { ...capped, lengthNote: `${lengthNote} Capping at ${band.allowedMax} seconds left ${cappedSeconds}.` };
  }
  return capped;
}

function groundDraft(script: ModelDraft, input: DraftInput): ModelDraft {
  const source = sourceText(input.outline);
  const cleaned = cleanUnsupported(script.scenes.map((scene) => scene.narration), source);
  let scenes = cleaned.lines.filter(Boolean).map((narration, index) => {
    const existing = script.scenes.find((scene) => normalizeNarration(scene.narration) === narration) ?? script.scenes[index];
    return {
      id: existing?.id ?? `scene-${index + 1}`,
      narration,
      caption: existing?.caption ?? narration.slice(0, 24),
      focusText: existing?.focusText,
      zoom: existing?.zoom ?? true,
    };
  });
  const flagged = lintNarration(scenes.map((scene) => scene.narration), classifyCopy(input.outline).coreMessage, source);
  if (flagged.fidelity.length > 0) {
    scenes = scenes.filter((scene) => lintNarration([scene.narration], "", source).fidelity.length === 0);
  }
  const closed = ensureClose({ ...script, scenes }, input.outline);
  const deduped = omitRestatements(closed.scenes.map((scene) => scene.narration));
  const spoken = deduped.lines.map((narration, index) => {
    const existing = closed.scenes.find((scene) => scene.narration === narration) ?? closed.scenes[index] ?? closed.scenes.at(-1);
    return {
      id: existing?.id ?? `scene-${index + 1}`,
      narration: normalizeNarration(narration),
      caption: existing?.caption ?? narration.slice(0, 24),
      focusText: existing?.focusText,
      zoom: existing?.zoom ?? true,
      beat: existing?.beat,
    };
  });
  const normalized = { ...closed, scenes: spoken };
  const dropped = [
    ...(script.fidelityClaims ?? []).filter((claim) => !claim.supported),
    ...cleaned.dropped.map((claim) => ({ claim, sourceSentence: "", supported: false as const })),
    ...deduped.dropped.map((claim) => ({ claim, sourceSentence: "", supported: false as const })),
  ];
  return { ...script, ...normalized, fidelityClaims: dropped };
}

async function requestFidelityReview(input: DraftInput, key: string, script: ModelDraft): Promise<ModelDraft> {
  const source = sourceCapture(input.outline);
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: script.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            "You check a video script against its source.",
            "For every narration sentence, name the claim and quote the source sentence that supports it.",
            "If a market-size, speed, superlative, timing, experience, or outcome claim has no source sentence, supported is false.",
            "Quote the source sentence verbatim. A paraphrase is not support.",
            "Drop any sentence you cannot support. Do not keep 关键时机, 丰富的行业经验, or a blended result such as 本地口碑第一.",
            "Keep one idea per sentence and the same language. Do not add claims. Return JSON only.",
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({
            source,
            narrations: script.scenes.map((scene) => scene.narration),
            shape: {
              claims: [{ narration: "string", claim: "string", sourceSentence: "string", supported: true }],
              scenes: script.scenes.map((scene) => ({ id: scene.id, narration: scene.narration, caption: scene.caption, focusText: scene.focusText ?? "", zoom: scene.zoom })),
            },
          }),
        },
      ],
    }),
    signal: AbortSignal.timeout(40000),
  });
  if (!response.ok) return script;
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) return script;
  const parsed = JSON.parse(content) as {
    claims?: Array<{ narration?: string; claim?: string; sourceSentence?: string; supported?: boolean }>;
    scenes?: Array<{ id?: string; narration?: string; caption?: string; focusText?: string; zoom?: boolean }>;
  };
  const claims = (parsed.claims ?? [])
    .filter((claim) => claim.claim)
    .map((claim) => ({
      claim: claim.claim ?? "",
      sourceSentence: claim.sourceSentence ?? "",
      supported: claim.supported === true,
    }));
  const rewritten = (parsed.scenes ?? []).filter((scene) => scene.narration && scene.narration.trim() && scene.caption);
  if (rewritten.length < 3) return { ...script, fidelityClaims: claims };
  const keptClaims = claims.map((claim) => ({
    ...claim,
    supported: claim.supported && claimGrounded(claim.claim, claim.sourceSentence, source),
  }));
  const unsupportedNarrations = new Set(
    (parsed.claims ?? [])
      .filter((claim) => claim.narration && !keptClaims.some((item) => item.claim === claim.claim && item.supported))
      .map((claim) => claim.narration ?? ""),
  );
  const scenes = rewritten
    .filter((scene) => !unsupportedNarrations.has(scene.narration ?? ""))
    .map((scene, index) => ({
      id: scene.id || script.scenes[index]?.id || `scene-${index + 1}`,
      narration: scene.narration ?? "",
      caption: scene.caption ?? "",
      focusText: scene.focusText,
      zoom: scene.zoom ?? true,
    }));
  if (scenes.length < 3) return { ...script, fidelityClaims: keptClaims };
  const closed = ensureClose({ ...script, scenes }, input.outline);
  const before = reviewOf(script, input);
  const after = reviewOf({ ...script, ...closed }, input);
  if (after.fidelity.length > before.fidelity.length) return { ...script, fidelityClaims: keptClaims };
  return { ...script, ...closed, fidelityClaims: keptClaims };
}

async function requestElaboration(input: DraftInput, key: string, script: ModelDraft): Promise<ModelDraft> {
  const seconds = Math.round(estimateScriptSeconds({ provider: "openai", versions: [script] }));
  const band = durationBand(input.maxSeconds ?? 60);
  const revision = [
    `The draft is ${seconds} seconds. It must reach ${band.targetMin} to ${band.targetMax} seconds.`,
    "Add new sentences that expand a different source detail from the ones already spoken.",
    "For each real step, add what the user sees and why that step matters, using only the source.",
    "Do not restate a fact, the opening line, or the ask. Do not invent a number, a ranking, a market claim, or an outcome.",
    "One idea per sentence. Stay at or under the maximum.",
  ].join(" ");
  const elaborated = await requestScript(input, key, revision, script.model);
  return { ...ensureClose(elaborated, input.outline), modelAttempts: script.modelAttempts, model: script.model };
}

async function draftWithModel(input: DraftInput, key: string, model: string): Promise<ModelDraft | null> {
  let revision = "";
  let best: ModelDraft | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    let script;
    try {
      script = await requestScript(input, key, revision, model);
    } catch (error) {
      if (attempt === 1 && !best) throw error;
      if (attempt === 5 && !best) throw error;
      revision = "The last reply was not valid script JSON. Include endCard.contact and endCard.logoText as strings. Reach the length with new sentences, not repeats.";
      continue;
    }
    const seconds = estimateScriptSeconds({ provider: "openai", versions: [script] });
    const notes = scriptRevisionNotes(input, script, seconds);
    const lengthBand = durationBand(input.maxSeconds ?? 60);
    const aim = (lengthBand.targetMin + lengthBand.targetMax) / 2;
    const under = Math.max(0, lengthBand.targetMin - seconds);
    const over = Math.max(0, seconds - lengthBand.allowedMax);
    const score = (under + over) * 500 + notes.length * 200 + Math.abs(seconds - aim);
    const drafted = { ...ensureClose(script, input.outline), modelAttempts: attempt, model };
    if (!best || score < bestScore) {
      best = drafted;
      bestScore = score;
    }
    const inBand = seconds >= lengthBand.targetMin && seconds <= lengthBand.allowedMax;
    if (inBand && notes.length === 0) return drafted;
  }
  return best;
}

async function requestScript(input: DraftInput, key: string, revision: string, model: string) {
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
