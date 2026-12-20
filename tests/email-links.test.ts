import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { EMAIL_LOGO_LOCKUP, EMAIL_LOGO_LOCKUP_DARK, EMAIL_LOGO_MARK } from "@/lib/email-layout";
import {
  emailOriginFrom,
  renderMagicEmail,
  renderPurchaseEmail,
  renderResetEmail,
  renderVerifyEmail,
  renderVideoFailedEmail,
  renderVideoReadyEmail,
  type RenderedEmail,
} from "@/lib/email-links";

const production = { VERCEL_ENV: "production", SITE_URL: "https://xoomotion.com", NODE_ENV: "production" };
const preview = {
  VERCEL_ENV: "preview",
  VERCEL_URL: "xoomotion-pr.vercel.app",
  SITE_URL: "https://xoomotion-git-staging-jasonman88-1498.vercel.app",
  NODE_ENV: "production",
};
const worker = { FLY_APP_NAME: "xoomotion-worker", NODE_ENV: "production" };

test("email origin ignores a stale preview SITE_URL and a missing worker host", () => {
  assert.equal(emailOriginFrom(production), "https://xoomotion.com");
  assert.equal(emailOriginFrom(preview), "https://xoomotion-pr.vercel.app");
  assert.equal(emailOriginFrom(worker), "https://xoomotion.com");
  assert.equal(emailOriginFrom({ ...worker, SITE_URL: "https://xoomotion.com/" }), "https://xoomotion.com");
  assert.equal(emailOriginFrom({ ...worker, SITE_URL: "https://xoomotion-worker.fly.dev" }), "https://xoomotion.com");
  assert.equal(emailOriginFrom({ NODE_ENV: "production", SITE_URL: "http://127.0.0.1:43123" }), "https://xoomotion.com");
  assert.equal(emailOriginFrom({}), "http://127.0.0.1:43123");
});

test("every transactional email is bilingual and links to a real absolute route", () => {
  const origins = [
    ["https://xoomotion.com", production],
    ["https://xoomotion-pr.vercel.app", preview],
  ] as const;
  for (const [host, env] of origins) {
    const origin = emailOriginFrom(env);
    for (const locale of ["en", "zh-CN"] as const) {
      const messages = emails(locale, origin);
      assert.equal(messages.length, 6);
      for (const message of messages) {
        assert.equal(message.locale, locale);
        assert.match(message.subject, / · /);
        assert.match(message.subject, /XOOMOTION/);
        assert.match(message.subject, /请确认|登录|重置|额度|做好了|没有做完/);
        assert.match(message.text, /XOOMOTION/);
        assert.match(message.text, /确认|登录|密码|额度|下载|没有做完/);
        assert.match(message.html, /确认|登录|密码|额度|下载|没有做完/);
        assert.match(message.html, /Confirm|Sign in|password|credit|ready|did not finish/);
        assert.equal(message.html.split(EMAIL_LOGO_MARK).length - 1, 1);
        assert.ok(message.html.includes(EMAIL_LOGO_LOCKUP));
        assert.ok(message.html.includes(EMAIL_LOGO_LOCKUP_DARK));
        assert.ok(message.html.includes('width="210"'));
        assert.equal(message.html.includes('width="96"'), false);
        assert.equal(message.html.includes('width="480"'), false);
        assert.ok(message.html.includes('width="32"'));
        assert.ok(message.html.includes('background:#2563eb;height:4px'));
        assert.ok(message.html.includes('alt="XOOMOTION"'));
        assert.ok(message.subject.startsWith("Confirm") || message.subject.startsWith("Your") || message.subject.startsWith("Reset"));
        assert.ok(message.html.indexOf("<h1") < message.html.indexOf("中文"));
        assert.ok(message.text.indexOf(message.subject.split(" · ")[0] ?? "") >= 0);
        const englishHeading = message.text.indexOf("Confirm") >= 0
          ? message.text.indexOf("Confirm")
          : message.text.indexOf("Your") >= 0
            ? message.text.indexOf("Your")
            : message.text.indexOf("Reset");
        const chineseHeading = message.text.search(/请确认|你的 XOOMOTION|重置 XOOMOTION/);
        assert.ok(englishHeading >= 0 && chineseHeading > englishHeading, message.kind);
        const anchors = [...message.html.matchAll(/<a href="([^"]+)"/g)].map((match) => unescape(match[1]));
        assert.ok(anchors.includes(message.links[0]), message.kind);
        for (const href of anchors) {
          if (href.startsWith("mailto:")) {
            assert.equal(href, "mailto:hello@xoomotion.com");
            continue;
          }
          const url = new URL(href);
          assert.equal(url.protocol, "https:");
          assert.equal(url.origin, host);
          assert.equal(routeExists(url), true, href);
          assert.ok(message.links.includes(href), href);
        }
        for (const href of message.links) {
          assert.ok(message.text.includes(href), href);
          assert.ok(message.html.includes(href.replaceAll("&", "&amp;")), href);
        }
      }
    }
  }
});

