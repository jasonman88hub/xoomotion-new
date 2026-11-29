import type { SocialPlatform } from "@/lib/social/types";

export const PLATFORM_LABELS: Record<SocialPlatform, { en: string; zh: string }> = {
  youtube: { en: "YouTube", zh: "YouTube" },
  tiktok: { en: "TikTok", zh: "TikTok" },
  instagram: { en: "Instagram", zh: "Instagram" },
  x: { en: "X", zh: "X" },
  linkedin: { en: "LinkedIn", zh: "LinkedIn" },
  facebook: { en: "Facebook Page", zh: "Facebook 主页" },
  wordpress: { en: "WordPress", zh: "WordPress" },
  xooer_news: { en: "XOOER site /news", zh: "XOOER 站点 /news" },
  xiaohongshu: { en: "Xiaohongshu", zh: "小红书" },
  douyin: { en: "Douyin", zh: "抖音" },
  wechat_channels: { en: "WeChat Channels", zh: "视频号" },
  bilibili: { en: "Bilibili", zh: "哔哩哔哩" },
  weibo: { en: "Weibo", zh: "微博" },
  zhihu: { en: "Zhihu", zh: "知乎" },
  toutiao: { en: "Toutiao", zh: "头条" },
  kuaishou: { en: "Kuaishou", zh: "快手" },
  wechat_oa: { en: "WeChat Official Account", zh: "微信公众号" },
};

export function platformLabel(platform: SocialPlatform) {
  const label = PLATFORM_LABELS[platform];
  return `${label.en} · ${label.zh}`;
}
