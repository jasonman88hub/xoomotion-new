import { applySocialAction } from "@/lib/social/engine";
import type { SocialStore } from "@/lib/social/store";
import { XOOER_BRAND, XOOER_CHANNELS, XOOER_FIXTURE_ACTOR, XOOER_MANUAL_CHANNELS, XOOER_SAMPLE_POSTS } from "@/lib/social/xooer";

/** Inserts the XOOER pilot brand, paused placeholders, and two sample drafts. No tokens. */
export async function seedXooerPilot(store: SocialStore, now = new Date()) {
  await store.saveBrand(XOOER_BRAND);
  for (const channel of XOOER_CHANNELS) await store.saveChannel(channel);
  for (const channel of XOOER_MANUAL_CHANNELS) await store.saveChannel(channel);
  const ctx = {
    now,
    runtime: { publishEnabled: false, sandbox: true },
    allowlist: null,
    ip: "",
    userAgent: "xooer-pilot-seed",
  };
  for (const sample of XOOER_SAMPLE_POSTS) {
    const existing = await store.findPost(sample.id);
    if (!existing) {
      const created = await applySocialAction(
        store,
        XOOER_FIXTURE_ACTOR,
        {
          type: "create",
          id: sample.id,
          brandId: XOOER_BRAND.id,
          title: sample.title,
          body: sample.body,
          proposedScheduledAt: sample.proposedScheduledAt,
          media: [],
          targets: sample.targets.map((target) => ({ channelId: target.channelId, options: {} })),
        },
        ctx,
      );
      if (!created.ok) throw new Error(created.error);
    }
    if (sample.requestApproval) {
      const post = await store.findPost(sample.id);
      if (post?.status === "draft") {
        const requested = await applySocialAction(store, XOOER_FIXTURE_ACTOR, { type: "request_approval", postId: sample.id }, ctx);
        if (!requested.ok) throw new Error(requested.error);
      }
    }
  }
}

export function assertLocalDatabase(url: string | undefined) {
  if (!url) throw new Error("DATABASE_URL is not set");
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error("DATABASE_URL is not a local URL");
  }
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error("Refusing to seed social data outside localhost");
  }
}
