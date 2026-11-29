import { Prisma, type PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import type { SocialCommit, SocialStore } from "@/lib/social/store";
import {
  isSocialPlatform,
  isSocialStatus,
  type SocialApproval,
  type SocialAudit,
  type SocialBotToken,
  type SocialBrand,
  type SocialChannel,
  type SocialMedia,
  type SocialPost,
  type SocialTarget,
} from "@/lib/social/types";

type SocialDb = PrismaClient | Prisma.TransactionClient;

function optionsFrom(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const options: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") options[key] = value;
    }
    return options;
  } catch {
    return {};
  }
}

function asAspect(value: string): SocialMedia["aspect"] {
  if (value === "landscape" || value === "portrait" || value === "unknown") return value;
  return "unknown";
}

function asChannel(row: {
  id: string;
  brandId: string;
  platform: string;
  handle: string;
  label: string;
  externalUrl: string;
  externalId: string;
  accountStatus: string;
  publishMode: string;
  paused: boolean;
  kind?: string;
}): SocialChannel {
  return {
    id: row.id,
    brandId: row.brandId,
    platform: isSocialPlatform(row.platform) ? row.platform : "xooer_news",
    handle: row.handle,
    label: row.label,
    externalUrl: row.externalUrl,
    externalId: row.externalId,
    authState: "not_authorized",
    accountStatus: row.accountStatus === "needs_fb_page" ? "needs_fb_page" : "not_authorized",
    publishMode: row.publishMode === "inbox" ? "inbox" : "standard",
    paused: row.paused,
    kind: row.kind === "manual" ? "manual" : "api",
  };
}

