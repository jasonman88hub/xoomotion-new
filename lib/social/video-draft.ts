import { createHash } from "node:crypto";
import { getPrisma } from "@/lib/prisma";
import { outputObjectKey } from "@/lib/storage";
import { applySocialAction } from "@/lib/social/engine";
import { createPrismaSocialStore } from "@/lib/social/prisma-store";
import { readSocialRuntime } from "@/lib/social/runtime";
import type { SocialStore } from "@/lib/social/store";
import { PILOT_BRAND_SLUG, VIDEO_ACTOR_ID, type SocialMedia } from "@/lib/social/types";

type OutputFile = { name?: string; format?: string; language?: string };

export function draftFieldsFromFinishedVideo(input: { jobId: string; title: string; scriptJson: string | null; outputJson: string | null }) {
  const narration = narrationFrom(input.scriptJson);
  const media = mediaFrom(input.jobId, input.outputJson);
  const title = input.title.trim().slice(0, 200) || "Finished video";
  const body = (narration || `Finished video ${input.jobId}. Review before scheduling.`).slice(0, 8000);
  return { title, body, media };
}

export async function recordFinishedVideoDraft(
  job: { id: string; title: string; scriptJson: string | null; outputJson: string | null },
  store?: SocialStore,
): Promise<"created" | "exists" | "skipped" | "error"> {
  try {
    const active = store ?? prismaStore();
    if (!active) return "skipped";
    const brand = await active.findBrand(PILOT_BRAND_SLUG);
    if (!brand) return "skipped";
    const existing = await active.findPostByJob(job.id);
    if (existing) return "exists";
    const fields = draftFieldsFromFinishedVideo({
      jobId: job.id,
      title: job.title,
      scriptJson: job.scriptJson,
      outputJson: job.outputJson,
    });
    const result = await applySocialAction(
      active,
      { kind: "video", id: VIDEO_ACTOR_ID },
      {
        type: "create",
        brandId: brand.id,
        title: fields.title,
        body: fields.body,
        proposedScheduledAt: null,
        media: fields.media,
        targets: [],
        jobId: job.id,
      },
      { now: new Date(), runtime: readSocialRuntime(), allowlist: null, ip: "", userAgent: "render-worker" },
    );
    return result.ok ? "created" : "error";
  } catch {
    return "error";
  }
}

function prismaStore() {
  const prisma = getPrisma();
  if (!prisma) return null;
  return createPrismaSocialStore(prisma);
}

function narrationFrom(scriptJson: string | null) {
  if (!scriptJson) return "";
  try {
    const parsed = JSON.parse(scriptJson) as { versions?: { scenes?: { narration?: string }[] }[] };
    const scenes = parsed.versions?.[0]?.scenes ?? [];
    return scenes
      .map((scene) => scene.narration?.trim() ?? "")
      .filter((line) => line.length > 0)
      .join("\n\n");
  } catch {
    return "";
  }
}

function mediaFrom(jobId: string, outputJson: string | null): SocialMedia[] {
  if (!outputJson) return [];
  try {
    const parsed = JSON.parse(outputJson) as { files?: OutputFile[] };
    const media: SocialMedia[] = [];
    for (const file of parsed.files ?? []) {
      if (!file.name || (file.format !== "16:9" && file.format !== "9:16")) continue;
      const r2Key = outputObjectKey(jobId, file.name);
      const aspect = file.format === "16:9" ? "landscape" : "portrait";
      const checksum = createHash("sha256").update(`${r2Key}\n${file.format}\n${file.language ?? ""}`).digest("hex");
      media.push({ r2Key, checksum, aspect });
    }
    return media;
  } catch {
    return [];
  }
}
