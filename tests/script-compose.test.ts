import assert from "node:assert/strict";
import { test } from "node:test";
import { estimateNarrationSeconds, scriptFitsLimit } from "@/lib/duration";
import { sharesSourceWords, sourceSentences } from "@/lib/script/compose";
import { outlineFromHtml } from "@/lib/script/outline";
import { draftWithTemplate } from "@/lib/script/template";
import type { DraftInput } from "@/lib/script/types";

const website = `<!doctype html><html><head>
<title>Northline | Task light</title>
<meta name="description" content="A light that follows your work. Trusted by 120 studios.">
</head><body>
<nav><h2>Home</h2><h2>Log in</h2><h2>Privacy</h2></nav>
<h1>Northline</h1>
<h2>Locked beam</h2>
<h2>No glare</h2>
<footer><h2>Cookie policy</h2><h2>Subscribe</h2></footer>
</body></html>`;

const deck: DraftInput["outline"] = {
  url: "launch-deck.pptx",
  title: "Launch deck",
  description: "Say the price on the first slide. The plan ships in March.",
  headings: ["Launch deck", "Home", "Say the price on the first slide.", "Cookie policy", "The plan ships in March."],
};

const documentOutline: DraftInput["outline"] = {
  url: "brief.docx",
  title: "Field notes",
  description: "Teams lose the thread between the call and the write-up. Field notes keeps the next step.",
  headings: ["Field notes", "Teams lose the thread between the call and the write-up.", "One home for the notes.", "Owners on every action.", "Used by 40 clinics."],
};

test("a website script hooks fast, skips junk headings, and ends on the real URL", () => {
  const outline = outlineFromHtml(website, "https://www.northline.example/product");
  assert.deepEqual(
    outline.headings.filter((heading) => /home|log in|privacy|cookie|subscribe/i.test(heading)),
    [],
  );
  const script = draftWithTemplate({ sourceType: "url", language: "en", outline, maxSeconds: 60 });
  assert.ok(estimateNarrationSeconds(script.scenes[0]?.narration ?? "") <= 5);
  assert.match(script.scenes.at(-1)?.narration ?? "", /northline\.example/);
  assert.equal(scriptFitsLimit({ provider: "template", versions: [script] }, 60).ok, true);
  const narrations = script.scenes.map((scene) => scene.narration.toLowerCase());
  assert.equal(new Set(narrations).size, narrations.length);
  for (const scene of script.scenes) {
    assert.notEqual(scene.caption, "Locked beam");
    assert.notEqual(scene.caption, "No glare");
    assert.ok(scene.caption.split(/\s+/).filter(Boolean).length <= 8);
  }
  assert.match(script.scenes.map((scene) => scene.narration).join(" "), /120 studios/);
  assert.equal(script.scenes.some((scene) => /usual way|too long|the idea/i.test(scene.narration)), false);
  for (const scene of script.scenes) {
    assert.equal(sharesSourceWords(scene.narration, outline), true, scene.narration);
  }
});

test("a deck and a document stay inside 60 seconds without duplicate scenes", () => {
  for (const outline of [deck, documentOutline]) {
    const script = draftWithTemplate({ sourceType: "upload", language: "en", outline, maxSeconds: 60 });
    const zh = draftWithTemplate({ sourceType: "upload", language: "zh-CN", outline, maxSeconds: 60 });
    assert.equal(scriptFitsLimit({ provider: "template", versions: [script] }, 60).ok, true);
    assert.equal(scriptFitsLimit({ provider: "template", versions: [zh] }, 60).ok, true);
    assert.equal(new Set(script.scenes.map((scene) => scene.narration)).size, script.scenes.length);
    const last = script.scenes.at(-1)?.narration ?? "";
    assert.doesNotMatch(last, /launch-deck\.pptx|brief\.docx/i);
    assert.match(last, /March|price|Field notes|next step|clinics/i);
    for (const scene of script.scenes) assert.equal(sharesSourceWords(scene.narration, outline), true, scene.narration);
    for (const scene of zh.scenes) assert.ok([...scene.caption].length <= 16);
    assert.equal(sourceSentences(outline).some((line) => /cookie policy/i.test(line)), false);
  }
  const long = draftWithTemplate({
    sourceType: "url",
    language: "en",
    maxSeconds: 90,
    outline: {
      url: "https://studio.example/pro",
      title: "Studio Pro",
      description: "Studios still rebuild the same cut by hand. Studio Pro keeps the cut, the notes, and the export together. Editors finish a first pass before lunch. Producers see the status without asking. Clients comment on the same page. Trusted by 80 teams since 2019.",
      headings: ["Home", "Cookie policy", "Editors finish a first pass before lunch.", "Producers see the status without asking.", "Clients comment on the same page."],
    },
  });
  assert.equal(scriptFitsLimit({ provider: "template", versions: [long] }, 90).ok, true);
  assert.match(long.scenes.at(-1)?.narration ?? "", /studio\.example/);
});
