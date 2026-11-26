import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isBrowserChallenge,
  outlineFromExtracted,
  outlineFromHtml,
  pageIsEmpty,
  pageNeedsBrowser,
} from "@/lib/script/outline";
import { stepIndex } from "@/lib/sources/stepper";
import { browserRequestAllowed } from "@/lib/url-guard";

const article = `<!doctype html><html><head>
<title>XooBay travel</title>
<meta name="description" content="Ferries and hotels across the bay.">
</head><body>
<h1>Cross the bay</h1>
<h2>Morning boats</h2>
<p>Tickets, piers, and hotel partners for a day on the water.</p>
</body></html>`;

test("a normal page is read from html, and a block or challenge needs Chromium", () => {
  assert.equal(pageNeedsBrowser(200, article), false);
  const outline = outlineFromHtml(article, "https://www.xoobay.com/");
  assert.equal(outline.title, "XooBay travel");
  assert.equal(outline.description, "Ferries and hotels across the bay.");
  assert.deepEqual(outline.headings, ["Cross the bay", "Morning boats"]);

  assert.equal(pageNeedsBrowser(403, article), true);
  assert.equal(pageNeedsBrowser(401, "no"), true);
  assert.equal(pageNeedsBrowser(503, "no"), true);
  assert.equal(pageNeedsBrowser(404, "missing page"), false);
  const challenge = `<html><title>Just a moment...</title><body>Checking your browser cf-browser-verification</body></html>`;
  assert.equal(isBrowserChallenge(challenge), true);
  assert.equal(pageNeedsBrowser(200, challenge), true);
  assert.equal(pageIsEmpty(`<html><body><div id="root"></div></body></html>`), true);
  assert.equal(pageNeedsBrowser(200, `<html><body><div id="root"></div></body></html>`), true);
  assert.equal(pageNeedsBrowser(200, article), false);
});

test("browser text becomes the outline when the page has no server headings", () => {
  const outline = outlineFromExtracted({
    url: "https://www.xootour.com/",
    title: "XooTour",
    description: "",
    headings: [],
    text: "Day tours from the harbour. Boats leave at nine. Book on the pier.",
  });
  assert.equal(outline.title, "XooTour");
  assert.match(outline.description, /Day tours/);
  assert.equal(outline.headings[0], "Day tours from the harbour.");
});

test("Chromium requests stay on public http pages", async () => {
  const dns = async (host: string) => {
    if (host === "example.com") return [{ address: "93.184.216.34" }];
    if (host === "evil.test") return [{ address: "10.0.0.8" }];
    return [];
  };
  assert.equal(await browserRequestAllowed("https://example.com/tour", dns), true);
  assert.equal(await browserRequestAllowed("data:image/png;base64,aaaa", dns), true);
  assert.equal(await browserRequestAllowed("about:blank", dns), true);
  assert.equal(await browserRequestAllowed("http://127.0.0.1/latest", dns), false);
  assert.equal(await browserRequestAllowed("http://169.254.169.254/", dns), false);
  assert.equal(await browserRequestAllowed("http://evil.test/secret", dns), false);
  assert.equal(await browserRequestAllowed("file:///etc/passwd", dns), false);
  assert.equal(stepIndex("browsing"), 1);
  assert.equal(stepIndex("reading"), 1);
});
