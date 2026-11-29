import { renderTransactionalEmail } from "@/lib/email-layout";
import { readEnv } from "@/lib/env";
import { isLocale, type Locale } from "@/lib/locales";

export const PRODUCTION_ORIGIN = "https://xoomotion.com";

export type EmailEnv = {
  SITE_URL?: string;
  VERCEL_ENV?: string;
  VERCEL_URL?: string;
  FLY_APP_NAME?: string;
  NODE_ENV?: string;
};

/** Origin used inside transactional mail. Preview uses this deployment. Production and the worker use the public site. */
export function emailOriginFrom(env: EmailEnv) {
  if (env.VERCEL_ENV === "preview") {
    const preview = httpsHost(env.VERCEL_URL);
    if (preview) return preview;
  }
  if (env.VERCEL_ENV === "production") return publicHttps(env.SITE_URL) ?? PRODUCTION_ORIGIN;
  if (env.FLY_APP_NAME?.trim()) return PRODUCTION_ORIGIN;
  const explicit = publicHttps(env.SITE_URL);
  if (explicit) return explicit;
  if (env.NODE_ENV === "production") return PRODUCTION_ORIGIN;
  return "http://127.0.0.1:43123";
}

export function emailOrigin() {
  return emailOriginFrom({
    SITE_URL: readEnv("SITE_URL"),
    VERCEL_ENV: readEnv("VERCEL_ENV"),
    VERCEL_URL: readEnv("VERCEL_URL"),
    FLY_APP_NAME: readEnv("FLY_APP_NAME"),
    NODE_ENV: readEnv("NODE_ENV"),
  });
}

export function emailLocale(locale: string | null | undefined): Locale {
  return locale && isLocale(locale) ? locale : "en";
}

export function verifyLink(locale: string, token: string, origin = emailOrigin()) {
  const safe = emailLocale(locale);
  return `${origin}/api/auth/verify?token=${encodeURIComponent(token)}&locale=${safe}`;
}

export function resetLink(locale: string, token: string, origin = emailOrigin()) {
  return `${origin}/${emailLocale(locale)}/reset?token=${encodeURIComponent(token)}`;
}

export function magicLink(locale: string, token: string, nextPath: string, origin = emailOrigin()) {
  const safe = emailLocale(locale);
  const next = nextPath.startsWith(`/${safe}/`) ? nextPath : `/${safe}/dashboard`;
  return `${origin}/${safe}/magic?token=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`;
}

export function dashboardLink(locale: string, origin = emailOrigin()) {
  return `${origin}/${emailLocale(locale)}/dashboard`;
}

export function videoLink(locale: string, jobId: string, origin = emailOrigin()) {
  return `${origin}/${emailLocale(locale)}/dashboard/jobs/${encodeURIComponent(jobId)}`;
}

export type ReadyFile = { name: string; format: string };

export type RenderedEmail = {
  kind: string;
  locale: Locale;
  subject: string;
  text: string;
  html: string;
  links: string[];
  creditRefunded?: boolean;
};

const subjects = {
  verify: { en: "Confirm your XOOMOTION email", zh: "请确认你的 XOOMOTION 邮箱" },
  magic: { en: "Your XOOMOTION sign-in link", zh: "你的 XOOMOTION 登录链接" },
  reset: { en: "Reset your XOOMOTION password", zh: "重置 XOOMOTION 密码" },
  purchase: { en: "Your XOOMOTION credits are ready", zh: "你的 XOOMOTION 额度已到账" },
  ready: { en: "Your XOOMOTION video is ready", zh: "你的 XOOMOTION 视频做好了" },
  failed: { en: "Your XOOMOTION video did not finish", zh: "你的 XOOMOTION 视频没有做完" },
  alert: { en: "A XOOMOTION video was not delivered", zh: "一条 XOOMOTION 视频没有交付" },
} as const;

const why = {
  en: "You received this email because of an action on your XOOMOTION account.",
  zh: "你收到这封邮件，是因为你的 XOOMOTION 账户有一项操作。",
};