test("verify mail opens a confirm page, and Traditional Chinese mail is not Simplified", () => {
  const verify = renderVerifyEmail("en", "verify-token", "https://xoomotion.com");
  assert.match(verify.links[0] ?? "", /^https:\/\/xoomotion\.com\/en\/verify\?token=/);
  const traditional = renderResetEmail("zh-TW", "reset-token", "https://xoomotion.com");
  assert.match(traditional.links[0] ?? "", /\/zh-TW\/reset\?token=/);
  assert.match(traditional.text, /重設|密碼|電子郵件/);
  assert.doesNotMatch(traditional.text, /重置 XOOMOTION 密码|设置新的/);
});

test("a failed video mentions a refund only when the credit was returned", () => {
  const refunded = renderVideoFailedEmail("en", "Northline", "job_1", true, "https://xoomotion.com");
  const kept = renderVideoFailedEmail("zh-CN", "Northline", "job_1", false, "https://xoomotion.com");
  assert.match(refunded.text, /credit for this video is back/);
  assert.match(refunded.text, /额度已退回/);
  assert.equal(refunded.creditRefunded, true);
  assert.doesNotMatch(kept.text, /credit for this video is back/);
  assert.doesNotMatch(kept.text, /额度已退回/);
  assert.equal(kept.creditRefunded, false);
});

function unescape(value: string) {
  return value.replaceAll("&amp;", "&").replaceAll("&quot;", '"');
}

function emails(locale: string, origin: string): RenderedEmail[] {
  return [
    renderVerifyEmail(locale, "verify-token", origin),
    renderResetEmail(locale, "reset-token", origin),
    renderMagicEmail(locale, "magic-token", `/${locale}/dashboard/jobs/job_1`, origin),
    renderPurchaseEmail(locale, 3, origin),
    renderVideoReadyEmail(locale, "Northline", "job_1", origin, {
      files: [
        { name: "landscape-en.mp4", format: "16:9" },
        { name: "portrait-en.mp4", format: "9:16" },
        { name: "captions-en.srt", format: "srt" },
      ],
      thumbnailUrl: "https://xoomotion.com/brand/og.png",
    }),
    renderVideoFailedEmail(locale, "Northline", "job_1", true, origin),
  ];
}

function restPath(path: string) {
  return path.split("/").slice(2)[0] ?? "";
}

function routeExists(url: URL) {
  const path = url.pathname;
  if (path === "/api/auth/verify") return existsSync("app/api/auth/verify/route.ts");
  if (restPath(path) === "verify") return existsSync("app/[locale]/verify/page.tsx");
  if (/^\/api\/jobs\/[^/]+\/download$/.test(path)) return existsSync("app/api/jobs/[id]/download/route.ts");
  const rest = path.split("/").slice(2);
  if (rest[0] === "reset") return existsSync("app/[locale]/reset/page.tsx");
  if (rest[0] === "magic") return existsSync("app/[locale]/magic/page.tsx");
  if (rest[0] === "login") return existsSync("app/[locale]/login/page.tsx");
  if (rest[0] === "dashboard" && rest.length === 1) return existsSync("app/[locale]/dashboard/page.tsx");
  if (rest[0] === "dashboard" && rest[1] === "jobs" && rest[2]) return existsSync("app/[locale]/dashboard/jobs/[id]/page.tsx");
  return false;
}
