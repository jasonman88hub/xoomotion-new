import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildCommand, createSandboxTransport, createTransport } from "@/lib/social/adapters";
import { handleAdminSocial, handleBotDrafts } from "@/lib/social/api";
import { decryptToken, encryptToken } from "@/lib/social/crypto";
import { LATER_DEVELOPER_APPS, PLATFORM_CREDENTIAL_ENV, SOCIAL_RUNTIME_ENV } from "@/lib/social/credentials";
import { applySocialAction, publishDue, type SocialContext } from "@/lib/social/engine";
import { contentHash } from "@/lib/social/hash";
import { readSocialRuntime } from "@/lib/social/runtime";
import { createMemorySocialStore, type SocialStore } from "@/lib/social/store";
import { easternLocalToUtc } from "@/lib/social/time";
import { DRAFT_SCOPE, type SocialActor, type SocialAudit } from "@/lib/social/types";
import { proofIsFresh, UnconfiguredTwoFactorVerifier, type TwoFactorProof } from "@/lib/social/two-factor";
import { draftFieldsFromFinishedVideo, recordFinishedVideoDraft } from "@/lib/social/video-draft";
import { XOOER_BRAND, XOOER_CHANNELS, XOOER_NOT_ATTACHED } from "@/lib/social/xooer";
import { hashToken } from "@/lib/tokens";

const NOW = new Date("2026-11-29T15:00:00.000Z");
const DUE = new Date("2026-11-30T16:00:00.000Z");
const WHEN = "2026-11-30T15:00:00.000Z";
const TOKEN = "bot-token-not-a-secret";

function ctx(overrides: Partial<SocialContext> = {}): SocialContext {
  return {
    now: NOW,
    runtime: { publishEnabled: false, sandbox: true },
    allowlist: null,
    ip: "203.0.113.4",
    userAgent: "test",
    ...overrides,
  };
}

function bot(): SocialActor {
  return { kind: "bot", id: "bot_desk", name: "Desk", scope: DRAFT_SCOPE };
}

function human(role: "customer" | "admin" | "superadmin" = "superadmin"): SocialActor {
  return { kind: "human", id: "user_jason", role };
}

function proof(ageMs: number, userId = "user_jason"): TwoFactorProof {
  return { userId, method: "totp", verifiedAt: new Date(NOW.getTime() - ageMs) };
}

async function readyStore() {
  const store = createMemorySocialStore();
  await store.saveBrand(XOOER_BRAND);
  for (const channel of XOOER_CHANNELS) await store.saveChannel(channel);
  await store.saveBot({ id: "bot_desk", name: "Desk", tokenHash: hashToken(TOKEN), scope: DRAFT_SCOPE, revoked: false });
  return store;
}

const media = [{ r2Key: "jobs/job_1/en-16x9.mp4", checksum: "abc", aspect: "landscape" as const }];

async function createDraft(store: SocialStore, actor: SocialActor = bot(), targets = [{ channelId: "channel_xooer_youtube", options: {} }]) {
  const result = await applySocialAction(
    store,
    actor,
    {
      type: "create",
      brandId: XOOER_BRAND.id,
      title: "XOOER draft",
      body: "Sandbox copy",
      proposedScheduledAt: WHEN,
      media,
      targets,
    },
    ctx(),
  );
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error("draft");
  return result.postId;
}

async function schedule(store: SocialStore, postId: string) {
  const requested = await applySocialAction(store, human(), { type: "request_approval", postId }, ctx());
  assert.equal(requested.ok, true);
  const approved = await applySocialAction(store, human(), { type: "approve", postId, proof: proof(60_000) }, ctx());
  assert.equal(approved.ok, true);
  return approved;
}

