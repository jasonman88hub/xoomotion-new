import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCommand, createSandboxTransport } from "@/lib/social/adapters";
import { handleBotDrafts } from "@/lib/social/api";
import { applySocialAction, publishDue, type SocialContext } from "@/lib/social/engine";
import { buildPublishPack } from "@/lib/social/publish-pack";
import { createMemorySocialStore } from "@/lib/social/store";
import { DRAFT_SCOPE, type SocialActor } from "@/lib/social/types";
import { createSandboxWechatDraftClient } from "@/lib/social/wechat-oa";
import { XOOER_BRAND, XOOER_CHANNELS, XOOER_MANUAL_CHANNELS } from "@/lib/social/xooer";
import { hashToken } from "@/lib/tokens";
import type { TwoFactorProof } from "@/lib/social/two-factor";

const NOW = new Date("2026-11-29T15:00:00.000Z");
const DUE = new Date("2026-11-30T16:00:00.000Z");
const WHEN = "2026-11-30T15:00:00.000Z";
const URL = "https://www.xiaohongshu.com/explore/xooer-pilot";

function ctx(overrides: Partial<SocialContext> = {}): SocialContext {
  return {
    now: NOW,
    runtime: { publishEnabled: true, sandbox: true },
    allowlist: null,
    ip: "",
    userAgent: "test",
    ...overrides,
  };
}

function human(): SocialActor {
  return { kind: "human", id: "user_jason", role: "superadmin" };
}

function proof(): TwoFactorProof {
  return { userId: "user_jason", method: "totp", verifiedAt: new Date(NOW.getTime() - 60_000) };
}

async function storeWith(channelId: string) {
  const store = createMemorySocialStore();
  await store.saveBrand(XOOER_BRAND);
  for (const channel of [...XOOER_CHANNELS, ...XOOER_MANUAL_CHANNELS]) await store.saveChannel(channel);
  if (channelId.startsWith("channel_xooer_youtube") || channelId.startsWith("channel_xooer_x")) {
    const channel = XOOER_CHANNELS.find((item) => item.id === channelId);
    if (channel) await store.saveChannel({ ...channel, paused: false });
  }
  await store.saveBot({ id: "bot_desk", name: "Desk", tokenHash: hashToken("bot-token"), scope: DRAFT_SCOPE, revoked: false });
  return store;
}

async function approved(store: Awaited<ReturnType<typeof storeWith>>, channelId: string, withMedia = false) {
  const created = await applySocialAction(
    store,
    { kind: "bot", id: "bot_desk", name: "Desk", scope: DRAFT_SCOPE },
    {
      type: "create",
      brandId: XOOER_BRAND.id,
      title: "XOOER note",
      body: "A sandbox caption #XOOER",
      proposedScheduledAt: WHEN,
      media: withMedia ? [{ r2Key: "jobs/job_1/en-16x9.mp4", checksum: "abc", aspect: "landscape" }] : [],
      targets: [{ channelId, options: {} }],
    },
    ctx(),
  );
  assert.equal(created.ok, true);
  if (!created.ok) throw new Error("create");
  assert.equal((await applySocialAction(store, human(), { type: "request_approval", postId: created.postId }, ctx())).ok, true);
  assert.equal((await applySocialAction(store, human(), { type: "approve", postId: created.postId, proof: proof() }, ctx())).ok, true);
  return created.postId;
}

test("manual targets wait for a person and never call a platform", async () => {
  const store = await storeWith("channel_xooer_xiaohongshu");
  const postId = await approved(store, "channel_xooer_xiaohongshu");
  let deliveries = 0;
  const transport = createSandboxTransport();
  const original = transport.deliver.bind(transport);
  transport.deliver = async (command) => {
    deliveries += 1;
    return original(command);
  };
  const calls: string[] = [];
  const fetchImpl = globalThis.fetch;
  globalThis.fetch = (async () => {
    calls.push("fetch");
    throw new Error("network");
  }) as typeof fetch;
  try {
    const tick = await publishDue(store, ctx({ now: DUE }), transport);
    assert.equal(tick.outcome, "queued_manual");
  } finally {
    globalThis.fetch = fetchImpl;
  }
  assert.equal(deliveries, 0);
  assert.deepEqual(calls, []);
  const post = await store.findPost(postId);
  assert.equal(post?.status, "scheduled");
  assert.equal(post?.targets[0]?.status, "awaiting_manual_publish");
  assert.equal(post?.targets[0]?.publishedUrl, "");
});

