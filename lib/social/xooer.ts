import { PLATFORM_LABELS } from "@/lib/social/labels";
import type { SocialActor, SocialBrand, SocialChannel, SocialPlatform } from "@/lib/social/types";

export const XOOER_BRAND: SocialBrand = {
  id: "brand_xooer",
  slug: "xooer",
  name: "XOOER",
  pilot: true,
};

/** Handles and public page ids only. Every row stays not authorized. No tokens. */
export const XOOER_CHANNELS: SocialChannel[] = [
  {
    id: "channel_xooer_youtube",
    brandId: XOOER_BRAND.id,
    kind: "api",
    platform: "youtube",
    handle: "@XOOER_GEO",
    label: "YouTube",
    externalUrl: "https://www.youtube.com/@XOOER_GEO",
    externalId: "",
    authState: "not_authorized",
    accountStatus: "not_authorized",
    publishMode: "standard",
    paused: true,
  },
  {
    id: "channel_xooer_tiktok",
    brandId: XOOER_BRAND.id,
    kind: "api",
    platform: "tiktok",
    handle: "@xooer_geo",
    label: "TikTok",
    externalUrl: "https://www.tiktok.com/@xooer_geo",
    externalId: "",
    authState: "not_authorized",
    accountStatus: "not_authorized",
    publishMode: "inbox",
    paused: true,
  },
  {
    id: "channel_xooer_instagram",
    brandId: XOOER_BRAND.id,
    kind: "api",
    platform: "instagram",
    handle: "xooergeo",
    label: "Instagram",
    externalUrl: "https://www.instagram.com/xooergeo",
    externalId: "",
    authState: "not_authorized",
    accountStatus: "needs_fb_page",
    publishMode: "standard",
    paused: true,
  },
  {
    id: "channel_xooer_x",
    brandId: XOOER_BRAND.id,
    kind: "api",
    platform: "x",
    handle: "@xooergeo",
    label: "X",
    externalUrl: "https://x.com/xooergeo",
    externalId: "",
    authState: "not_authorized",
    accountStatus: "not_authorized",
    publishMode: "standard",
    paused: true,
  },
  {
    id: "channel_xooer_linkedin",
    brandId: XOOER_BRAND.id,
    kind: "api",
    platform: "linkedin",
    handle: "xooer",
    label: "XOOER GEO LAB",
    externalUrl: "https://www.linkedin.com/company/xooer",
    externalId: "113793961",
    authState: "not_authorized",
    accountStatus: "not_authorized",
    publishMode: "standard",
    paused: true,
  },
];

const MANUAL_PLATFORMS = [
  "xiaohongshu",
  "douyin",
  "wechat_channels",
  "bilibili",
  "weibo",
  "zhihu",
  "toutiao",
  "kuaishou",
  "wechat_oa",
] as const satisfies readonly SocialPlatform[];

/** China channels a person publishes. No tokens and no API calls. */
export const XOOER_MANUAL_CHANNELS: SocialChannel[] = MANUAL_PLATFORMS.map((platform) => ({
  id: `channel_xooer_${platform}`,
  brandId: XOOER_BRAND.id,
  kind: "manual",
  platform,
  handle: "",
  label: PLATFORM_LABELS[platform].zh,
  externalUrl: "",
  externalId: "",
  authState: "not_authorized",
  accountStatus: "not_authorized",
  publishMode: "standard",
  paused: false,
}));

export const XOOER_NOT_ATTACHED = [
  {
    platform: "facebook" as const,
    label: "Facebook",
    reason: "XOOER has no Facebook Page. Instagram publishing through the Graph API needs a Page linked later.",
  },
  {
    platform: "wordpress" as const,
    label: "WordPress",
    reason: "Not attached. xooer.com is a Next.js site. Articles live at /news. The WordPress adapter stays generic.",
  },
  {
    platform: "xooer_news" as const,
    label: "XOOER site /news",
    reason: "Reserved for a later site adapter. This phase does not publish to xooer.com.",
  },
];

export const XOOER_FIXTURE_ACTOR: SocialActor = {
  kind: "human",
  id: "xooer-pilot-fixture",
  role: "superadmin",
};

export const XOOER_SAMPLE_POSTS = [
  {
    id: "post_xooer_calendar_draft",
    title: "XOOER pilot draft",
    body: "Sandbox draft for the XOOER calendar. This text is not approved and will not be sent.",
    proposedScheduledAt: "2026-11-28T15:00:00.000Z",
    targets: [{ channelId: "channel_xooer_youtube", options: {} }],
    requestApproval: false,
  },
  {
    id: "post_xooer_review",
    title: "XOOER waiting for approval",
    body: "Waiting for a superadmin and a fresh two-factor check. Nothing here is scheduled.",
    proposedScheduledAt: "2026-11-30T15:00:00.000Z",
    targets: [
      { channelId: "channel_xooer_tiktok", options: {} },
      { channelId: "channel_xooer_x", options: {} },
    ],
    requestApproval: true,
  },
] as const;
