import assert from "node:assert/strict";
import { test } from "node:test";
import { generatorSupport } from "@/lib/script/pipeline";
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

test("a landing page can look rich and still be too thin for the generator, so browse follows a nav link", async () => {
  const landing = richButThinOutline(home);
  assert.equal(outlineSufficiency(landing, 60).enough, true);
  assert.equal(generatorSupport(landing, "en", 60).enough, false);
  const calls: string[] = [];
  await collectSitePages({
    startUrl: home,
    maxSeconds: 60,
    language: "en",
    pause: async () => undefined,
    read: async (url) => {
      calls.push(url);
      if (url === home) {
        return {
          blocked: false,
          outline: landing,
          links: [
            { text: "Pricing", href: "/pricing" },
            { text: "Cases", href: "/cases" },
          ],
        };
      }
      return { blocked: false, outline: shortOutline(url, calls.length), links: [] };
    },
  });
  assert.deepEqual(calls, [home, "https://www.example.com/pricing", "https://www.example.com/cases"]);
});

test("a page the generator can already fill does not follow links", async () => {
  const landing = generatorReadyOutline(home);
  assert.equal(generatorSupport(landing, "en", 60).enough, true);
  const calls: string[] = [];
  await collectSitePages({
    startUrl: home,
    maxSeconds: 60,
    language: "en",
    read: async (url) => {
      calls.push(url);
      return { blocked: false, outline: landing, links: [{ text: "Pricing", href: "/pricing" }] };
    },
  });
  assert.deepEqual(calls, [home]);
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

function wordToken(index: number) {
  return `q${index.toString(36)}mnv`;
}

/** Many distinct sentences, so the old fact sheet clears 60s, but only one generator beat. */
function richButThinOutline(url: string): PageOutline {
  const filler = Array.from({ length: 28 }, (_, index) =>
    Array.from({ length: 16 }, (_, offset) => wordToken(index * 16 + offset)).join(" "),
  );
  return {
    url,
    title: "Harbour",
    description: "Bay",
    headings: ["Crossings"],
    capture: ["One click to your own site and 18+ channels, every URL tracked.", ...filler],
  };
}

/** Long real sentences the generator can speak, so browse does not need another page. */
function generatorReadyOutline(url: string): PageOutline {
  const line = (label: string, start: number) =>
    `${label} ${Array.from({ length: 26 }, (_, index) => wordToken(start + index)).join(" ")} today.`;
  return {
    url,
    title: "Harbour",
    description: "Bay crossings and tickets.",
    headings: ["Schedule"],
    capture: [
      line("Hong Kong clerks file", 1000),
      line("The Content desk writes", 1100),
      line("A Strategy meeting sets", 1200),
      line("Monitors record", 1300),
      line("Distribution of tickets covers", 1400),
      line("The Audit book lists", 1500),
    ],
  };
}