test("XOOER seed is the pilot placeholders and nothing else", () => {
  assert.deepEqual(
    XOOER_CHANNELS.map((channel) => channel.platform),
    ["youtube", "tiktok", "instagram", "x", "linkedin"],
  );
  assert.equal(XOOER_CHANNELS.every((channel) => channel.authState === "not_authorized" && channel.paused), true);
  assert.equal(XOOER_CHANNELS.find((channel) => channel.platform === "youtube")?.handle, "@XOOER_GEO");
  assert.equal(XOOER_CHANNELS.find((channel) => channel.platform === "tiktok")?.handle, "@xooer_geo");
  assert.equal(XOOER_CHANNELS.find((channel) => channel.platform === "tiktok")?.publishMode, "inbox");
  const instagram = XOOER_CHANNELS.find((channel) => channel.platform === "instagram");
  assert.equal(instagram?.handle, "xooergeo");
  assert.equal(instagram?.accountStatus, "needs_fb_page");
  assert.equal(XOOER_CHANNELS.find((channel) => channel.platform === "x")?.handle, "@xooergeo");
  const linkedin = XOOER_CHANNELS.find((channel) => channel.platform === "linkedin");
  assert.equal(linkedin?.label, "XOOER GEO LAB");
  assert.equal(linkedin?.externalId, "113793961");
  assert.equal(linkedin?.externalUrl, "https://www.linkedin.com/company/xooer");
  assert.equal(XOOER_NOT_ATTACHED.some((item) => item.platform === "facebook"), true);
  assert.equal(XOOER_NOT_ATTACHED.some((item) => item.platform === "wordpress"), true);
  assert.equal(XOOER_NOT_ATTACHED.some((item) => item.platform === "xooer_news"), true);
  assert.equal(JSON.stringify(XOOER_CHANNELS).includes("token"), false);
});

test("a bot token cannot schedule or publish", async () => {
  const store = await readyStore();
  const postId = await createDraft(store);
  const request = await handleBotDrafts(
    { authorization: `Bearer ${TOKEN}`, payload: { action: "request_approval", postId, title: "XOOER draft", body: "Sandbox copy" }, ip: "", userAgent: "" },
    store,
    ctx(),
  );
  assert.equal(request.status, 403);
  const approve = await handleBotDrafts(
    { authorization: `Bearer ${TOKEN}`, payload: { action: "approve", postId }, ip: "", userAgent: "" },
    store,
    ctx(),
  );
  assert.equal(approve.status, 403);
  const scheduleAttempt = await handleBotDrafts(
    { authorization: `Bearer ${TOKEN}`, payload: { action: "schedule", postId, status: "scheduled" }, ip: "", userAgent: "" },
    store,
    ctx(),
  );
  assert.equal(scheduleAttempt.status, 403);
  const publish = await handleBotDrafts(
    { authorization: `Bearer ${TOKEN}`, payload: { action: "publish", postId }, ip: "", userAgent: "" },
    store,
    ctx(),
  );
  assert.equal(publish.status, 403);
  const post = await store.findPost(postId);
  assert.equal(post?.status, "draft");
  assert.equal(post?.contentHash, null);
  assert.equal((await store.listApprovals(postId)).length, 0);
  const direct = await applySocialAction(store, bot(), { type: "approve", postId, proof: proof(0) }, ctx());
  assert.equal(direct.ok, false);
  if (!direct.ok) assert.equal(direct.error, "forbidden");
  assert.equal((await store.findPost(postId))?.status, "draft");
});

test("a token outside social:draft cannot create a draft", async () => {
  const store = await readyStore();
  await store.saveBot({ id: "bot_other", name: "Other", tokenHash: hashToken("other-token"), scope: "social:publish", revoked: false });
  const result = await handleBotDrafts(
    {
      authorization: "Bearer other-token",
      payload: { action: "create", title: "Nope", body: "Nope", proposedScheduledAt: null, media: [], targets: [] },
      ip: "",
      userAgent: "",
    },
    store,
    ctx(),
  );
  assert.equal(result.status, 403);
  assert.equal((await store.listPosts(XOOER_BRAND.id)).length, 0);
});

