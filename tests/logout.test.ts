import assert from "node:assert/strict";
import { test } from "node:test";
import { clearServerSession, SESSION_COOKIE } from "@/lib/auth";
import { logoutResponse, POST } from "@/app/api/auth/logout/route";
import { hashToken } from "@/lib/tokens";

const endpoint = "https://xoomotion.com/api/auth/logout";

function post(init?: RequestInit) {
  return new Request(endpoint, { method: "POST", ...init });
}

async function settled(request: Request, endSession: () => Promise<void> = async () => undefined) {
  const response = await logoutResponse(request, endSession);
  const location = response.headers.get("location") ?? "";
  const cleared = response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`)) ?? "";
  return { status: response.status, path: new URL(location).pathname, cleared };
}

test("logout redirects home and clears the cookie with no form and no session", async () => {
  const result = await settled(post());
  assert.equal(result.status, 303);
  assert.equal(result.path, "/en");
  assert.match(result.cleared, /Expires=Thu, 01 Jan 1970/);
  assert.match(result.cleared, /Path=\//);
  assert.match(result.cleared, /HttpOnly/);
  assert.match(result.cleared, /SameSite=lax/);
});

test("logout stays a redirect when ending the session throws", async () => {
  const result = await settled(
    post({
      headers: { origin: "https://xoomotion.com", referer: "https://xoomotion.com/zh-CN" },
    }),
    async () => {
      throw new Error("database unavailable");
    },
  );
  assert.equal(result.status, 303);
  assert.equal(result.path, "/en");
  assert.match(result.cleared, /Expires=Thu, 01 Jan 1970/);
});

test("a form locale is kept, and a non-form body does not throw", async () => {
  const zh = await settled(
    post({
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "locale=zh-CN",
    }),
  );
  assert.equal(zh.status, 303);
  assert.equal(zh.path, "/zh-CN");

  const json = await settled(
    post({
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ locale: "ja" }),
    }),
  );
  assert.equal(json.status, 303);
  assert.equal(json.path, "/en");

  const form = new FormData();
  form.set("locale", "sv");
  const multipart = await settled(post({ body: form }));
  assert.equal(multipart.status, 303);
  assert.equal(multipart.path, "/sv");
});

test("a bare POST to the route handler redirects home", async () => {
  const response = await POST(post());
  assert.equal(response.status, 303);
  assert.equal(new URL(response.headers.get("location") ?? "").pathname, "/en");
  const cleared = response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`)) ?? "";
  assert.match(cleared, /Expires=Thu, 01 Jan 1970/);
});

test("clearing a session deletes a real token and ignores a missing one", async () => {
  const removed: string[] = [];
  await clearServerSession(undefined, async (tokenHash) => {
    removed.push(tokenHash);
  });
  await clearServerSession("", async (tokenHash) => {
    removed.push(tokenHash);
  });
  assert.equal(removed.length, 0);

  await clearServerSession("stale-token", async () => undefined);
  await clearServerSession("live-token", async (tokenHash) => {
    removed.push(tokenHash);
  });
  assert.deepEqual(removed, [hashToken("live-token")]);

  await assert.rejects(
    clearServerSession("live-token", async () => {
      throw new Error("database unavailable");
    }),
  );
});
