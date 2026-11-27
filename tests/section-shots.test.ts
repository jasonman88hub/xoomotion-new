import assert from "node:assert/strict";
import { test } from "node:test";
import { assignSectionCrops, regionKind, type PageRegion } from "@/lib/script/section-shots";

const page: PageRegion[] = [
  { id: 0, text: "Be the brand AI recommends. Hero. Most searches end inside the answer.", top: 0, height: 900, kind: "content" },
  { id: 1, text: "XOOER measures visibility across 10 major AI platforms including ChatGPT.", top: 900, height: 800, kind: "content" },
  { id: 2, text: "AI Site Builder. GEO-native websites designed to get cited.", top: 1700, height: 800, kind: "content" },
  { id: 3, text: "Shanghai advanced-materials maker. 14 days. national top 3.", top: 2500, height: 800, kind: "content" },
  { id: 4, text: "Pricing. Plans from 24 dollars. Free audit.", top: 3300, height: 700, kind: "content" },
  { id: 5, text: "Product Features Pricing About Blog Careers Privacy Terms Cookie partners links", top: 4200, height: 600, kind: "links" },
];

test("each line prefers the matching section and skips the link list", () => {
  const lines = [
    "Today most searches end inside AI answers and never visit the website.",
    "XOOER measures your visibility across 10 major AI platforms including ChatGPT.",
    "The AI Site Builder makes GEO-native websites that get cited.",
    "A Shanghai materials maker reached the national top 3 in 14 days.",
    "Pricing starts with an audit before you pick a plan.",
  ];
  const shots = assignSectionCrops(lines, page);
  assert.deepEqual(shots.map((shot) => shot.regionId), [0, 1, 2, 3, 4]);
  assert.equal(shots.some((shot) => shot.regionId === 5), false);
});

test("a section crop is used once, and a result line avoids the FAQ block", () => {
  const lines = [
    "XOOER measures your visibility across 10 major AI platforms.",
    "Those 10 major platforms include ChatGPT and the visibility report.",
    "Pricing is listed further down the page.",
  ];
  const shots = assignSectionCrops(lines, page);
  assert.notEqual(shots[0]?.regionId, shots[1]?.regionId);
  assert.equal(new Set(shots.map((shot) => shot.regionId)).size, shots.length);
  const withFaq: PageRegion[] = [
    ...page,
    { id: 6, text: "GEO FAQ. What changes after you join? A materials maker in 14 days.", top: 5000, height: 700, kind: "links" },
    { id: 3, text: "Shanghai advanced-materials maker. 14 days. national top 3.", top: 2500, height: 800, kind: "content", visual: "card" },
  ];
  const proof = assignSectionCrops(["A Shanghai materials maker reached the national top 3 in 14 days."], withFaq);
  assert.equal(proof[0]?.regionId, 3);
  const neutral = assignSectionCrops(
    ["A Shanghai materials maker reached the national top 3 in 14 days."],
    [
      { id: 0, text: "Be the brand AI recommends.", top: 0, height: 800, kind: "content", visual: "hero" },
      { id: 6, text: "GEO FAQ. What changes after you join? 14 days.", top: 2000, height: 600, kind: "links" },
    ],
  );
  assert.equal(neutral[0]?.regionId, 0);
});

test("a link list is used once only when the page has no content section", () => {
  const onlyLinks = page.filter((region) => region.kind === "links");
  const shots = assignSectionCrops(["A directory of partner links.", "Another directory of partner links."], onlyLinks);
  assert.equal(shots.length, 2);
  assert.equal(shots[0]?.regionId, shots[1]?.regionId);
  const mixed = assignSectionCrops(
    ["Nothing on this line matches a heading at all, just filler words.", "Still no shared heading words here either."],
    page,
  );
  assert.equal(mixed.some((shot) => shot.regionId === 5), false);
  assert.equal(regionKind({ label: "GEO FAQ", text: "What changes after the product?", anchors: 2 }), "links");
  assert.equal(regionKind({ label: "footer", text: "Privacy Terms Careers", anchors: 8 }), "links");
  assert.equal(regionKind({ label: "14 days", text: "A Shanghai materials maker reached the national top 3 in 14 days.", anchors: 1 }), "content");
});
