import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";

function locationOf(path: string, headers?: Record<string, string>) {
  const response = proxy(new NextRequest(new URL(path, "https://xoomotion.com"), { headers }));
  return { status: response.status, location: response.headers.get("location") };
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
