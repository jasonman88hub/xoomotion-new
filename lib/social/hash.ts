import { createHash } from "node:crypto";
import type { SocialMedia, SocialTarget } from "@/lib/social/types";

export type ContentHashInput = {
  title: string;
  body: string;
  scheduledAt: string;
  media: SocialMedia[];
  targets: SocialTarget[];
};

function sortedOptions(options: Record<string, string>) {
  return Object.fromEntries(Object.entries(options).sort(([left], [right]) => left.localeCompare(right)));
}

export function contentHash(input: ContentHashInput) {
  const canonical = {
    body: input.body,
    media: [...input.media]
      .map((item) => ({ aspect: item.aspect, checksum: item.checksum, r2Key: item.r2Key }))
      .sort((left, right) => left.r2Key.localeCompare(right.r2Key)),
    scheduledAt: input.scheduledAt,
    targets: [...input.targets]
      .map((target) => ({ channelId: target.channelId, options: sortedOptions(target.options) }))
      .sort((left, right) => left.channelId.localeCompare(right.channelId)),
    title: input.title,
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

export function sameDraftContent(
  left: { title: string; body: string; proposedScheduledAt: string | null; media: SocialMedia[]; targets: SocialTarget[] },
  right: { title: string; body: string; proposedScheduledAt: string | null; media: SocialMedia[]; targets: SocialTarget[] },
) {
  const pack = (value: typeof left) =>
    JSON.stringify({
      body: value.body,
      media: [...value.media].sort((a, b) => a.r2Key.localeCompare(b.r2Key)),
      proposedScheduledAt: value.proposedScheduledAt,
      targets: [...value.targets]
        .map((target) => ({ channelId: target.channelId, options: sortedOptions(target.options) }))
        .sort((a, b) => a.channelId.localeCompare(b.channelId)),
      title: value.title,
    });
  return pack(left) === pack(right);
}
