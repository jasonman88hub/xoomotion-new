import { MAX_VIDEO_SECONDS } from "@/lib/pricing";
import type { StoredScript } from "@/lib/script/types";

const END_CARD_SECONDS = 2.5;

export function estimateNarrationSeconds(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const cjk = trimmed.match(/[\u3400-\u9fff]/g)?.length ?? 0;
  const latinWords = trimmed
    .replace(/[\u3400-\u9fff]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
  return cjk / 4.2 + latinWords / 2.6;
}

export function estimateScriptSeconds(script: StoredScript) {
  const perVersion = script.versions.map((version) => {
    const spoken = version.scenes.reduce(
      (sum, scene) => sum + estimateNarrationSeconds(scene.narration) + 0.35,
      0,
    );
    return spoken + END_CARD_SECONDS;
  });
  return Math.max(0, ...perVersion);
}

export function scriptFitsLimit(script: StoredScript) {
  const seconds = estimateScriptSeconds(script);
  return { seconds, ok: seconds <= MAX_VIDEO_SECONDS };
}
