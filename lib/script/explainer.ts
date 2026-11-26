import { composeExplainer } from "@/lib/script/compose";
import type { DraftInput, VideoScript } from "@/lib/script/types";

/** English explainers: hook, problem, product, benefits, proof, then the real address. */
export function englishExplainer(input: DraftInput): VideoScript {
  return composeExplainer({ ...input, language: "en" });
}

export function siteHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}
