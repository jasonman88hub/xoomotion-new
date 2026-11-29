import { randomUUID } from "node:crypto";
import { buildCommand, createSandboxTransport, type SandboxReceipt, type SocialTransport } from "@/lib/social/adapters";
import { contentHash, sameDraftContent } from "@/lib/social/hash";
import { publishGate, type SocialRuntime } from "@/lib/social/runtime";
import type { SocialCommit, SocialStore } from "@/lib/social/store";
import { proofIsFresh, type TwoFactorProof } from "@/lib/social/two-factor";
import {
  DRAFT_SCOPE,
  type SocialActor,
  type SocialApproval,
  type SocialAudit,
  type SocialChannel,
  type SocialError,
  type SocialMedia,
  type SocialPost,
  type SocialStatus,
  type SocialTarget,
} from "@/lib/social/types";

export type DraftFields = {
  title: string;
  body: string;
  proposedScheduledAt: string | null;
  media: SocialMedia[];
  targets: SocialTarget[];
  jobId?: string | null;
};

export type SocialAction =
  | ({ type: "create"; id?: string; brandId: string } & DraftFields)
  | ({ type: "edit"; postId: string } & DraftFields)
  | { type: "request_approval"; postId: string }
  | { type: "approve"; postId: string; proof: TwoFactorProof | null };

export type SocialContext = {
  now: Date;
  runtime: SocialRuntime;
  allowlist: readonly string[] | null;
  ip: string;
  userAgent: string;
};

export type ApplyResult = { ok: true; postId: string; status: SocialStatus } | { ok: false; error: SocialError; postId?: string };

export type PublishTickResult =
  | { outcome: "idle" }
  | { outcome: "skipped"; reason: "kill_switch" | "live_disabled" }
  | { outcome: "blocked"; postId: string; reason: SocialError }
  | { outcome: "failed"; postId: string; reason: SocialError }
  | { outcome: "published"; postId: string; receipts: SandboxReceipt[] };

const REVERTIBLE: readonly SocialStatus[] = ["pending_approval", "scheduled", "failed"];

function stamp(now: Date) {
  return now.toISOString();
}

