import { randomUUID } from "node:crypto";
import { buildCommand, createSandboxTransport, type PublishCommand, type SandboxReceipt, type SocialTransport } from "@/lib/social/adapters";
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
import { createSandboxWechatDraftClient, pushWechatDraft, type WechatDraftClient } from "@/lib/social/wechat-oa";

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
  | { type: "approve"; postId: string; proof: TwoFactorProof | null }
  | { type: "record_published_url"; postId: string; channelId: string; publishedUrl: string; proof: TwoFactorProof | null };

export type SocialContext = {
  now: Date;
  runtime: SocialRuntime;
  allowlist: readonly string[] | null;
  ip: string;
  userAgent: string;
  wechatDrafts?: boolean;
};

export type ApplyResult = { ok: true; postId: string; status: SocialStatus } | { ok: false; error: SocialError; postId?: string };

export type PublishTickResult =
  | { outcome: "idle" }
  | { outcome: "skipped"; reason: "kill_switch" | "live_disabled" }
  | { outcome: "blocked"; postId: string; reason: SocialError }
  | { outcome: "failed"; postId: string; reason: SocialError }
  | { outcome: "published"; postId: string; receipts: SandboxReceipt[] }
  | { outcome: "queued_manual"; postId: string }
  | { outcome: "draft_box"; postId: string };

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
    case "record_published_url":
      return recordPublishedUrl(store, actor, action, ctx);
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
    targets: freshTargets(action.targets),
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
    targets: freshTargets(action.targets),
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

function freshTargets(targets: SocialTarget[]): SocialTarget[] {
  return targets.map((target) => ({
    channelId: target.channelId,
    options: target.options,
    status: "pending",
    publishedUrl: "",
  }));
}

function publicUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

type PublishStep =
  | { kind: "manual"; target: SocialTarget }
  | { kind: "wechat"; target: SocialTarget; r2Key: string }
  | { kind: "skip"; target: SocialTarget }
  | { kind: "sandbox"; target: SocialTarget; command: PublishCommand };

function planTargets(post: SocialPost, channels: SocialChannel[], draftsOn: boolean): { ok: true; steps: PublishStep[] } | { ok: false; error: SocialError } {
  if (post.targets.length === 0) return { ok: false, error: "no_channel" };
  const steps: PublishStep[] = [];
  for (const target of post.targets) {
    const channel = channels.find((item) => item.id === target.channelId);
    if (!channel) return { ok: false, error: "no_channel" };
    if (channel.platform === "x") {
      steps.push({ kind: "skip", target });
      continue;
    }
    if (channel.platform === "wechat_oa" && draftsOn) {
      const r2Key = post.media[0]?.r2Key;
      if (!r2Key) return { ok: false, error: "missing_media" };
      steps.push({ kind: "wechat", target, r2Key });
      continue;
    }
    if (channel.kind === "manual") {
      steps.push({ kind: "manual", target });
      continue;
    }
    if (channel.paused) return { ok: false, error: "channel_paused" };
    if (channel.accountStatus === "needs_fb_page") return { ok: false, error: "needs_fb_page" };
    const built = buildCommand(post, channel);
    if (!built.ok) return { ok: false, error: built.error };
    steps.push({ kind: "sandbox", target, command: built.command });
  }
  return { ok: true, steps };
}

