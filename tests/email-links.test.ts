import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import {
  emailOriginFrom,
  hrefsIn,
  renderMagicEmail,
  renderPurchaseEmail,
  renderResetEmail,
  renderVerifyEmail,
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
  assert.equal(
    emailOriginFrom({ ...worker, SITE_URL: "https://xoomotion.com/" }),
    "https://xoomotion.com",
  );
  assert.equal(
    emailOriginFrom({ ...worker, SITE_URL: "https://xoomotion-worker.fly.dev" }),
    "https://xoomotion.com",
  );
  assert.equal(emailOriginFrom({ NODE_ENV: "production", SITE_URL: "http://127.0.0.1:43123" }), "https://xoomotion.com");
  assert.equal(emailOriginFrom({}), "http://127.0.0.1:43123");
});

test("every transactional email links to a real absolute route", () => {
  const origins = [
    ["https://xoomotion.com", production],
    ["https://xoomotion-pr.vercel.app", preview],
  ] as const;
  for (const [host, env] of origins) {
    const origin = emailOriginFrom(env);
    for (const locale of ["en", "zh-CN"] as const) {
      const messages = emails(locale, origin);
      assert.equal(messages.length, 5);
      for (const message of messages) {
        assert.equal(message.locale, locale);
        assert.ok(message.subject.length > 0);
        const found = hrefsIn(message.text);
        assert.deepEqual(found, message.links);
        assert.ok(found.length > 0, message.kind);
        for (const href of found) {
          const url = new URL(href);
          assert.equal(url.protocol, "https:");
          assert.equal(url.origin, host);
          assert.equal(routeExists(url), true, href);
        }
      }
    }
  }
});

function emails(locale: string, origin: string): RenderedEmail[] {
  return [
    renderVerifyEmail(locale, "verify-token", origin),
    renderResetEmail(locale, "reset-token", origin),
    renderMagicEmail(locale, "magic-token", `/${locale}/dashboard/jobs/job_1`, origin),
    renderPurchaseEmail(locale, 3, origin),
    renderVideoReadyEmail(locale, "Northline", "job_1", origin),
  ];
}

function routeExists(url: URL) {
  const path = url.pathname;
  if (path === "/api/auth/verify") return existsSync("app/api/auth/verify/route.ts");
  const locale = path.split("/")[1];
  const rest = path.split("/").slice(2);
  if (rest[0] === "reset") return existsSync("app/[locale]/reset/page.tsx");
  if (rest[0] === "magic") return existsSync("app/[locale]/magic/page.tsx");
  if (rest[0] === "login") return existsSync("app/[locale]/login/page.tsx");
  if (rest[0] === "dashboard" && rest.length === 1) return existsSync("app/[locale]/dashboard/page.tsx");
  if (rest[0] === "dashboard" && rest[1] === "jobs" && rest[2]) return existsSync("app/[locale]/dashboard/jobs/[id]/page.tsx");
  return Boolean(locale);
}
