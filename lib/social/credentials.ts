import { readEnv } from "@/lib/env";
import type { SocialPlatform } from "@/lib/social/types";

/** Names only. This module never returns or logs a credential value. */
export const SOCIAL_RUNTIME_ENV = [
  "SOCIAL_PUBLISH_ENABLED",
  "SOCIAL_SANDBOX",
  "SOCIAL_TOKEN_KEY",
  "SOCIAL_APPROVER_USER_IDS",
] as const;

export const PLATFORM_CREDENTIAL_ENV = {
  youtube: ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REDIRECT_URI"],
  tiktok: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET", "TIKTOK_REDIRECT_URI"],
  instagram: ["META_APP_ID", "META_APP_SECRET", "META_REDIRECT_URI"],
  facebook: ["META_APP_ID", "META_APP_SECRET", "META_REDIRECT_URI"],
  x: ["X_CLIENT_ID", "X_CLIENT_SECRET", "X_REDIRECT_URI"],
  linkedin: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET", "LINKEDIN_REDIRECT_URI"],
  wordpress: ["WORDPRESS_BASE_URL", "WORDPRESS_USERNAME", "WORDPRESS_APP_PASSWORD"],
  xooer_news: [],
  xiaohongshu: [],
  douyin: [],
  wechat_channels: [],
  bilibili: [],
  weibo: [],
  zhihu: [],
  toutiao: [],
  kuaishou: [],
  wechat_oa: ["WECHAT_OA_APPID", "WECHAT_OA_SECRET"],
} as const satisfies Record<SocialPlatform, readonly string[]>;

/**
 * Developer apps a later phase will need. Names only.
 * XOOER does not get a WordPress app: xooer.com is Next.js, with articles at /news.
 * Instagram stays blocked until XOOER has a Facebook Page to link.
 */
export const LATER_DEVELOPER_APPS = [
  "Google Cloud project with YouTube Data API v3",
  "TikTok for Developers app (Content Posting API, inbox upload)",
  "Meta app (Instagram API; needs a Facebook Page before XOOER can publish)",
  "X developer app",
  "LinkedIn developer app (Community Management for the XOOER GEO LAB company page)",
  "WordPress application password (generic adapter, not attached to XOOER)",
  "WeChat Official Account (draft box only)",
] as const;

export function credentialConfigured(name: string) {
  return Boolean(readEnv(name));
}

export function credentialChecklist() {
  const names = [...SOCIAL_RUNTIME_ENV, ...new Set(Object.values(PLATFORM_CREDENTIAL_ENV).flat())];
  return names.map((name) => ({ name, configured: credentialConfigured(name) }));
}
