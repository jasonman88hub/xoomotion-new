import { composeExplainer } from "@/lib/script/compose";
import type { DraftInput, VideoScript } from "@/lib/script/types";

export function draftWithTemplate(input: DraftInput): VideoScript {
  return composeExplainer(input);
}
