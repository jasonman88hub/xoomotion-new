import { readEnv } from "@/lib/env";
import { draftWithOpenAI } from "@/lib/script/openai";
import { draftWithTemplate } from "@/lib/script/template";
import type { DraftInput, StoredScript, VideoLanguage } from "@/lib/script/types";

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
}): Promise<StoredScript> {
  const provider = activeProviderId();
  const versions = [];
  let warning: string | undefined;
  for (const language of input.languages) {
    const draftInput: DraftInput = {
      sourceType: input.sourceType,
      language,
      outline: input.outline,
      slideCount: input.slideCount,
    };
    if (provider === "openai") {
      try {
        versions.push(await draftWithOpenAI(draftInput));
        continue;
      } catch (error) {
        warning = error instanceof Error ? error.message : "OpenAI draft failed";
      }
    }
    versions.push(draftWithTemplate(draftInput));
  }
  return {
    provider: warning ? "template" : provider,
    warning,
    versions,
  };
}
