import { renderTransactionalEmail } from "@/lib/email-layout";
import { readEnv } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/get-dictionary";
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
  return `${origin}/${safe}/verify?token=${encodeURIComponent(token)}`;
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
  return message("verify", safe, link, emailCopy(safe, "verify"));
}

export function renderResetEmail(locale: string, token: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const link = resetLink(safe, token, origin);
  return message("reset", safe, link, emailCopy(safe, "reset"));
}

export function renderMagicEmail(locale: string, token: string, nextPath: string, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const link = magicLink(safe, token, nextPath, origin);
  return message("magic", safe, link, emailCopy(safe, "magic"));
}

export function renderPurchaseEmail(locale: string, videos: number, origin = emailOrigin()): RenderedEmail {
  const safe = emailLocale(locale);
  const link = dashboardLink(safe, origin);
  const count = Math.max(0, Math.floor(videos));
  const enBody = count === 1 ? "1 video credit is on your account." : `${count} video credits are on your account.`;
  const zhBody = count === 1 ? "账户里有 1 条视频额度。" : `账户里有 ${count} 条视频额度。`;
  const zhTwBody = count === 1 ? "帳戶裡有 1 支影片額度。" : `帳戶裡有 ${count} 支影片額度。`;
  return message("purchase", safe, link, emailCopy(safe, "purchase", { enBody, zhBody: safe === "zh-TW" ? zhTwBody : zhBody }));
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
  const built = message("ready", safe, link, emailCopy(safe, "ready", { title: plain(title) }), {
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
  const built = message("failed", safe, link, emailCopy(safe, "failed", { title: plain(title), creditRefunded }));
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
    primary: {
      heading: subjects.alert.en,
      body: `${plain(title)} (${jobId}) was not delivered. ${detail}${enRefund}`,
      button: "Open job",
      linkLabel: "Or copy this link:",
    },
    secondary: {
      heading: subjects.alert.zh,
      body: `${plain(title)}（${jobId}）没有交付。${detail}${zhRefund}`,
      button: "打开任务",
      linkLabel: "或复制这个链接：",
    },
    secondaryLabel: "中文",
    subject: `${subjects.alert.en} · ${subjects.alert.zh}`,
  });
  return { ...built, creditRefunded };
}

export function downloadLink(jobId: string, fileName: string, origin = emailOrigin()) {
  return `${origin}/api/jobs/${encodeURIComponent(jobId)}/download?file=${encodeURIComponent(fileName)}`;
}

export function hrefsIn(text: string) {
  return text.match(/https?:\/\/[^\s<>"']+/g) ?? [];
}

function prose(body: string) {
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.includes("{link}") && !/^https?:\/\//.test(line))
    .join(" ");
}

function blockFor(locale: Locale, kind: "verify" | "reset" | "magic" | "purchase" | "ready" | "failed", extras?: { title?: string; enBody?: string; zhBody?: string; creditRefunded?: boolean }): EmailBlock {
  const dictionary = getDictionary(locale);
  const copy = dictionary.email;
  const auth = dictionary.auth;
  switch (kind) {
    case "verify":
      return { heading: copy.verifySubject, body: prose(copy.verifyBody), button: auth.verifyCta, linkLabel: auth.emailLinkLabel };
    case "reset":
      return { heading: copy.resetSubject, body: prose(copy.resetBody), button: auth.resetCta, linkLabel: auth.emailLinkLabel };
    case "magic":
      return { heading: copy.magicSubject, body: prose(copy.magicBody), button: auth.magicCta, linkLabel: auth.emailLinkLabel };
    case "purchase": {
      const countMatch = extras?.enBody?.match(/^(\d+)/);
      const count = countMatch ? Number(countMatch[1]) : 0;
      const body =
        locale === "zh-CN" || locale === "zh-TW"
          ? extras?.zhBody ?? copy.purchaseMany
          : locale === "en"
            ? extras?.enBody ?? copy.purchaseMany
            : count === 1
              ? copy.purchaseOne
              : copy.purchaseMany.replace("{count}", String(count));
      return {
        heading: copy.purchaseSubject,
        body,
        button: copy.purchaseDashboard.split(/[:：]/)[0] ?? copy.purchaseDashboard,
        linkLabel: auth.emailLinkLabel,
      };
    }
    case "ready":
      return {
        heading: copy.readySubject,
        body: prose(copy.readyBody.replace("{title}", extras?.title ?? "Video").replace("{url}", "")),
        button: dictionary.office.videos,
        linkLabel: auth.emailLinkLabel,
      };
    case "failed": {
      const refund =
        extras?.creditRefunded && locale === "zh-TW"
          ? "這支影片的額度已退回帳戶。"
          : extras?.creditRefunded && locale === "zh-CN"
            ? "这条视频的额度已退回账户。"
            : extras?.creditRefunded
              ? " The credit for this video is back on your account."
              : "";
      const finished =
        locale === "zh-CN" ? "没有做完。" : locale === "zh-TW" ? "沒有做完。" : "did not finish.";
      return {
        heading: locale === "zh-CN" || locale === "zh-TW" ? subjects.failed.zh : subjects.failed.en,
        body: `${extras?.title ?? "Video"} ${finished}${refund}`.replace("  ", " "),
        button: dictionary.office.videos,
        linkLabel: auth.emailLinkLabel,
      };
    }
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

function emailCopy(
  locale: Locale,
  kind: "verify" | "reset" | "magic" | "purchase" | "ready" | "failed",
  extras?: { title?: string; enBody?: string; zhBody?: string; creditRefunded?: boolean },
): { primary: EmailBlock; secondary: EmailBlock; secondaryLabel: string; subject: string } {
  const chinese: Locale = locale === "zh-TW" ? "zh-TW" : "zh-CN";
  if (locale === "en" || locale === "zh-CN" || locale === "zh-TW") {
    const primary = blockFor("en", kind, extras);
    const secondary = blockFor(chinese, kind, extras);
    return {
      primary,
      secondary,
      secondaryLabel: "中文",
      subject: `${primary.heading} · ${secondary.heading}`,
    };
  }
  const primary = blockFor(locale, kind, extras);
  const secondary = blockFor("en", kind, extras);
  return {
    primary,
    secondary,
    secondaryLabel: "English",
    subject: `${primary.heading} · ${secondary.heading}`,
  };
}

function message(
  kind: keyof typeof subjects,
  locale: Locale,
  href: string,
  copy: { primary: EmailBlock; secondary: EmailBlock; secondaryLabel: string; subject: string },
  extras?: { thumbnailUrl?: string; thumbnailAlt?: string; downloads?: { href: string; label: string }[] },
): RenderedEmail {
  const primary = copy.primary;
  const secondary = copy.secondary;
  const subject = copy.subject;
  const rendered = renderTransactionalEmail({
    preheader: primary.body,
    primary,
    secondary,
    secondaryLabel: copy.secondaryLabel,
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