export function renderVerifyEmail(locale: string, token: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const link = verifyLink(safe, token, origin);
  return message("verify", safe, link, {
    en: {
      heading: subjects.verify.en,
      body: "Confirm this email for XOOMOTION. You can draft a video before you confirm. Buying credits and rendering wait until then. This link expires in 24 hours.",
      button: "Confirm email",
      linkLabel: "Or copy this link:",
    },
    zh: {
      heading: subjects.verify.zh,
      body: "确认这个 XOOMOTION 邮箱。确认前可以起草视频。购买额度和开始渲染需要等确认完成。链接 24 小时后失效。",
      button: "确认邮箱",
      linkLabel: "或复制这个链接：",
    },
  });
}

export function renderResetEmail(locale: string, token: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const link = resetLink(safe, token, origin);
  return message("reset", safe, link, {
    en: {
      heading: subjects.reset.en,
      body: "Set a new XOOMOTION password. This link expires in 60 minutes and works once.",
      button: "Reset password",
      linkLabel: "Or copy this link:",
    },
    zh: {
      heading: subjects.reset.zh,
      body: "设置新的 XOOMOTION 密码。链接 60 分钟后失效，并且只能使用一次。",
      button: "重置密码",
      linkLabel: "或复制这个链接：",
    },
  });
}

export function renderMagicEmail(locale: string, token: string, nextPath: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const link = magicLink(safe, token, nextPath, origin);
  return message("magic", safe, link, {
    en: {
      heading: subjects.magic.en,
      body: "Use this link to sign in to XOOMOTION. It expires in 30 minutes.",
      button: "Sign in",
      linkLabel: "Or copy this link:",
    },
    zh: {
      heading: subjects.magic.zh,
      body: "用这个链接登录 XOOMOTION。链接 30 分钟后失效。",
      button: "登录",
      linkLabel: "或复制这个链接：",
    },
  });
}

export function renderPurchaseEmail(locale: string, videos: number, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const link = dashboardLink(safe, origin);
  const count = Math.max(0, Math.floor(videos));
  const enBody = count === 1 ? "1 video credit is on your account." : `${count} video credits are on your account.`;
  const zhBody = count === 1 ? "账户里有 1 条视频额度。" : `账户里有 ${count} 条视频额度。`;
  return message("purchase", safe, link, {
    en: { heading: subjects.purchase.en, body: enBody, button: "Open dashboard", linkLabel: "Or copy this link:" },
    zh: { heading: subjects.purchase.zh, body: zhBody, button: "打开工作台", linkLabel: "或复制这个链接：" },
  });
}

export function renderVideoReadyEmail(
  locale: string,
  title: string,
  jobId: string,
  origin = emailOrigin(),
  extras?: { files?: ReadyFile[]; thumbnailUrl?: string },
): RenderedEmail {
  const safe = emailLocale(locale);
  const link = videoLink(safe, jobId, origin);
  const downloads = (extras?.files ?? [])
    .filter((file) => file.name && !file.name.includes("/") && !file.name.includes(".."))
    .map((file) => ({ href: downloadLink(jobId, file.name, origin), label: fileLabel(file.format) }));
  const built = message("ready", safe, link, {
    en: {
      heading: subjects.ready.en,
      body: `${plain(title)} is ready to download.`,
      button: "Open video",
      linkLabel: "Or copy this link:",
    },
    zh: {
      heading: subjects.ready.zh,
      body: `${plain(title)} 可以下载了。`,
      button: "打开视频",
      linkLabel: "或复制这个链接：",
    },
  }, {
    thumbnailUrl: extras?.thumbnailUrl,
    thumbnailAlt: plain(title),
    downloads,
  });
  return { ...built, links: [link, ...downloads.map((item) => item.href)] };
}

