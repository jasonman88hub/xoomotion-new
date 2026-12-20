import assert from "node:assert/strict";
import { test } from "node:test";
import { readForm } from "@/lib/forms";

test("a request that is not a form does not throw", async () => {
  const request = new Request("https://xoomotion.com/api/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  assert.equal(await readForm(request), null);
});

test("a urlencoded form is read", async () => {
  const request = new Request("https://xoomotion.com/api/auth/forgot", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "email=ada%40example.com&locale=en",
  });
  const form = await readForm(request);
  assert.equal(form?.get("email"), "ada@example.com");
});