test("a target can be marked published only with a URL, approval, and fresh two-factor", async () => {
  const store = await storeWith("channel_xooer_xiaohongshu");
  const postId = await approved(store, "channel_xooer_xiaohongshu");
  await publishDue(store, ctx({ now: DUE }));
  const missing = await applySocialAction(
    store,
    human(),
    { type: "record_published_url", postId, channelId: "channel_xooer_xiaohongshu", publishedUrl: "", proof: proof() },
    ctx(),
  );
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.error, "missing_published_url");
  const bot = await handleBotDrafts(
    {
      authorization: "Bearer bot-token",
      payload: { action: "record_published_url", postId, channelId: "channel_xooer_xiaohongshu", publishedUrl: URL },
      ip: "",
      userAgent: "",
    },
    store,
    ctx(),
  );
  assert.equal(bot.status, 403);
  assert.equal((await store.findPost(postId))?.targets[0]?.status, "awaiting_manual_publish");
  const saved = await applySocialAction(
    store,
    human(),
    { type: "record_published_url", postId, channelId: "channel_xooer_xiaohongshu", publishedUrl: URL, proof: proof() },
    ctx(),
  );
  assert.equal(saved.ok, true);
  const post = await store.findPost(postId);
  assert.equal(post?.targets[0]?.status, "published");
  assert.equal(post?.targets[0]?.publishedUrl, URL);
  const audits = await store.listAudits(20);
  assert.equal(audits.some((row) => row.action === "manual_published" && row.detail.startsWith(URL)), true);
  const pack = buildPublishPack(post!, await store.listApprovals(postId));
  assert.equal(pack.locked, false);
  if (!pack.locked) {
    assert.match(pack.caption, /XOOER note/);
    assert.equal(pack.hashtags, "#XOOER");
  }
});

test("recording a URL without an approval does not publish", async () => {
  const store = await storeWith("channel_xooer_xiaohongshu");
  const created = await applySocialAction(
    store,
    human(),
    {
      type: "create",
      brandId: XOOER_BRAND.id,
      title: "Unlocked",
      body: "Not approved",
      proposedScheduledAt: WHEN,
      media: [],
      targets: [{ channelId: "channel_xooer_xiaohongshu", options: {} }],
    },
    ctx(),
  );
  assert.equal(created.ok, true);
  if (!created.ok) throw new Error("create");
  const pack = buildPublishPack((await store.findPost(created.postId))!, []);
  assert.equal(pack.locked, true);
  const recorded = await applySocialAction(
    store,
    human(),
    { type: "record_published_url", postId: created.postId, channelId: "channel_xooer_xiaohongshu", publishedUrl: URL, proof: proof() },
    ctx(),
  );
  assert.equal(recorded.ok, false);
  if (!recorded.ok) assert.equal(recorded.error, "approval_required");
  assert.equal((await store.findPost(created.postId))?.status, "draft");
  assert.equal((await store.listApprovals(created.postId)).length, 0);
});