function asPost(row: {
  id: string;
  brandId: string;
  status: string;
  title: string;
  body: string;
  proposedScheduledAt: Date | null;
  scheduledAt: Date | null;
  contentHash: string | null;
  jobId: string | null;
  createdByKind: string;
  createdById: string;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
  media: { r2Key: string; checksum: string; aspect: string }[];
  targets: { channelId: string; optionsJson: string; status?: string; publishedUrl?: string }[];
}): SocialPost {
  if (!isSocialStatus(row.status)) throw new Error("Unknown social post status");
  const createdByKind = row.createdByKind;
  if (createdByKind !== "human" && createdByKind !== "bot" && createdByKind !== "publisher" && createdByKind !== "video") {
    throw new Error("Unknown social actor");
  }
  return {
    id: row.id,
    brandId: row.brandId,
    status: row.status,
    title: row.title,
    body: row.body,
    proposedScheduledAt: row.proposedScheduledAt?.toISOString() ?? null,
    scheduledAt: row.scheduledAt?.toISOString() ?? null,
    contentHash: row.contentHash,
    jobId: row.jobId,
    createdByKind,
    createdById: row.createdById,
    error: row.error,
    media: row.media.map((item) => ({ r2Key: item.r2Key, checksum: item.checksum, aspect: asAspect(item.aspect) })),
    targets: row.targets.map((item) => ({
      channelId: item.channelId,
      options: optionsFrom(item.optionsJson),
      status: item.status === "awaiting_manual_publish" || item.status === "platform_draft_created" || item.status === "sandbox_delivered" || item.status === "published" || item.status === "skipped" ? item.status : "pending",
      publishedUrl: item.publishedUrl ?? "",
    })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const postInclude = { media: true, targets: true } as const;

async function replaceChildren(db: SocialDb, post: SocialPost) {
  await db.socialMedia.deleteMany({ where: { postId: post.id } });
  await db.socialPostTarget.deleteMany({ where: { postId: post.id } });
  if (post.media.length > 0) {
    await db.socialMedia.createMany({
      data: post.media.map((item) => ({
        id: randomUUID(),
        postId: post.id,
        r2Key: item.r2Key,
        checksum: item.checksum,
        aspect: item.aspect,
      })),
    });
  }
  if (post.targets.length > 0) {
    await db.socialPostTarget.createMany({
      data: post.targets.map((target: SocialTarget) => ({
        id: randomUUID(),
        postId: post.id,
        channelId: target.channelId,
        optionsJson: JSON.stringify(target.options),
        status: target.status ?? "pending",
        publishedUrl: target.publishedUrl ?? "",
      })),
    });
  }
}

function postData(post: SocialPost) {
  return {
    brandId: post.brandId,
    status: post.status,
    title: post.title,
    body: post.body,
    proposedScheduledAt: post.proposedScheduledAt ? new Date(post.proposedScheduledAt) : null,
    scheduledAt: post.scheduledAt ? new Date(post.scheduledAt) : null,
    contentHash: post.contentHash,
    jobId: post.jobId,
    createdByKind: post.createdByKind,
    createdById: post.createdById,
    error: post.error,
    updatedAt: new Date(post.updatedAt),
  };
}

export function createPrismaSocialStore(prisma: PrismaClient): SocialStore {
  return {
    async findBrand(slug) {
      const row = await prisma.socialBrand.findUnique({ where: { slug } });
      return row ? { id: row.id, slug: row.slug, name: row.name, pilot: row.pilot } : null;
    },
    async listChannels(brandId) {
      const rows = await prisma.socialChannel.findMany({ where: { brandId }, orderBy: { platform: "asc" } });
      return rows.map(asChannel);
    },
    async listPosts(brandId) {
      const rows = await prisma.socialPost.findMany({
        where: { brandId },
        include: postInclude,
        orderBy: { createdAt: "desc" },
      });
      return rows.map(asPost);
    },
    async findPost(id) {
      const row = await prisma.socialPost.findUnique({ where: { id }, include: postInclude });
      return row ? asPost(row) : null;
    },
    async findPostByJob(jobId) {
      const row = await prisma.socialPost.findFirst({ where: { jobId }, include: postInclude });
      return row ? asPost(row) : null;
    },
    async listApprovals(postId) {
      const rows = await prisma.socialApproval.findMany({ where: { postId }, orderBy: { createdAt: "asc" } });
      return rows.map(
        (row): SocialApproval => ({
          id: row.id,
          postId: row.postId,
          approverUserId: row.approverUserId,
          contentHash: row.contentHash,
          scheduledAt: row.scheduledAt.toISOString(),
          twoFactorAt: row.twoFactorAt.toISOString(),
          createdAt: row.createdAt.toISOString(),
        }),
      );
    },
    async listAudits(limit) {
      const rows = await prisma.socialAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: limit });
      return rows.map(
        (row): SocialAudit => ({
          id: row.id,
          postId: row.postId,
          actorKind:
            row.actorKind === "human" || row.actorKind === "bot" || row.actorKind === "publisher" || row.actorKind === "video"
              ? row.actorKind
              : "publisher",
          actorId: row.actorId,
          action: row.action,
          fromStatus: row.fromStatus,
          toStatus: row.toStatus,
          contentHash: row.contentHash,
          ip: row.ip,
          userAgent: row.userAgent,
          detail: row.detail,
          createdAt: row.createdAt.toISOString(),
        }),
      );
    },
    async findBotByHash(tokenHash) {
      const row = await prisma.socialBotToken.findUnique({ where: { tokenHash } });
      if (!row) return null;
      const token: SocialBotToken = { id: row.id, name: row.name, tokenHash: row.tokenHash, scope: row.scope, revoked: row.revokedAt !== null };
      return token;
    },
    async dueScheduledIds(now) {
      const rows = await prisma.socialPost.findMany({
        where: { status: "scheduled", scheduledAt: { lte: now }, targets: { some: { status: "pending" } } },
        orderBy: { scheduledAt: "asc" },
        take: 5,
        select: { id: true },
      });
      return rows.map((row) => row.id);
    },
    async saveBrand(brand: SocialBrand) {
      await prisma.socialBrand.upsert({
        where: { id: brand.id },
        update: { slug: brand.slug, name: brand.name, pilot: brand.pilot },
        create: brand,
      });
    },
    async saveChannel(channel: SocialChannel) {
      const data = { ...channel };
      await prisma.socialChannel.upsert({ where: { id: channel.id }, update: data, create: data });
    },
    async saveBot(token) {
      await prisma.socialBotToken.upsert({
        where: { tokenHash: token.tokenHash },
        update: { name: token.name, scope: token.scope, revokedAt: token.revoked ? new Date() : null },
        create: { id: token.id, name: token.name, tokenHash: token.tokenHash, scope: token.scope, revokedAt: token.revoked ? new Date() : null },
      });
    },
    async commit(change: SocialCommit) {
      await prisma.$transaction(async (tx) => {
        if (change.approval) {
          await tx.socialApproval.create({
            data: {
              id: change.approval.id,
              postId: change.approval.postId,
              approverUserId: change.approval.approverUserId,
              contentHash: change.approval.contentHash,
              scheduledAt: new Date(change.approval.scheduledAt),
              twoFactorAt: new Date(change.approval.twoFactorAt),
              createdAt: new Date(change.approval.createdAt),
            },
          });
        }
        if (change.post?.op === "insert") {
          await tx.socialPost.create({
            data: { id: change.post.value.id, ...postData(change.post.value), createdAt: new Date(change.post.value.createdAt) },
          });
          await replaceChildren(tx, change.post.value);
        }
        if (change.post?.op === "update") {
          await tx.socialPost.update({ where: { id: change.post.value.id }, data: postData(change.post.value) });
          await replaceChildren(tx, change.post.value);
        }
        if (change.audit) {
          await tx.socialAuditLog.create({
            data: {
              id: change.audit.id,
              postId: change.audit.postId,
              actorKind: change.audit.actorKind,
              actorId: change.audit.actorId,
              action: change.audit.action,
              fromStatus: change.audit.fromStatus,
              toStatus: change.audit.toStatus,
              contentHash: change.audit.contentHash,
              ip: change.audit.ip,
              userAgent: change.audit.userAgent,
              detail: change.audit.detail,
              createdAt: new Date(change.audit.createdAt),
            },
          });
        }
      });
    },
    async claimScheduled(id, contentHash) {
      const count = await prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "SocialPost"
          WHERE id = ${id} AND status = 'scheduled' AND "contentHash" = ${contentHash}
          FOR UPDATE SKIP LOCKED
        `;
        if (!locked[0]) return 0;
        const updated = await tx.socialPost.updateMany({
          where: { id, status: "scheduled", contentHash },
          data: { status: "publishing" },
        });
        return updated.count;
      });
      return count === 1;
    },
  };
}