test("approval requires a superadmin session and a two-factor check from the last 5 minutes", async () => {
  const store = await readyStore();
  const postId = await createDraft(store);
  const admin = await applySocialAction(store, human("admin"), { type: "request_approval", postId }, ctx());
  assert.equal(admin.ok, false);
  if (!admin.ok) assert.equal(admin.error, "forbidden");
  const requested = await applySocialAction(store, human(), { type: "request_approval", postId }, ctx());
  assert.equal(requested.ok, true);
  const missing = await applySocialAction(store, human(), { type: "approve", postId, proof: null }, ctx());
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.error, "missing_two_factor");
  const stale = await applySocialAction(store, human(), { type: "approve", postId, proof: proof(5 * 60 * 1000 + 1) }, ctx());
  assert.equal(stale.ok, false);
  if (!stale.ok) assert.equal(stale.error, "stale_two_factor");
  const otherUser = await applySocialAction(store, human(), { type: "approve", postId, proof: proof(1_000, "someone_else") }, ctx());
  assert.equal(otherUser.ok, false);
  if (!otherUser.ok) assert.equal(otherUser.error, "missing_two_factor");
  assert.equal((await store.findPost(postId))?.status, "pending_approval");
  const fresh = await applySocialAction(store, human(), { type: "approve", postId, proof: proof(5 * 60 * 1000) }, ctx());
  assert.equal(fresh.ok, true);
  const post = await store.findPost(postId);
  assert.equal(post?.status, "scheduled");
  assert.equal((await store.listApprovals(postId)).length, 1);
  assert.equal(post?.contentHash, contentHash({ title: post!.title, body: post!.body, scheduledAt: WHEN, media, targets: post!.targets }));
  const form = new FormData();
  form.set("locale", "en");
  form.set("next", "/en/admin/social");
  form.set("action", "publish");
  form.set("postId", postId);
  const route = await handleAdminSocial({ id: "user_jason", role: "superadmin" }, form, store, { ...ctx(), verifier: new UnconfiguredTwoFactorVerifier() });
  assert.equal(route.status, 200);
  if (route.status === 200) assert.match(route.redirect, /forbidden/);
  assert.equal((await store.findPost(postId))?.status, "scheduled");
});

test("an edit after approval returns the post to draft and the publisher will not send it", async () => {
  const store = await readyStore();
  const postId = await createDraft(store);
  await schedule(store, postId);
  const edited = await applySocialAction(
    store,
    bot(),
    {
      type: "edit",
      postId,
      title: "XOOER draft",
      body: "Sandbox copy changed",
      proposedScheduledAt: WHEN,
      media,
      targets: [{ channelId: "channel_xooer_youtube", options: {} }],
    },
    ctx(),
  );
  assert.equal(edited.ok, true);
  if (edited.ok) assert.equal(edited.status, "draft");
  const post = await store.findPost(postId);
  assert.equal(post?.contentHash, null);
  assert.equal(post?.scheduledAt, null);
  assert.equal((await store.listApprovals(postId)).length, 1);
  const tick = await publishDue(store, ctx({ runtime: { publishEnabled: true, sandbox: true } }));
  assert.equal(tick.outcome, "idle");
  assert.equal((await store.findPost(postId))?.status, "draft");
});

test("the kill switch and live mode both refuse to publish", async () => {
  const store = await readyStore();
  const postId = await createDraft(store);
  await schedule(store, postId);
  await store.saveChannel({ ...XOOER_CHANNELS[0]!, paused: false });
  const killed = await publishDue(store, ctx({ now: DUE, runtime: { publishEnabled: false, sandbox: true } }));
  assert.equal(killed.outcome, "skipped");
  if (killed.outcome === "skipped") assert.equal(killed.reason, "kill_switch");
  assert.equal((await store.findPost(postId))?.status, "scheduled");
  const live = await publishDue(store, ctx({ now: DUE, runtime: { publishEnabled: true, sandbox: false } }));
  assert.equal(live.outcome, "skipped");
  if (live.outcome === "skipped") assert.equal(live.reason, "live_disabled");
  assert.equal((await store.findPost(postId))?.status, "scheduled");
  assert.throws(() => createTransport({ publishEnabled: true, sandbox: false }), /live_disabled/);
  assert.equal(readSocialRuntime({}).publishEnabled, false);
  assert.equal(readSocialRuntime({}).sandbox, true);
  assert.equal(readSocialRuntime({ SOCIAL_PUBLISH_ENABLED: "true", SOCIAL_SANDBOX: "false" }).sandbox, false);
});

test("sandbox publish requires a matching approval and does not call the network", async () => {
  const store = await readyStore();
  const postId = await createDraft(store);
  await schedule(store, postId);
  await store.saveChannel({ ...XOOER_CHANNELS[0]!, paused: false });
  const calls: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    calls.push("fetch");
    throw new Error("network");
  }) as typeof fetch;
  try {
    const published = await publishDue(store, ctx({ now: DUE, runtime: { publishEnabled: true, sandbox: true } }), createSandboxTransport());
    assert.equal(published.outcome, "published");
    if (published.outcome === "published") {
      assert.equal(published.receipts[0]?.mode, "sandbox");
      assert.match(published.receipts[0]?.externalId ?? "", /^sandbox:youtube:/);
    }
  } finally {
    globalThis.fetch = original;
  }
  assert.deepEqual(calls, []);
  const post = await store.findPost(postId);
  assert.equal(post?.status, "published");
  assert.equal((await store.listApprovals(postId)).length, 1);
  const edited = await applySocialAction(
    store,
    human(),
    {
      type: "edit",
      postId,
      title: post?.title ?? "",
      body: "changed after publish",
      proposedScheduledAt: WHEN,
      media,
      targets: post?.targets ?? [],
    },
    ctx(),
  );
  assert.equal(edited.ok, false);
  if (!edited.ok) assert.equal(edited.error, "locked");
  assert.equal((await store.findPost(postId))?.status, "published");
});

