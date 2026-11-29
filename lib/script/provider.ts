import { durationBand, estimateScriptSeconds } from "@/lib/duration";
import { readEnv } from "@/lib/env";
import { LONG_SCRIPT_MODEL } from "@/lib/long-video";
import { scriptRuleFailure, sourceCoverage } from "@/lib/script/beats";
import { thinScriptWarning } from "@/lib/script/compose";
import { classifyCopy } from "@/lib/script/copy-type";
import { draftWithOpenAI, scriptModel, ScriptUnderFloorError } from "@/lib/script/openai";
import { ScriptRejectedError, ScriptTooThinError } from "@/lib/script/pipeline";
import { draftWithTemplate } from "@/lib/script/template";
import { narrationStyles, type DraftInput, type NarrationStyle, type StoredScript, type VideoLanguage } from "@/lib/script/types";

export type ScriptProviderId = "openai" | "template";

export function activeProviderId(): ScriptProviderId {
  const requested = readEnv("LLM_PROVIDER");
  if (requested === "openai" && readEnv("OPENAI_API_KEY")) return "openai";
  if (requested === "template") return "template";
  if (readEnv("OPENAI_API_KEY")) return "openai";
  return "template";
}

export async function draftStoredScript(input: {
  sourceType: "url" | "upload";
  languages: VideoLanguage[];
  outline: DraftInput["outline"];
  slideCount?: number;
  style?: NarrationStyle;
  maxSeconds?: number;
}): Promise<StoredScript> {
  const provider = activeProviderId();
  const versions = [];
  let warning: string | undefined;
  let modelAttempts: number | undefined;
  let model: string | undefined;
  let fidelityClaims: StoredScript["fidelityClaims"];
  let lengthNote: string | undefined;
  for (const language of input.languages) {
    const draftInput: DraftInput = {
      sourceType: input.sourceType,
      language,
      outline: input.outline,
      slideCount: input.slideCount,
      style: input.style,
      maxSeconds: input.maxSeconds,
    };
    if (provider === "openai") {
      try {
        const drafted = await draftWithOpenAI(
          draftInput,
          (input.maxSeconds ?? 0) > 120 ? LONG_SCRIPT_MODEL : scriptModel(),
        );
        modelAttempts = drafted.modelAttempts;
        model = drafted.model;
        fidelityClaims = drafted.fidelityClaims;
        lengthNote = drafted.lengthNote;
        const failure = scriptRuleFailure(drafted, draftInput.outline);
        if (failure) {
          warning = failure;
          versions.push(draftWithTemplate(draftInput));
          continue;
        }
        versions.push(drafted);
        continue;
      } catch (error) {
        if (error instanceof ScriptUnderFloorError || error instanceof ScriptRejectedError || error instanceof ScriptTooThinError) throw error;
        warning = error instanceof Error ? error.message : "OpenAI draft failed";
      }
    }
    versions.push(draftWithTemplate(draftInput));
  }
  const copy = classifyCopy(input.outline);
  const stored: StoredScript = {
    provider: warning ? "template" : provider,
    warning,
    ...(modelAttempts ? { modelAttempts } : {}),
    ...(model ? { model } : {}),
    ...(fidelityClaims ? { fidelityClaims } : {}),
    ...(lengthNote ? { lengthNote } : {}),
    copyType: copy.primary,
    ...(copy.secondary ? { copyTypeSecondary: copy.secondary } : {}),
    coreMessage: copy.coreMessage,
    versions,
  };
  if (!stored.warning) {
    const coverage = sourceCoverage({
      sourceType: input.sourceType,
      language: input.languages[0] ?? "en",
      outline: input.outline,
      slideCount: input.slideCount,
      style: input.style,
      maxSeconds: input.maxSeconds,
    });
    const thin = thinScriptWarning(estimateScriptSeconds(stored), input.maxSeconds, coverage.thin);
    if (thin) stored.warning = thin;
  }
  const band = durationBand(input.maxSeconds ?? 60);
  if (band.allowedMax > 120 && estimateScriptSeconds(stored) < band.targetMin) {
    const lines = stored.versions[0]?.scenes.map((scene) => scene.narration) ?? [];
    throw new ScriptTooThinError(Math.round(estimateScriptSeconds(stored)), lines, lines);
  }
  return stored;
}

export async function draftAllStyles(input: {
  sourceType: "url" | "upload";
  languages: VideoLanguage[];
  outline: DraftInput["outline"];
  slideCount?: number;
  maxSeconds?: number;
}) {
  const drafts = await Promise.all(
    narrationStyles.map(async (style) => [style, await draftStoredScript({ ...input, style })] as const),
  );
  return Object.fromEntries(drafts) as Record<NarrationStyle, StoredScript>;
}
