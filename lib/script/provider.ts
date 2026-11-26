import { estimateScriptSeconds } from "@/lib/duration";
import { readEnv } from "@/lib/env";
import { thinScriptWarning } from "@/lib/script/compose";
import { classifyCopy } from "@/lib/script/copy-type";
import { draftWithOpenAI } from "@/lib/script/openai";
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
        const drafted = await draftWithOpenAI(draftInput);
        const seconds = estimateScriptSeconds({ provider: "openai", versions: [drafted] });
        modelAttempts = drafted.modelAttempts;
        if (seconds < 40) {
          warning = "Model script stayed under 40 seconds";
          versions.push(draftWithTemplate(draftInput));
          continue;
        }
        versions.push(drafted);
        continue;
      } catch (error) {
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
    copyType: copy.primary,
    ...(copy.secondary ? { copyTypeSecondary: copy.secondary } : {}),
    coreMessage: copy.coreMessage,
    versions,
  };
  if (!stored.warning && (stored.provider === "template" || stored.provider === "slides")) {
    const thin = thinScriptWarning(estimateScriptSeconds(stored), input.maxSeconds);
    if (thin) stored.warning = thin;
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
