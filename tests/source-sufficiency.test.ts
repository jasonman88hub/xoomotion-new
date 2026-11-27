import assert from "node:assert/strict";
import { test } from "node:test";
import { underDurationFloor } from "@/lib/duration";
import { extractOutline } from "@/lib/script/outline";
import { outlineSufficiency } from "@/lib/script/sufficiency";
import type { PageOutline } from "@/lib/script/types";

const pitch: PageOutline = {
  url: "seed-deck.pptx",
  title: "Seed deck",
  description: "Problem, solution, why now, market, traction, team, and the ask.",
  headings: [
    "Small clinics lose a full day each week to paperwork they still do by hand.",
    "The problem is the pile of forms that never reach the patient record.",
    "Our solution puts the form, the note, and the next step on one screen.",
    "Why now: three regions changed the filing rule in the same year.",
    "The market is the clinics that still move paper between two desks.",
    "Traction is 40 clinics on the pilot, with the same filing screen.",
    "The team built the record system the clinics already renew each year.",
    "The ask is a seed round to bring the screen to the next region.",
    "Findings in the survey: 42 percent of visits still start on paper.",
    "The executive summary puts that 42 percent next to the hours lost.",
  ],
};

const howto: PageOutline = {
  url: "setup.docx",
  title: "Setup guide",
  description: "How to get started.",
  headings: [
    "By the end of this guide you can publish the first workspace yourself.",
    "Getting started needs the admin mail and a browser, nothing else installed.",
    "Step 1 creates the workspace and names the team in the same form.",
    "Step 2 invites the editors with the mail already on the account.",
    "Step 3 turns on the review page so comments land next to the draft.",
    "Step 4 exports one file and checks that the comments stayed attached.",
    "Warning: do not skip the admin mail, or the invite in step 2 will fail.",
    "Onboarding ends when the first editor opens the review page and comments.",
    "The full guide stays at the same address if a later step needs a repeat.",
  ],
};

test("a slowed read lets the pitch clear 60 seconds, and the how-to still cannot", () => {
  const pitched = outlineSufficiency(pitch, 60);
  const guided = outlineSufficiency(howto, 60);
  assert.equal(pitched.floor, 60);
  assert.equal(pitched.enough, true);
  assert.ok(pitched.seconds < 70);
  assert.equal(guided.enough, false);
  assert.ok(guided.seconds < 60);
  assert.equal(outlineSufficiency(pitch, 90).enough, false);
  assert.equal(outlineSufficiency(howto, 90).enough, false);
});

test("xooer.com can fill a 60-second and a 90-second video", async () => {
  const english = outlineSufficiency(await extractOutline("https://www.xooer.com/"), 60);
  const chinese = outlineSufficiency(await extractOutline("https://www.xooer.com/zh-CN"), 90);
  assert.equal(english.enough, true);
  assert.ok(english.seconds >= 60);
  assert.equal(chinese.enough, true);
  assert.ok(chinese.seconds >= 90);
});

test("a render that is still under the floor is the failure that returns the credit", () => {
  const script = {
    provider: "openai" as const,
    versions: [
      {
        title: "Short",
        language: "en" as const,
        scenes: [
          { id: "s", narration: "Clinics lose a day to paperwork.", caption: "c", zoom: false },
          { id: "t", narration: "One screen holds the form and the note.", caption: "c", zoom: false },
        ],
        endCard: { headline: "Acme", url: "https://acme.example", contact: "a@b.c", logoText: "A" },
      },
    ],
  };
  const standard = underDurationFloor(script, 60);
  const long = underDurationFloor(script, 90);
  assert.equal(standard.under, true);
  assert.equal(standard.floor, 60);
  assert.equal(long.under, true);
  assert.equal(long.floor, 90);
});
