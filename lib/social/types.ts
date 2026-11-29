export const SOCIAL_STATUSES = [
  "draft",
  "pending_approval",
  "scheduled",
  "publishing",
  "published",
  "failed",
] as const;
export type SocialStatus = (typeof SOCIAL_STATUSES)[number];

export const SOCIAL_PLATFORMS = [
  "youtube",
  "tiktok",
  "instagram",
  "x",
  "linkedin",
  "facebook",
  "wordpress",
  "xooer_news",
  "xiaohongshu",
  "douyin",
  "wechat_channels",
  "bilibili",
  "weibo",
  "zhihu",
  "toutiao",
  "kuaishou",
  "wechat_oa",
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const TARGET_STATUSES = [
  "pending",
  "awaiting_manual_publish",
  "platform_draft_created",
  "sandbox_delivered",
  "published",
  "skipped",
] as const;
export type TargetStatus = (typeof TARGET_STATUSES)[number];

export const PILOT_BRAND_SLUG = "xooer";
export const DRAFT_SCOPE = "social:draft";
export const PUBLISH_ACTOR_ID = "social-publisher";
export const VIDEO_ACTOR_ID = "render-worker";

export type SocialActor =
  | { kind: "bot"; id: string; name: string; scope: typeof DRAFT_SCOPE }
  | { kind: "human"; id: string; role: "customer" | "admin" | "superadmin" }
  | { kind: "publisher"; id: typeof PUBLISH_ACTOR_ID }
  | { kind: "video"; id: typeof VIDEO_ACTOR_ID };

export type SocialBrand = {
  id: string;
  slug: string;
  name: string;
  pilot: boolean;
};

export type SocialChannel = {
  id: string;
  brandId: string;
  platform: SocialPlatform;
  handle: string;
  label: string;
  externalUrl: string;
  externalId: string;
  authState: "not_authorized";
  accountStatus: "not_authorized" | "needs_fb_page";
  publishMode: "standard" | "inbox";
  paused: boolean;
  kind: "api" | "manual";
};

export type SocialMedia = {
  r2Key: string;
  checksum: string;
  aspect: "landscape" | "portrait" | "unknown";
};

export type SocialTarget = {
  channelId: string;
  options: Record<string, string>;
  status?: TargetStatus;
  publishedUrl?: string;
};

export function targetStatus(target: SocialTarget): TargetStatus {
  return target.status ?? "pending";
}

export function targetNeedsTick(target: SocialTarget) {
  return targetStatus(target) === "pending";
}

export type SocialPost = {
  id: string;
  brandId: string;
  status: SocialStatus;
  title: string;
  body: string;
  proposedScheduledAt: string | null;
  scheduledAt: string | null;
  contentHash: string | null;
  jobId: string | null;
  createdByKind: SocialActor["kind"];
  createdById: string;
  error: string | null;
  media: SocialMedia[];
  targets: SocialTarget[];
  createdAt: string;
  updatedAt: string;
};

export type SocialApproval = {
  id: string;
  postId: string;
  approverUserId: string;
  contentHash: string;
  scheduledAt: string;
  twoFactorAt: string;
  createdAt: string;
};

export type SocialAudit = {
  id: string;
  postId: string | null;
  actorKind: SocialActor["kind"];
  actorId: string;
  action: string;
  fromStatus: string;
  toStatus: string;
  contentHash: string;
  ip: string;
  userAgent: string;
  detail: string;
  createdAt: string;
};

export type SocialBotToken = {
  id: string;
  name: string;
  tokenHash: string;
  scope: string;
  revoked: boolean;
};

export type SocialError =
  | "forbidden"
  | "invalid"
  | "not_found"
  | "missing_two_factor"
  | "stale_two_factor"
  | "wrong_state"
  | "locked"
  | "kill_switch"
  | "live_disabled"
  | "hash_mismatch"
  | "approval_required"
  | "needs_fb_page"
  | "channel_paused"
  | "no_channel"
  | "reserved"
  | "tiktok_inbox_only"
  | "missing_media"
  | "missing_body"
  | "missing_title"
  | "missing_published_url"
  | "x_disabled"
  | "manual_channel";

export function isSocialStatus(value: string): value is SocialStatus {
  return (SOCIAL_STATUSES as readonly string[]).includes(value);
}

export function isSocialPlatform(value: string): value is SocialPlatform {
  return (SOCIAL_PLATFORMS as readonly string[]).includes(value);
}