test("a scheduled post without a matching approval cannot be stored or published", async () => {
  const store = await readyStore();
  const postId = await createDraft(store);
  const post = await store.findPost(postId);
  assert.ok(post);
  await assert.rejects(() =>
    store.commit({
      post: {
        op: "update",
        value: { ...post, status: "scheduled", contentHash: "abc", scheduledAt: WHEN, updatedAt: NOW.toISOString() },
      },
    }),
  );
  assert.equal((await store.findPost(postId))?.status, "draft");
  await schedule(store, postId);
  const scheduled = await store.findPost(postId);
  assert.ok(scheduled?.contentHash);
  await store.commit({
    post: { op: "update", value: { ...scheduled, body: "tampered", updatedAt: NOW.toISOString() } },
    audit: audit(postId),
  });
  await store.saveChannel({ ...XOOER_CHANNELS[0]!, paused: false });
  const refused = await publishDue(store, ctx({ now: DUE, runtime: { publishEnabled: true, sandbox: true } }));
  assert.equal(refused.outcome, "failed");
  if (refused.outcome === "failed") assert.equal(refused.reason, "hash_mismatch");
  assert.notEqual((await store.findPost(postId))?.status, "published");
});

test("approval rows are append-only and Instagram stays blocked without a Facebook Page", async () => {
  const store = await readyStore();
  const postId = await createDraft(store, bot(), [{ channelId: "channel_xooer_instagram", options: {} }]);
  await schedule(store, postId);
  const [approval] = await store.listApprovals(postId);
  assert.ok(approval);
  await assert.rejects(() => store.commit({ approval }), /append-only/);
  await store.saveChannel({ ...XOOER_CHANNELS[2]!, paused: false });
  const refused = await publishDue(store, ctx({ now: DUE, runtime: { publishEnabled: true, sandbox: true } }));
  assert.equal(refused.outcome, "failed");
  if (refused.outcome === "failed") assert.equal(refused.reason, "needs_fb_page");
  assert.equal((await store.listApprovals(postId)).length, 1);
});

test("platform adapters stay generic and sandbox-only", () => {
  const wordpress = buildCommand(
    { id: "post_1", title: "Hello", body: "Body", media: [] },
    { ...XOOER_CHANNELS[0]!, id: "channel_wp", platform: "wordpress", publishMode: "standard", accountStatus: "not_authorized" },
  );
  assert.equal(wordpress.ok, true);
  const news = buildCommand(
    { id: "post_1", title: "Hello", body: "Body", media },
    { ...XOOER_CHANNELS[0]!, platform: "xooer_news" },
  );
  assert.equal(news.ok, false);
  if (!news.ok) assert.equal(news.error, "reserved");
  const direct = buildCommand(
    { id: "post_1", title: "Hello", body: "Body", media },
    { ...XOOER_CHANNELS[1]!, publishMode: "standard" },
  );
  assert.equal(direct.ok, false);
  if (!direct.ok) assert.equal(direct.error, "tiktok_inbox_only");
  const inbox = buildCommand({ id: "post_1", title: "Hello", body: "Body", media }, XOOER_CHANNELS[1]!);
  assert.equal(inbox.ok, true);
  if (inbox.ok) assert.equal(inbox.command.mode, "inbox");
  const sql = readFileSync(new URL("../prisma/migrations/20261129120000_social_scheduling/migration.sql", import.meta.url), "utf8");
  assert.match(sql, /social_post_approval_required/);
  assert.match(sql, /without a matching approval record/);
  assert.match(sql, /BEFORE UPDATE OR DELETE ON "SocialApproval"/);
  assert.match(sql, /BEFORE UPDATE OR DELETE ON "SocialAuditLog"/);
  const api = readFileSync(new URL("../lib/social/api.ts", import.meta.url), "utf8");
  const route = readFileSync(new URL("../app/api/social/drafts/route.ts", import.meta.url), "utf8");
  const admin = readFileSync(new URL("../app/api/admin/social/route.ts", import.meta.url), "utf8");
  assert.equal(api.includes("publishDue"), false);
  assert.equal(route.includes("publishDue"), false);
  assert.equal(admin.includes("publishDue"), false);
  const worker = readFileSync(new URL("../worker/index.ts", import.meta.url), "utf8");
  assert.match(worker, /processSocialPublishTick/);
  assert.equal(worker.includes("fly.toml"), false);
});