export async function publishDue(
  store: SocialStore,
  ctx: SocialContext,
  transport: SocialTransport = createSandboxTransport(),
  wechat?: WechatDraftClient,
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
  const plan = planTargets(post, channels, ctx.wechatDrafts === true);
  if (!plan.ok) {
    await failPost(store, actor, ctx, post, plan.error);
    return { outcome: "failed", postId: post.id, reason: plan.error };
  }
  const client = ctx.wechatDrafts === true ? (wechat ?? createSandboxWechatDraftClient()) : null;
  const nextTargets: SocialTarget[] = [];
  const receipts: SandboxReceipt[] = [];
  try {
    for (const step of plan.steps) {
      switch (step.kind) {
        case "manual":
          nextTargets.push({ ...step.target, status: "awaiting_manual_publish", publishedUrl: step.target.publishedUrl ?? "" });
          break;
        case "skip":
          nextTargets.push({ ...step.target, status: "skipped", publishedUrl: "" });
          break;
        case "wechat": {
          if (!client) {
            await failPost(store, actor, ctx, post, "manual_channel");
            return { outcome: "failed", postId: post.id, reason: "manual_channel" };
          }
          await pushWechatDraft(client, { title: post.title, body: post.body, r2Key: step.r2Key });
          nextTargets.push({ ...step.target, status: "platform_draft_created", publishedUrl: "" });
          break;
        }
        case "sandbox":
          receipts.push(await transport.deliver(step.command));
          nextTargets.push({ ...step.target, status: "sandbox_delivered", publishedUrl: "" });
          break;
        default: {
          const exhaustive: never = step;
          return exhaustive;
        }
      }
    }
  } catch {
    await failPost(store, actor, ctx, post, "invalid");
    return { outcome: "failed", postId: post.id, reason: "invalid" };
  }
  const delivered = nextTargets.some((target) => target.status === "sandbox_delivered");
  const waiting = nextTargets.some((target) => target.status === "awaiting_manual_publish" || target.status === "platform_draft_created");
  const onlySkipped = nextTargets.every((target) => target.status === "skipped");
  const status: SocialStatus = delivered && !waiting ? "published" : post.status;
  const saved: SocialPost = { ...post, status, targets: nextTargets, error: null, updatedAt: stamp(ctx.now) };
  await write(store, {
    post: { op: "update", value: saved },
    audit: auditRow(actor, ctx, {
      postId: post.id,
      action: delivered ? "sandbox_published" : waiting ? "manual_queued" : "publish_skipped",
      fromStatus: "scheduled",
      toStatus: status,
      contentHash: post.contentHash,
      detail: receipts.map((receipt) => receipt.externalId).join(", ") || (waiting ? "Waiting for a person to publish" : "X is disabled"),
    }),
  });
  if (onlySkipped) return { outcome: "blocked", postId: post.id, reason: "x_disabled" };
  if (delivered && !waiting) return { outcome: "published", postId: post.id, receipts };
  if (nextTargets.some((target) => target.status === "platform_draft_created")) return { outcome: "draft_box", postId: post.id };
  return { outcome: "queued_manual", postId: post.id };
}

async function recordPublishedUrl(
  store: SocialStore,
  actor: SocialActor,
  action: Extract<SocialAction, { type: "record_published_url" }>,
  ctx: SocialContext,
): Promise<ApplyResult> {
  const post = await store.findPost(action.postId);
  if (!post) return { ok: false, error: "not_found", postId: action.postId };
  if (!isApprover(actor, ctx.allowlist) || actor.kind !== "human") {
    await write(store, {
      audit: auditRow(actor, ctx, {
        postId: post.id,
        action: "manual_publish_refused",
        fromStatus: post.status,
        toStatus: post.status,
        contentHash: post.contentHash ?? "",
        detail: actor.kind === "bot" ? "Bot tokens cannot mark a target published" : "Schedule refused",
      }),
    });
    return { ok: false, error: "forbidden", postId: post.id };
  }
  if (!action.proof || !proofIsFresh(action.proof, actor.id, ctx.now)) {
    const stale = action.proof !== null && action.proof.userId === actor.id;
    return { ok: false, error: stale ? "stale_two_factor" : "missing_two_factor", postId: post.id };
  }
  const approvals = await store.listApprovals(post.id);
  if (!post.contentHash || !approvals.some((row) => row.contentHash === post.contentHash)) {
    return { ok: false, error: "approval_required", postId: post.id };
  }
  const url = publicUrl(action.publishedUrl);
  if (!url) return { ok: false, error: "missing_published_url", postId: post.id };
  const current = post.targets.find((target) => target.channelId === action.channelId);
  if (!current) return { ok: false, error: "not_found", postId: post.id };
  const currentStatus = current.status ?? "pending";
  if (currentStatus !== "awaiting_manual_publish" && currentStatus !== "platform_draft_created") {
    return { ok: false, error: "wrong_state", postId: post.id };
  }
  const targets = post.targets.map((target) =>
    target.channelId === action.channelId ? { ...target, status: "published" as const, publishedUrl: url } : target,
  );
  const done = targets.every((target) => {
    const status = target.status ?? "pending";
    return status === "published" || status === "sandbox_delivered" || status === "skipped";
  });
  const next: SocialPost = { ...post, targets, status: done ? "published" : post.status, updatedAt: stamp(ctx.now) };
  await write(store, {
    post: { op: "update", value: next },
    audit: auditRow(actor, ctx, {
      postId: post.id,
      action: "manual_published",
      fromStatus: currentStatus,
      toStatus: "published",
      contentHash: post.contentHash,
      detail: url,
    }),
  });
  return { ok: true, postId: post.id, status: next.status };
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