export function renderVideoFailedEmail(
  locale: string,
  title: string,
  jobId: string,
  creditRefunded: boolean,
  origin = emailOrigin(),
): RenderedEmail {
  const safe = emailLocale(locale);
  const link = videoLink(safe, jobId, origin);
  const enRefund = creditRefunded ? " The credit for this video is back on your account." : "";
  const zhRefund = creditRefunded ? "这条视频的额度已退回账户。" : "";
  const built = message("failed", safe, link, {
    en: {
      heading: subjects.failed.en,
      body: `${plain(title)} did not finish.${enRefund} Open the video page to try again.`,
      button: "Open video",
      linkLabel: "Or copy this link:",
    },
    zh: {
      heading: subjects.failed.zh,
      body: `${plain(title)} 没有做完。${zhRefund}打开视频页可以再试一次。`,
      button: "打开视频",
      linkLabel: "或复制这个链接：",
    },
  });
  return { ...built, creditRefunded };
}

export function renderAdminFailureEmail(
  title: string,
  jobId: string,
  reason: string,
  creditRefunded: boolean,
  origin = emailOrigin(),
): RenderedEmail {
  const link = `${origin}/en/admin/jobs/${encodeURIComponent(jobId)}`;
  const detail = reason.replace(/\s+/g, " ").trim().slice(0, 500) || "The render failed.";
  const enRefund = creditRefunded ? " The credit was returned to the customer." : " The credit was not returned.";
  const zhRefund = creditRefunded ? "额度已退回客户。" : "额度没有退回。";
  const built = message("alert", "en", link, {
    en: {
      heading: subjects.alert.en,
      body: `${plain(title)} (${jobId}) was not delivered. ${detail}${enRefund}`,
      button: "Open job",
      linkLabel: "Or copy this link:",
    },
    zh: {
      heading: subjects.alert.zh,
      body: `${plain(title)}（${jobId}）没有交付。${detail}${zhRefund}`,
      button: "打开任务",
      linkLabel: "或复制这个链接：",
    },
  });
  return { ...built, creditRefunded };
}

export function downloadLink(jobId: string, fileName: string, origin = emailOrigin()) {
  return `${origin}/api/jobs/${encodeURIComponent(jobId)}/download?file=${encodeURIComponent(fileName)}`;
}

export function hrefsIn(text: string) {
  return text.match(/https?:\/\/[^\s<>"']+/g) ?? [];
}

function message(
  kind: keyof typeof subjects,
  locale: Locale,
  href: string,
  copy: { en: EmailBlock; zh: EmailBlock },
  extras?: { thumbnailUrl?: string; thumbnailAlt?: string; downloads?: { href: string; label: string }[] },
): RenderedEmail {
  const primary = copy.en;
  const secondary = copy.zh;
  const subject = `${subjects[kind].en} · ${subjects[kind].zh}`;
  const rendered = renderTransactionalEmail({
    preheader: primary.body,
    primary,
    secondary,
    secondaryLabel: "中文",
    href,
    why,
    thumbnailUrl: extras?.thumbnailUrl,
    thumbnailAlt: extras?.thumbnailAlt,
    downloads: extras?.downloads,
  });
  return { kind, locale, subject, text: rendered.text, html: rendered.html, links: [href] };
}

function fileLabel(format: string) {
  if (format === "16:9") return "16:9";
  if (format === "9:16") return "9:16";
  if (format === "srt") return "SRT";
  if (format === "cover-16:9") return "Cover 16:9";
  if (format === "cover-9:16") return "Cover 9:16";
  if (format === "thumbnail") return "Thumbnail";
  return format;
}

function plain(value: string) {
  return value.replace(/\s+/g, " ").trim() || "Video";
}

type EmailBlock = { heading: string; body: string; button: string; linkLabel: string };

function publicHttps(value: string | undefined) {
  if (!value?.trim()) return null;
  const trimmed = value.trim().replace(/\/$/, "");
  if (!trimmed.startsWith("https://")) return null;
  try {
    const host = new URL(trimmed).hostname;
    if (host === "localhost" || host === "127.0.0.1") return null;
    return trimmed;
  } catch {
    return null;
  }
}

function httpsHost(value: string | undefined) {
  if (!value?.trim()) return null;
  const host = value.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (!host || host === "localhost" || host.startsWith("127.0.0.1")) return null;
  return `https://${host}`;
}