test("a finished video becomes a draft and does not schedule itself", async () => {
  const fields = draftFieldsFromFinishedVideo({
    jobId: "job_42",
    title: "Harbor film",
    scriptJson: JSON.stringify({ versions: [{ scenes: [{ narration: "A calm harbor." }] }] }),
    outputJson: JSON.stringify({ files: [{ name: "en-16x9.mp4", format: "16:9", language: "en" }] }),
  });
  assert.match(fields.body, /calm harbor/);
  assert.equal(fields.media[0]?.r2Key, "jobs/job_42/en-16x9.mp4");
  const store = await readyStore();
  const first = await recordFinishedVideoDraft(
    { id: "job_42", title: "Harbor film", scriptJson: null, outputJson: JSON.stringify({ files: [] }) },
    store,
  );
  assert.equal(first, "created");
  const again = await recordFinishedVideoDraft({ id: "job_42", title: "Harbor film", scriptJson: null, outputJson: null }, store);
  assert.equal(again, "exists");
  const [post] = await store.listPosts(XOOER_BRAND.id);
  assert.equal(post?.status, "draft");
  assert.equal(post?.jobId, "job_42");
  assert.equal(post?.scheduledAt, null);
});

test("token encryption round-trips only with a key supplied by the caller", () => {
  assert.throws(() => encryptToken("hello", ""), /SOCIAL_TOKEN_KEY/);
  const key = randomBytes(32).toString("base64");
  const sealed = encryptToken("hello", key);
  assert.equal(decryptToken(sealed, key), "hello");
  assert.equal(sealed.includes("hello"), false);
});

test("Eastern draft times convert without shifting the calendar day", () => {
  const utc = easternLocalToUtc("2026-11-30T10:00");
  assert.equal(utc?.toISOString(), "2026-11-30T15:00:00.000Z");
});

test("later platform setup is names only", () => {
  assert.equal(SOCIAL_RUNTIME_ENV.includes("SOCIAL_PUBLISH_ENABLED"), true);
  assert.equal(SOCIAL_RUNTIME_ENV.includes("SOCIAL_TOKEN_KEY"), true);
  assert.equal(PLATFORM_CREDENTIAL_ENV.youtube.includes("YOUTUBE_CLIENT_ID"), true);
  assert.equal(PLATFORM_CREDENTIAL_ENV.tiktok.includes("TIKTOK_CLIENT_KEY"), true);
  assert.equal(PLATFORM_CREDENTIAL_ENV.instagram.includes("META_APP_ID"), true);
  assert.equal(PLATFORM_CREDENTIAL_ENV.x.includes("X_CLIENT_ID"), true);
  assert.equal(PLATFORM_CREDENTIAL_ENV.linkedin.includes("LINKEDIN_CLIENT_ID"), true);
  assert.equal(PLATFORM_CREDENTIAL_ENV.wordpress.includes("WORDPRESS_APP_PASSWORD"), true);
  assert.equal(PLATFORM_CREDENTIAL_ENV.xooer_news.length, 0);
  assert.equal(LATER_DEVELOPER_APPS.length >= 5, true);
  const blob = JSON.stringify({ SOCIAL_RUNTIME_ENV, PLATFORM_CREDENTIAL_ENV, LATER_DEVELOPER_APPS });
  assert.equal(blob.includes("sk_live"), false);
  assert.equal(proofIsFresh(proof(0), "user_jason", NOW), true);
});

function audit(postId: string): SocialAudit {
  return {
    id: `audit_${postId}_tamper`,
    postId,
    actorKind: "publisher",
    actorId: "test",
    action: "tamper",
    fromStatus: "scheduled",
    toStatus: "scheduled",
    contentHash: "",
    ip: "",
    userAgent: "",
    detail: "test tamper",
    createdAt: NOW.toISOString(),
  };
}