function clip(value: string, max: number) {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function actorOf(actor: SocialActor): Pick<SocialAudit, "actorKind" | "actorId"> {
  switch (actor.kind) {
    case "bot":
      return { actorKind: "bot", actorId: actor.id };
    case "human":
      return { actorKind: "human", actorId: actor.id };
    case "publisher":
      return { actorKind: "publisher", actorId: actor.id };
    case "video":
      return { actorKind: "video", actorId: actor.id };
    default: {
      const exhaustive: never = actor;
      return exhaustive;
    }
  }
}

function canWriteDraft(actor: SocialActor, action: "create" | "edit") {
  switch (actor.kind) {
    case "bot":
      return actor.scope === DRAFT_SCOPE;
    case "video":
      return action === "create";
    case "human":
      return actor.role === "superadmin";
    case "publisher":
      return false;
    default: {
      const exhaustive: never = actor;
      return exhaustive;
    }
  }
}

function isApprover(actor: SocialActor, allowlist: readonly string[] | null) {
  if (actor.kind !== "human" || actor.role !== "superadmin") return false;
  if (allowlist && allowlist.length > 0 && !allowlist.includes(actor.id)) return false;
  return true;
}

function validSchedule(value: string | null) {
  if (!value) return false;
  return !Number.isNaN(new Date(value).getTime());
}

function fieldsLookValid(fields: DraftFields): SocialError | null {
  if (!fields.title.trim() || fields.title.trim().length > 200) return "invalid";
  if (fields.body.length > 8000) return "invalid";
  if (fields.proposedScheduledAt && !validSchedule(fields.proposedScheduledAt)) return "invalid";
  return null;
}

function auditRow(
  actor: SocialActor,
  ctx: SocialContext,
  input: { postId: string | null; action: string; fromStatus: string; toStatus: string; contentHash: string; detail: string },
): SocialAudit {
  const who = actorOf(actor);
  return {
    id: randomUUID(),
    postId: input.postId,
    actorKind: who.actorKind,
    actorId: who.actorId,
    action: input.action,
    fromStatus: input.fromStatus,
    toStatus: input.toStatus,
    contentHash: input.contentHash,
    ip: clip(ctx.ip, 80),
    userAgent: clip(ctx.userAgent, 240),
    detail: clip(input.detail, 500),
    createdAt: stamp(ctx.now),
  };
}

async function write(store: SocialStore, change: SocialCommit) {
  await store.commit(change);
}

export async function applySocialAction(
  store: SocialStore,
  actor: SocialActor,
  action: SocialAction,
  ctx: SocialContext,
): Promise<ApplyResult> {
  switch (action.type) {
    case "create":
      return createDraft(store, actor, action, ctx);
    case "edit":
      return editDraft(store, actor, action, ctx);
    case "request_approval":
      return requestApproval(store, actor, action.postId, ctx);
    case "approve":
      return approvePost(store, actor, action.postId, action.proof, ctx);
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

async function createDraft(store: SocialStore, actor: SocialActor, action: Extract<SocialAction, { type: "create" }>, ctx: SocialContext): Promise<ApplyResult> {
  if (!canWriteDraft(actor, "create")) return { ok: false, error: "forbidden" };
  const invalid = fieldsLookValid(action);
  if (invalid) return { ok: false, error: invalid };
  const id = action.id ?? randomUUID();
  if (await store.findPost(id)) return { ok: false, error: "invalid", postId: id };
  const who = actorOf(actor);
  const post: SocialPost = {
    id,
    brandId: action.brandId,
    status: "draft",
    title: action.title.trim(),
    body: action.body,
    proposedScheduledAt: action.proposedScheduledAt,
    scheduledAt: null,
    contentHash: null,
    jobId: action.jobId ?? null,
    createdByKind: who.actorKind,
    createdById: who.actorId,
    error: null,
    media: action.media,
    targets: action.targets,
    createdAt: stamp(ctx.now),
    updatedAt: stamp(ctx.now),
  };
  await write(store, {
    post: { op: "insert", value: post },
    audit: auditRow(actor, ctx, {
      postId: post.id,
      action: "draft_created",
      fromStatus: "",
      toStatus: "draft",
      contentHash: "",
      detail: post.jobId ? `Draft from finished video ${post.jobId}` : "Draft created",
    }),
  });
  return { ok: true, postId: post.id, status: "draft" };
}

async function editDraft(store: SocialStore, actor: SocialActor, action: Extract<SocialAction, { type: "edit" }>, ctx: SocialContext): Promise<ApplyResult> {
  const post = await store.findPost(action.postId);
  if (!post) return { ok: false, error: "not_found", postId: action.postId };
  if (!canWriteDraft(actor, "edit")) {
    await write(store, {
      audit: auditRow(actor, ctx, {
        postId: post.id,
        action: "edit_refused",
        fromStatus: post.status,
        toStatus: post.status,
        contentHash: post.contentHash ?? "",
        detail: "Edit refused",
      }),
    });
    return { ok: false, error: "forbidden", postId: post.id };
  }
  const invalid = fieldsLookValid(action);
  if (invalid) return { ok: false, error: invalid, postId: post.id };
  const nextFields = {
    title: action.title.trim(),
    body: action.body,
    proposedScheduledAt: action.proposedScheduledAt,
    media: action.media,
    targets: action.targets,
  };
  if (sameDraftContent(post, nextFields)) return { ok: true, postId: post.id, status: post.status };
  if (post.status === "publishing" || post.status === "published") {
    await write(store, {
      audit: auditRow(actor, ctx, {
        postId: post.id,
        action: "edit_blocked",
        fromStatus: post.status,
        toStatus: post.status,
        contentHash: post.contentHash ?? "",
        detail: "Published posts stay locked",
      }),
    });
    return { ok: false, error: "locked", postId: post.id };
  }
  const revert = REVERTIBLE.includes(post.status);
  const next: SocialPost = {
    ...post,
    ...nextFields,
    status: revert ? "draft" : post.status,
    scheduledAt: revert ? null : post.scheduledAt,
    contentHash: revert ? null : post.contentHash,
    error: revert ? null : post.error,
    updatedAt: stamp(ctx.now),
  };
  await write(store, {
    post: { op: "update", value: next },
    audit: auditRow(actor, ctx, {
      postId: post.id,
      action: revert ? "edit_reverted_to_draft" : "draft_saved",
      fromStatus: post.status,
      toStatus: next.status,
      contentHash: "",
      detail: revert ? "Edit cleared the locked hash and approval no longer applies" : "Draft saved",
    }),
  });
  return { ok: true, postId: next.id, status: next.status };
}

async function requestApproval(store: SocialStore, actor: SocialActor, postId: string, ctx: SocialContext): Promise<ApplyResult> {
  const post = await store.findPost(postId);
  if (!post) return { ok: false, error: "not_found", postId };
  if (!isApprover(actor, ctx.allowlist)) {
    await write(store, {
      audit: auditRow(actor, ctx, {
        postId,
        action: "approval_request_refused",
        fromStatus: post.status,
        toStatus: post.status,
        contentHash: "",
        detail: "Only a superadmin session can request approval",
      }),
    });
    return { ok: false, error: "forbidden", postId };
  }
  if (post.status !== "draft") return { ok: false, error: "wrong_state", postId };
  if (!validSchedule(post.proposedScheduledAt)) return { ok: false, error: "invalid", postId };
  const next: SocialPost = { ...post, status: "pending_approval", updatedAt: stamp(ctx.now) };
  await write(store, {
    post: { op: "update", value: next },
    audit: auditRow(actor, ctx, {
      postId,
      action: "approval_requested",
      fromStatus: "draft",
      toStatus: "pending_approval",
      contentHash: "",
      detail: "Waiting for superadmin approval and a fresh two-factor check",
    }),
  });
  return { ok: true, postId, status: "pending_approval" };
}

async function approvePost(
  store: SocialStore,
  actor: SocialActor,
  postId: string,
  proof: TwoFactorProof | null,
  ctx: SocialContext,
): Promise<ApplyResult> {
  const post = await store.findPost(postId);
  if (!post) return { ok: false, error: "not_found", postId };
  if (!isApprover(actor, ctx.allowlist) || actor.kind !== "human") {
    await write(store, {
      audit: auditRow(actor, ctx, {
        postId,
        action: "approve_refused",
        fromStatus: post.status,
        toStatus: post.status,
        contentHash: "",
        detail: actor.kind === "bot" ? "Bot tokens cannot approve or schedule" : "Schedule refused",
      }),
    });
    return { ok: false, error: "forbidden", postId };
  }
  if (!proof || !proofIsFresh(proof, actor.id, ctx.now)) {
    const stale = proof !== null && proof.userId === actor.id;
    await write(store, {
      audit: auditRow(actor, ctx, {
        postId,
        action: "approve_refused",
        fromStatus: post.status,
        toStatus: post.status,
        contentHash: "",
        detail: stale ? "Two-factor check is older than 5 minutes" : "Two-factor is not registered",
      }),
    });
    return { ok: false, error: stale ? "stale_two_factor" : "missing_two_factor", postId };
  }
  if (post.status !== "pending_approval") return { ok: false, error: "wrong_state", postId };
  if (!post.proposedScheduledAt) return { ok: false, error: "invalid", postId };
  const scheduledAt = post.proposedScheduledAt;
  const hash = contentHash({
    title: post.title,
    body: post.body,
    scheduledAt,
    media: post.media,
    targets: post.targets,
  });
  const approval: SocialApproval = {
    id: randomUUID(),
    postId,
    approverUserId: actor.id,
    contentHash: hash,
    scheduledAt,
    twoFactorAt: proof.verifiedAt.toISOString(),
    createdAt: stamp(ctx.now),
  };
  const next: SocialPost = {
    ...post,
    status: "scheduled",
    scheduledAt,
    contentHash: hash,
    error: null,
    updatedAt: stamp(ctx.now),
  };
  await write(store, {
    post: { op: "update", value: next },
    approval,
    audit: auditRow(actor, ctx, {
      postId,
      action: "approved_scheduled",
      fromStatus: "pending_approval",
      toStatus: "scheduled",
      contentHash: hash,
      detail: "Content hash locked",
    }),
  });
  return { ok: true, postId, status: "scheduled" };
}

function channelsFor(post: SocialPost, channels: SocialChannel[]) {
  return post.targets.map((target) => channels.find((channel) => channel.id === target.channelId) ?? null);
}

export async function publishDue(
  store: SocialStore,
  ctx: SocialContext,
  transport: SocialTransport = createSandboxTransport(),
): Promise<PublishTickResult> {
  const gate = publishGate(ctx.runtime);
  if (!gate.ok) return { outcome: "skipped", reason: gate.reason };
  const [postId] = await store.dueScheduledIds(ctx.now);
  if (!postId) return { outcome: "idle" };
  const post = await store.findPost(postId);
  if (!post || post.status !== "scheduled" || !post.contentHash || !post.scheduledAt) return { outcome: "idle" };
  const approvals = await store.listApprovals(post.id);
  const channels = await store.listChannels(post.brandId);
  const matched = approvals.some((row) => row.contentHash === post.contentHash);
  const recomputed = contentHash({
    title: post.title,
    body: post.body,
    scheduledAt: post.scheduledAt,
    media: post.media,
    targets: post.targets,
  });
  const actor: SocialActor = { kind: "publisher", id: "social-publisher" };
  if (!matched || recomputed !== post.contentHash) {
    const reason: SocialError = matched ? "hash_mismatch" : "approval_required";
    await failPost(store, actor, ctx, post, reason);
    return { outcome: "failed", postId: post.id, reason };
  }
  const selected = channelsFor(post, channels);
  if (post.targets.length === 0 || selected.some((channel) => !channel)) {
    await failPost(store, actor, ctx, post, "no_channel");
    return { outcome: "failed", postId: post.id, reason: "no_channel" };
  }
  const ready = selected.filter((channel): channel is SocialChannel => channel !== null);
  if (ready.some((channel) => channel.accountStatus === "needs_fb_page")) {
    await failPost(store, actor, ctx, post, "needs_fb_page");
    return { outcome: "failed", postId: post.id, reason: "needs_fb_page" };
  }
  if (ready.some((channel) => channel.paused)) {
    await failPost(store, actor, ctx, post, "channel_paused");
    return { outcome: "failed", postId: post.id, reason: "channel_paused" };
  }
  const commands = [];
  for (const channel of ready) {
    const built = buildCommand(post, channel);
    if (!built.ok) {
      await failPost(store, actor, ctx, post, built.error);
      return { outcome: "failed", postId: post.id, reason: built.error };
    }
    commands.push(built.command);
  }
  const claimed = await store.claimScheduled(post.id, post.contentHash);
  if (!claimed) return { outcome: "blocked", postId: post.id, reason: "approval_required" };
  try {
    const receipts: SandboxReceipt[] = [];
    for (const command of commands) receipts.push(await transport.deliver(command));
    const published: SocialPost = { ...post, status: "published", error: null, updatedAt: stamp(ctx.now) };
    await write(store, {
      post: { op: "update", value: published },
      audit: auditRow(actor, ctx, {
        postId: post.id,
        action: "sandbox_published",
        fromStatus: "publishing",
        toStatus: "published",
        contentHash: post.contentHash,
        detail: receipts.map((receipt) => receipt.externalId).join(", "),
      }),
    });
    return { outcome: "published", postId: post.id, receipts };
  } catch {
    await failPost(store, actor, ctx, { ...post, status: "publishing" }, "invalid");
    return { outcome: "failed", postId: post.id, reason: "invalid" };
  }
}

async function failPost(store: SocialStore, actor: SocialActor, ctx: SocialContext, post: SocialPost, reason: SocialError) {
  const next: SocialPost = { ...post, status: "failed", error: reason, updatedAt: stamp(ctx.now) };
  await write(store, {
    post: { op: "update", value: next },
    audit: auditRow(actor, ctx, {
      postId: post.id,
      action: "publish_refused",
      fromStatus: post.status,
      toStatus: "failed",
      contentHash: post.contentHash ?? "",
      detail: reason,
    }),
  });
}