test("the WeChat draft box is off by default and the sandbox client never publishes", async () => {
  const store = await storeWith("channel_xooer_wechat_oa");
  const postId = await approved(store, "channel_xooer_wechat_oa", true);
  const off = await publishDue(store, ctx({ now: DUE, wechatDrafts: false }));
  assert.equal(off.outcome, "queued_manual");
  assert.equal((await store.findPost(postId))?.targets[0]?.status, "awaiting_manual_publish");

  const again = createMemorySocialStore();
  await again.saveBrand(XOOER_BRAND);
  for (const channel of XOOER_MANUAL_CHANNELS) await again.saveChannel(channel);
  const created = await applySocialAction(
    again,
    human(),
    {
      type: "create",
      brandId: XOOER_BRAND.id,
      title: "Draft box",
      body: "Hold for review",
      proposedScheduledAt: WHEN,
      media: [{ r2Key: "jobs/job_2/cover.png", checksum: "def", aspect: "landscape" }],
      targets: [{ channelId: "channel_xooer_wechat_oa", options: {} }],
    },
    ctx(),
  );
  assert.equal(created.ok, true);
  if (!created.ok) throw new Error("create");
  await applySocialAction(again, human(), { type: "request_approval", postId: created.postId }, ctx());
  await applySocialAction(again, human(), { type: "approve", postId: created.postId, proof: proof() }, ctx());
  const client = createSandboxWechatDraftClient();
  const tick = await publishDue(again, ctx({ now: DUE, wechatDrafts: true }), createSandboxTransport(), client);
  assert.equal(tick.outcome, "draft_box");
  assert.deepEqual(client.calls, ["media/upload:jobs/job_2/cover.png", "draft/add:Draft box"]);
  assert.equal("freepublish" in client, false);
  assert.equal((await again.findPost(created.postId))?.targets[0]?.status, "platform_draft_created");
  const marked = await applySocialAction(
    again,
    human(),
    { type: "record_published_url", postId: created.postId, channelId: "channel_xooer_wechat_oa", publishedUrl: "https://mp.weixin.qq.com/s/example", proof: proof() },
    ctx(),
  );
  assert.equal(marked.ok, true);
  assert.equal((await again.findPost(created.postId))?.targets[0]?.publishedUrl, "https://mp.weixin.qq.com/s/example");
});

test("overseas adapters stay sandboxed and X does not send", async () => {
  const post = { id: "post_1", title: "Hello", body: "Body", media: [{ r2Key: "jobs/job_1/a.mp4", checksum: "abc", aspect: "landscape" as const }] };
  const linkedin = buildCommand(post, XOOER_CHANNELS.find((channel) => channel.platform === "linkedin")!);
  assert.equal(linkedin.ok, true);
  if (linkedin.ok) assert.equal(linkedin.command.destination, "member");
  const facebook = buildCommand(post, { ...XOOER_CHANNELS[0]!, platform: "facebook", kind: "api" });
  assert.equal(facebook.ok, true);
  if (facebook.ok) assert.equal(facebook.command.destination, "page");
  const youtube = buildCommand(post, XOOER_CHANNELS[0]!);
  assert.equal(youtube.ok, true);
  const tiktok = buildCommand(post, XOOER_CHANNELS.find((channel) => channel.platform === "tiktok")!);
  assert.equal(tiktok.ok, true);
  if (tiktok.ok) assert.equal(tiktok.command.destination, "inbox");
  const x = buildCommand(post, XOOER_CHANNELS.find((channel) => channel.platform === "x")!);
  assert.equal(x.ok, false);
  if (!x.ok) assert.equal(x.error, "x_disabled");

  const store = await storeWith("channel_xooer_x");
  const postId = await approved(store, "channel_xooer_x", true);
  const calls: string[] = [];
  const fetchImpl = globalThis.fetch;
  globalThis.fetch = (async () => {
    calls.push("fetch");
    throw new Error("network");
  }) as typeof fetch;
  try {
    const tick = await publishDue(store, ctx({ now: DUE }));
    assert.equal(tick.outcome, "blocked");
    if (tick.outcome === "blocked") assert.equal(tick.reason, "x_disabled");
  } finally {
    globalThis.fetch = fetchImpl;
  }
  assert.deepEqual(calls, []);
  assert.notEqual((await store.findPost(postId))?.status, "published");
  assert.equal(XOOER_MANUAL_CHANNELS.map((channel) => channel.platform).length, 9);
  assert.equal(XOOER_MANUAL_CHANNELS.every((channel) => channel.kind === "manual" && channel.authState === "not_authorized"), true);
});
