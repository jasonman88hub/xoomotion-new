import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";

function locationOf(path: string, headers?: Record<string, string>) {
  const response = proxy(new NextRequest(new URL(path, "https://xoomotion.com"), { headers }));
  return { status: response.status, location: response.headers.get("location") };
}

function withEnv(values: Record<string, string | undefined>, run: () => void) {
  const previous = new Map(Object.keys(values).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("unprefixed marketing paths follow the locale cookie, then Accept-Language", () => {
  assert.equal(
    locationOf("/pricing", { "accept-language": "zh-HK,zh;q=0.8" }).location,
    "https://xoomotion.com/zh-TW/pricing",
  );
  assert.equal(
    locationOf("/how?src=ad", { cookie: "xoomotion_locale=ja", "accept-language": "zh-CN" }).location,
    "https://xoomotion.com/ja/how?src=ad",
  );
  assert.equal(locationOf("/faq").location, "https://xoomotion.com/en/faq");
  assert.equal(locationOf("/login").location, "https://xoomotion.com/en/login");
  assert.equal(locationOf("/dashboard/jobs/job_1").location, "https://xoomotion.com/en/dashboard/jobs/job_1");
  assert.equal(locationOf("/", { "accept-language": "sv-SE" }).location, "https://xoomotion.com/sv");
});

test("preview paths are not sent to a locale", () => {
  withEnv({ VERCEL_ENV: "preview", NODE_ENV: "production" }, () => {
    assert.equal(locationOf("/preview/mobile").location, null);
    assert.equal(locationOf("/preview/mobile").status, 200);
    assert.equal(locationOf("/en/preview/mobile").status, 200);
    assert.equal(locationOf("/zh-CN/preview/mobile?screen=create").status, 200);
  });
});

test("production returns 404 for preview paths and still redirects marketing paths", () => {
  withEnv({ VERCEL_ENV: "production", NODE_ENV: "production" }, () => {
    for (const path of ["/preview/mobile", "/en/preview/mobile", "/zh-CN/preview/mobile", "/ja/preview/mobile?screen=home"]) {
      const result = locationOf(path);
      assert.equal(result.status, 404, path);
      assert.equal(result.location, null, path);
    }
    assert.equal(locationOf("/pricing").location, "https://xoomotion.com/en/pricing");
    assert.equal(locationOf("/how").status, 307);
    assert.equal(locationOf("/faq").status, 307);
    assert.equal(locationOf("/login").status, 307);
    assert.equal(locationOf("/en/pricing").status, 200);
  });
  withEnv({ VERCEL_ENV: undefined, NODE_ENV: "production" }, () => {
    assert.equal(locationOf("/en/preview/mobile").status, 404);
  });
  withEnv({ VERCEL_ENV: undefined, NODE_ENV: "development" }, () => {
    assert.equal(locationOf("/en/preview/mobile").status, 200);
    assert.equal(locationOf("/preview/mobile").location, null);
  });
});

test("prefixed routes, admin, api, and assets are not locale-prefixed again", () => {
  assert.equal(locationOf("/en/pricing").location, null);
  assert.equal(locationOf("/zh-CN/faq").location, null);
  assert.equal(locationOf("/admin").location, null);
  assert.equal(locationOf("/api/locale").location, null);
  assert.equal(locationOf("/brand/logo.png").location, null);
  assert.equal(locationOf("/llms.txt").location, null);
  assert.equal(locationOf("/features").location, null);
  assert.equal(locationOf("/contact").location, null);
});
