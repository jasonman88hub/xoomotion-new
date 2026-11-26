import assert from "node:assert/strict";
import { test } from "node:test";
import { outlineSufficiency } from "@/lib/script/sufficiency";
import type { PageOutline } from "@/lib/script/types";
import { BlockedUrlError } from "@/lib/url-guard";
import { collectSitePages, mergePageOutlines, pickNavLinks } from "@/worker/site-links";

const home = "https://www.example.com/";

test("nav links stay on the same site and prefer pricing, product, and about", () => {
  const picked = pickNavLinks(home, [
    { text: "Login", href: "/login" },
    { text: "Blog", href: "https://blog.example.com/news" },
    { text: "About", href: "/about" },
    { text: "Pricing", href: "https://example.com/pricing" },
    { text: "Features", href: "/features" },
    { text: "Mail", href: "mailto:hello@example.com" },
    { text: "Other", href: "https://other.test/page" },
    { text: "Customers", href: "/customers" },
  ]);
  assert.deepEqual(picked, [
    "https://example.com/pricing",
    "https://www.example.com/features",
    "https://www.example.com/about",
  ]);
});

test("a long enough landing page does not follow links", async () => {
  const calls: string[] = [];
  const result = await collectSitePages({
    startUrl: home,
    maxSeconds: 60,
    read: async (url) => {
      calls.push(url);
      return { blocked: false, outline: longOutline(url), links: [{ text: "Pricing", href: "/pricing" }] };
    },
  });
  assert.deepEqual(calls, [home]);
  assert.equal(result.visited.length, 1);
  assert.equal(outlineSufficiency(result.outline, 60).enough, true);
});

test("thin pages follow at most three links and skip a block page", async () => {
  const calls: string[] = [];
  const result = await collectSitePages({
    startUrl: home,
    maxSeconds: 60,
    pause: async () => undefined,
    read: async (url) => {
      calls.push(url);
      if (url.endsWith("/pricing")) return { blocked: true, outline: null, links: [] };
      return {
        blocked: false,
        outline: shortOutline(url, calls.length),
        links: [
          { text: "Pricing", href: "/pricing" },
          { text: "Features", href: "/features" },
          { text: "About", href: "/about" },
          { text: "Customers", href: "/customers" },
        ],
      };
    },
  });
  assert.deepEqual(calls, [home, "https://www.example.com/pricing", "https://www.example.com/features", "https://www.example.com/about"]);
  assert.equal(result.outline.capture?.some((line) => line.includes("pricing")), false);
  assert.equal(result.outline.capture?.some((line) => line.includes("features")), true);
  assert.equal(calls.includes("https://www.example.com/customers"), false);
});

test("a private follow-up is refused by the public guard and skipped", async () => {
  const calls: string[] = [];
  await collectSitePages({
    startUrl: home,
    maxSeconds: 60,
    read: async (url) => {
      calls.push(url);
      return { blocked: false, outline: shortOutline(url, 1), links: [{ text: "Features", href: "/features" }] };
    },
    allow: async (url) => {
      if (url.endsWith("/features")) throw new BlockedUrlError();
    },
  });
  assert.deepEqual(calls, [home]);
});

test("merged pages keep the landing url and do not invent a line", () => {
  const merged = mergePageOutlines([
    shortOutline("https://www.example.com/", 1),
    shortOutline("https://www.example.com/features", 2),
  ]);
  assert.equal(merged.url, "https://www.example.com/");
  assert.equal(merged.title, "https://www.example.com/");
  assert.equal(merged.capture?.includes("Made up benefit nobody wrote."), false);
});

function shortOutline(url: string, n: number): PageOutline {
  return {
    url,
    title: url,
    description: "",
    headings: [`Page ${n}`],
    capture: [`${url} says one short fact number ${n}.`],
  };
}

function longOutline(url: string): PageOutline {
  const capture = [
    "Ships leave the stone harbour every weekday morning before the market bell rings.",
    "A printed ticket includes one reserved seat, a route map, and the return stub.",
    "Hotels on the far shore hold a few rooms for passengers who miss the last boat.",
    "The pier cafe starts coffee service an hour before the first departure.",
    "Children under five travel on an adult lap and do not need a separate fare.",
    "A posted storm warning cancels only the evening crossing, not the dawn run.",
    "Bicycles roll aboard on the lower deck and stay lashed until the ramp drops.",
    "The white lighthouse at the channel mouth marks the turn into open water.",
    "Winter timetables remove the midnight sailing and keep the noon departure.",
    "Crews practice rescue drills on the first Monday of every calm month.",
  ];
  return { url, title: "Harbour ferry", description: "Boats, tickets, and rooms across the bay.", headings: ["Crossings"], capture };
}
