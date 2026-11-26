import assert from "node:assert/strict";
import { test } from "node:test";
import { estimateNarrationSeconds, estimateScriptSeconds } from "@/lib/duration";
import { buildBeatPlan, ensureClose, sourceCoverage } from "@/lib/script/beats";
import { claimGrounded, cleanUnsupported, lintNarration, normalizeNarration } from "@/lib/script/narration-lint";
import { brandName, classifyCopy } from "@/lib/script/copy-type";
import { scriptRevisionNotes } from "@/lib/script/openai";
import { draftWithTemplate } from "@/lib/script/template";
import { draftStoredScript } from "@/lib/script/provider";
import { outlineFromHtml } from "@/lib/script/outline";
import type { PageOutline } from "@/lib/script/types";

const product: PageOutline = {
  url: "https://www.acme.example/product",
  title: "Acme | Team workspace",
  description: "Features, pricing, and a way to get started. Integrations and an FAQ sit beside the book a demo button.",
  headings: [
    "Teams still rebuild the same product page by hand every single week.",
    "Acme keeps the brief, the pages, and the review together in one workspace.",
    "Features include a shared draft, a comment thread, and a one click export.",
    "Pricing starts with a free workspace for the first two editors on a team.",
    "Get started in one afternoon, with no install on the team laptop at all.",
    "Integrations cover the drive, the calendar, and the chat the team already uses.",
    "The FAQ shows how a new editor joins an existing shared workspace today.",
    "Trusted by 80 product teams since 2019, with the same shared review page.",
    "Book a demo when the team is ready to move the whole review across.",
    "A second reviewer can mark a line without leaving the shared draft page.",
    "The export keeps the comments, the version, and the file name in one pack.",
    "Editors finish the first pass before lunch instead of rebuilding it later.",
    "Producers see the status of every page without asking the editor again.",
    "Clients comment on the same page, so the thread never leaves the workspace.",
    "The workspace stores the brief next to the pages the team is reviewing.",
    "Nothing in the review is emailed as a loose file once the team moves over.",
  ],
};

const marketplace: PageOutline = {
  url: "https://www.xoobay.example/",
  title: "XOOBAY | Global wholesale marketplace",
  description: "Shop now for factory prices. Shipping and returns are spelled out, and new arrivals land every week.",
  headings: [
    "XOOBAY is a wholesale marketplace for factory direct goods shipped worldwide.",
    "Shop now across home, tools, and apparel without leaving the same product grid.",
    "Add to cart from a supplier page, then check out with the cards already shown.",
    "Shipping times and returns are written on the product page before you pay.",
    "New arrivals sit beside the categories a buyer opens from the top of the shop.",
    "A seller lists a product once, and the marketplace shows it to every shopper.",
    "Factory prices stay on the product card next to the supplier name.",
    "Buyers can filter by category, then open a product, then place the order.",
    "The cart keeps the supplier, the quantity, and the shipping promise together.",
    "Returns follow the window stated on the product, and only that window.",
  ],
};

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

const report: PageOutline = {
  url: "work-report.pdf",
  title: "Work report",
  description: "Executive summary of the survey findings. Year-over-year figures stay as printed in the report.",
  headings: [
    "Six in ten teams now work across three time zones, the survey found.",
    "The executive summary leads with that finding and the sample of 400 teams.",
    "Findings: 61 percent split the week across three zones, up from 44 percent.",
    "Year-over-year, the share of teams with no shared hour grew by 9 percent.",
    "The report covers 400 teams in 12 countries during the last full year.",
    "A second finding: meetings booked outside local hours rose to 28 percent.",
    "Key insights keep the 28 percent next to the teams that lost a focus block.",
    "The white paper does not round the 28 percent or extend it past the sample.",
    "Readers who want the tables can open the full report on the same site.",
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

test("copy types follow the source, with the pitch and product tie breaks", async () => {
  assert.equal(classifyCopy(product).primary, "product");
  assert.equal(classifyCopy(marketplace).primary, "marketplace");
  const deck = classifyCopy(pitch);
  assert.equal(deck.primary, "pitch");
  assert.equal(deck.secondary, "report");
  assert.equal(classifyCopy(report).primary, "report");
  assert.equal(classifyCopy(howto).primary, "tutorial");
  const thin = classifyCopy({
    url: "https://example.com",
    title: "Notes",
    description: "A short page.",
    headings: ["Notes"],
  });
  assert.equal(thin.primary, "overview");
  assert.equal(thin.secondary, undefined);

  const withStory = classifyCopy({
    ...product,
    description: `${product.description} Our mission and why we exist sit in the founder note.`,
  });
  assert.equal(withStory.primary, "product");
  assert.equal(withStory.secondary, "brand-story");
});

test("fallback scripts hook, turn, and close without file names, meta, or duplicate lines", async () => {
  for (const outline of [marketplace, pitch, howto]) {
    const stored = await draftStoredScript({
      sourceType: outline.url.startsWith("http") ? "url" : "upload",
      languages: ["en"],
      outline,
      style: "professional",
      maxSeconds: 60,
    });
    const script = stored.versions[0];
    assert.ok(script);
    const lines = script.scenes.map((scene) => scene.narration);
    const joined = lines.join(" ");
    assert.equal(stored.copyType, classifyCopy(outline).primary);
    assert.ok(stored.coreMessage && !stored.coreMessage.includes(":"));
    assert.equal(lines.some((line) => line.includes(stored.coreMessage ?? "___")), false);
    assert.doesNotMatch(joined, /\.(pptx|docx|pdf|ppt|doc|txt)\b/i);
    assert.doesNotMatch(joined, /\b(invented|fixture|source says)\b/i);
    assert.equal(new Set(lines.map((line) => line.toLowerCase())).size, lines.length);
    const first = lines[0] ?? "";
    assert.ok(estimateNarrationSeconds(first) <= 5, first);
    const headings = [outline.title, ...outline.headings].map((heading) => heading.replace(/[.!?。]+$/g, "").trim().toLowerCase());
    assert.equal(headings.includes(first.replace(/[.!?。]+$/g, "").trim().toLowerCase()), false, first);
    const brand = brandName(outline);
    const last = lines.at(-1) ?? "";
    if (outline.url.startsWith("http")) {
      assert.match(last, new RegExp(outline.title.split("|")[0]?.trim() ?? outline.title, "i"));
    } else if (brand) {
      assert.match(last, new RegExp(brand, "i"));
    } else {
      assert.doesNotMatch(last, /seed deck|setup guide|seed-deck|setup\.docx/i);
    }
    const coverage = sourceCoverage({
      sourceType: outline.url.startsWith("http") ? "url" : "upload",
      language: "en",
      outline,
      style: "professional",
      maxSeconds: 60,
    });
    if (coverage.thin && estimateScriptSeconds(stored) < 45) assert.match(stored.warning ?? "", /thin/);
    if (!coverage.thin) assert.doesNotMatch(stored.warning ?? "", /source is thin/);
    for (const scene of script.scenes.slice(0, -1)) {
      assert.equal((scene.narration.match(/[.!?]/g) ?? []).length, 1, scene.narration);
    }
  }
  const direct = draftWithTemplate({ sourceType: "upload", language: "en", outline: pitch, style: "professional", maxSeconds: 60 });
  assert.doesNotMatch(direct.scenes.map((scene) => scene.narration).join(" "), /seed-deck\.pptx/i);
  assert.doesNotMatch(direct.scenes.map((scene) => scene.narration).join(" "), /in context|就背景来说/i);
});

test("the core message uses the brand and stays grammatical", () => {
  const xooer = classifyCopy({
    url: "https://www.xooer.com/",
    title: "XOOER | Cross-Border GEO Platform for China & Global AI",
    siteName: "XOOER",
    description: "XOOER is a cross-border GEO platform. Measure and improve how your brand is recommended by ChatGPT.",
    headings: ["Be the Brand AI Recommends — Not Your Competitor"],
  });
  assert.equal(brandName({
    url: "https://www.xooer.com/",
    title: "XOOER | Cross-Border GEO Platform for China & Global AI",
    siteName: "XOOER",
    description: "",
    headings: [],
  }), "XOOER");
  assert.equal(xooer.coreMessage, "XOOER is a cross-border GEO platform.");
  assert.doesNotMatch(xooer.coreMessage, /lets you a\b/i);
  const chinese = classifyCopy({
    url: "https://www.xooer.com/zh-CN",
    title: "XOOER 数尔 | 跨境 GEO 平台",
    siteName: "XOOER",
    description: "XOOER（数尔）是跨境 GEO 平台：衡量并提升品牌在 ChatGPT 中被推荐的情况。",
    headings: ["让 AI 主动推荐你的品牌"],
  });
  assert.equal(chinese.coreMessage, "XOOER（数尔）是跨境 GEO 平台.");
  assert.doesNotMatch(chinese.coreMessage, /is about/i);

  const deck = {
    url: "seed-deck.pptx",
    title: "Problem",
    description: "Small clinics lose a full day each week to paperwork.",
    headings: ["Problem", "The problem is the pile of forms that never reach the patient record.", "42 percent of visits still start on paper."],
  };
  assert.equal(brandName(deck), "");
  const pitchCopy = classifyCopy(deck);
  assert.doesNotMatch(pitchCopy.coreMessage, /Seed deck/);
  assert.match(pitchCopy.coreMessage, /paperwork/);
  assert.doesNotMatch(pitchCopy.coreMessage, /^Problem\b/);
  assert.doesNotMatch(pitchCopy.coreMessage, /lets you a\b/i);
});

test("a short or generic model draft asks for another pass", () => {
  const outline = {
    url: "https://www.xooer.com/",
    title: "XOOER",
    description: "42 percent of answers skip the brand.",
    headings: ["Be the brand AI recommends"],
  };
  const notes = scriptRevisionNotes(
    { sourceType: "url", language: "en", outline, style: "professional", maxSeconds: 60 },
    {
      title: "XOOER",
      language: "en",
      scenes: [
        { id: "scene-1", narration: "In today's digital landscape, visibility matters.", caption: "Visibility", zoom: true },
        { id: "scene-2", narration: "XOOER measures recommendations.", caption: "XOOER", zoom: true },
      ],
      endCard: { headline: "XOOER", url: outline.url, contact: "hello@xoomotion.com", logoText: "XOOMOTION" },
    },
    20,
  );
  assert.match(notes.join(" "), /short by/);
  assert.match(notes.join(" "), /generic/i);
  assert.match(notes.join(" "), /xooer\.com/);
  assert.match(notes.join(" "), /42/);
});

test("a free-report call to action is not a research report, and the close names the domain", () => {
  const offer = classifyCopy({
    url: "https://www.xooer.com/",
    title: "XOOER | GEO",
    description: "Get my free report. Features, pricing, and a way to get started. Regular optimization reports include a PDF.",
    headings: [
      "XOOER is a cross-border GEO platform.",
      "35% Share of Model. 25% Ranking. 20% Sentiment.",
      "Be the brand AI recommends",
    ],
  });
  assert.equal(offer.primary, "product");
  assert.notEqual(offer.secondary, "report");
  const rewritten = ensureClose(
    {
      title: "XOOER",
      language: "en",
      scenes: [{ id: "close", narration: "Discover XOOER at xooer.com.", caption: "XOOER", zoom: false }],
      endCard: { headline: "XOOER", url: "https://www.xooer.com/", contact: "hello@xoomotion.com", logoText: "XOOMOTION" },
    },
    { url: "https://www.xooer.com/", title: "XOOER", description: "XOOER is a cross-border GEO platform.", headings: [] },
  );
  assert.equal(rewritten.scenes.length, 1);
  assert.match(rewritten.scenes[0]?.narration ?? "", /xooer dot com/);
  const domainOnly = ensureClose(
    {
      title: "XOOER",
      language: "en",
      scenes: [{ id: "close", narration: "Discover more at xooer.com.", caption: "XOOER", zoom: false }],
      endCard: { headline: "XOOER", url: "https://www.xooer.com/", contact: "hello@xoomotion.com", logoText: "XOOMOTION" },
    },
    { url: "https://www.xooer.com/", title: "XOOER", siteName: "XOOER", description: "XOOER is a cross-border GEO platform.", headings: [] },
  );
  assert.match(domainOnly.scenes.at(-1)?.narration ?? "", /\bXOOER\b/);
  assert.match(domainOnly.scenes.at(-1)?.narration ?? "", /xooer dot com/);
  const closed = ensureClose(
    {
      title: "XOOER",
      language: "en",
      scenes: [{ id: "reveal", narration: "XOOER is a cross-border GEO platform.", caption: "XOOER", zoom: true }],
      endCard: { headline: "XOOER", url: "https://www.xooer.com/", contact: "hello@xoomotion.com", logoText: "XOOMOTION" },
    },
    { url: "https://www.xooer.com/", title: "XOOER", description: "XOOER is a cross-border GEO platform.", headings: [] },
  );
  assert.match(closed.scenes.at(-1)?.narration ?? "", /XOOER/);
  assert.match(closed.scenes.at(-1)?.narration ?? "", /xooer dot com/);
  const pitchCoverage = sourceCoverage({
    sourceType: "upload",
    language: "zh-CN",
    maxSeconds: 60,
    style: "professional",
    outline: pitch,
  });
  assert.equal(pitchCoverage.thin, true);
  assert.match(pitchCoverage.reason, /under 60s/);
  const howtoCoverage = sourceCoverage({
    sourceType: "upload",
    language: "en",
    maxSeconds: 60,
    style: "professional",
    outline: howto,
  });
  assert.equal(howtoCoverage.thin, false);
  const bare = ensureClose(
    {
      title: "Seed deck",
      language: "en",
      scenes: [{ id: "ask", narration: "Seed deck.", caption: "Seed deck", zoom: false }],
      endCard: { headline: "Seed deck", url: "seed-deck.pptx", contact: "hello@xoomotion.com", logoText: "XOOMOTION" },
    },
    pitch,
  );
  assert.doesNotMatch(bare.scenes.at(-1)?.narration ?? "", /seed deck/i);
  assert.match(bare.scenes.at(-1)?.narration ?? "", /seed round|screen|paperwork/i);
  const plan = buildBeatPlan({
    sourceType: "upload",
    language: "en",
    maxSeconds: 60,
    style: "professional",
    outline: {
      url: "seed-deck.pptx",
      title: "Problem",
      description: "Small clinics lose a full day each week to paperwork. 42 percent of visits still start on paper.",
      headings: ["The ask is a seed round."],
    },
  });
  const traction = plan.find((beat) => beat.id === "traction" || beat.id === "problem");
  assert.ok(traction);
  assert.equal(traction?.unit, "words");
  assert.ok((traction?.budget ?? 0) >= 8);
});

test("repeated lines and clichés are rejected, and one recap may echo the core message", () => {
  const repeated = lintNarration([
    "Many small clinics lose a full day each week to paperwork.",
    "In context, many small clinics lose a full day each week to paperwork.",
    "The ask is a seed round for the next region.",
  ]);
  assert.ok(repeated.duplicates.length > 0);
  const prefixed = lintNarration(["就背景来说，诊所每周损失一天。", "一个屏幕放下表单和下一步。"]);
  assert.ok(prefixed.duplicates.some((note) => note.includes("就背景来说")));
  const cliche = lintNarration(["In today's digital age, search is fading."]);
  assert.ok(cliche.cliches.length > 0);
  const vague = lintNarration(["帮助品牌优先解决问题，提升推荐率。"]);
  assert.ok(vague.cliches.length > 0);
  const invented = lintNarration(
    ["You can build the site instantly.", "Brands moved in 14 or 30 days.", "市场空间巨大，深知实际需求。"],
    "",
    "40 clinics are on the pilot. In 14 days a brand reached the top 3.",
  );
  assert.ok(invented.fidelity.some((note) => /instantly/.test(note)));
  assert.ok(invented.fidelity.some((note) => /14 or 30/.test(note)));
  assert.ok(invented.fidelity.some((note) => /市场空间巨大/.test(note)));
  const longLine = "AI answers are taking over and have been tested across ten major platforms in this one crowded sentence.";
  assert.ok(lintNarration([longLine]).clarity.length > 0);
  const cleaned = cleanUnsupported(
    ["团队打造了病历系统，深知一线需求。", "Brands moved in 14 or 30 days."],
    "The team built the record system. In 14 days a brand reached the top 3.",
  );
  assert.ok(cleaned.dropped.some((item) => item.includes("深知")));
  assert.equal(cleaned.lines.some((line) => /14 or 30/.test(line)), false);
  assert.ok(cleaned.lines.some((line) => /\b14\b/.test(line)));
  const source = "14 天，从 AI 世界查无此人到全国前三。15 天，从 AI 世界查无此人到周浦口碑第一。15 天拿下本地 AI 搜索推荐首位。";
  const blended = lintNarration(["有品牌 15 天拿下本地口碑第一。", "三大区域改了规定，现在正是关键时机。", "团队具备丰富的行业经验。"], "", source);
  assert.ok(blended.fidelity.some((note) => note.includes("本地口碑第一")));
  assert.ok(blended.fidelity.some((note) => note.includes("关键时机")));
  assert.ok(blended.fidelity.some((note) => note.includes("行业经验")));
  const stripped = cleanUnsupported(["有品牌 14 天到全国前三，15 天拿下本地口碑第一。"], source);
  assert.equal(stripped.lines.some((line) => line.includes("本地口碑第一")), false);
  assert.ok(stripped.lines.some((line) => line.includes("全国前三")));
  assert.equal(normalizeNarration("你的品牌总是被忽略？。"), "你的品牌总是被忽略？");
  assert.equal(normalizeNarration("了解XOOER"), "了解 XOOER");
  assert.equal(claimGrounded("15天拿下本地口碑第一", "15天拿下本地AI搜索推荐首位", source), false);
  assert.equal(claimGrounded("14天到全国前三", "14天，从AI世界查无此人到全国前三", source), true);
  const insight = cleanUnsupported(["团队维护病历系统，深谙行业需求。"], "The team maintains the record system.");
  assert.equal(insight.lines.some((line) => line.includes("深谙")), false);
  const crowded = cleanUnsupported(
    ["Traditional SEO focused on search rankings, but now answers dominate and have been tested across ten major platforms."],
    "Traditional SEO focused on search rankings. Answers are tested across ten major platforms.",
  );
  assert.equal(crowded.lines.some((line) => /^but /i.test(line) || /^have been/i.test(line)), false);
  assert.ok(crowded.lines[0]?.includes("Traditional SEO"));
  const restated = lintNarration([
    "By the end of this guide, you will publish your first workspace on your own.",
    "Step two invites editors using the email already on the account, so only registered emails can be added.",
    "You will see a prompt to enter editor emails, and only those linked to accounts will receive invitations.",
    "Now you can publish your first workspace yourself.",
  ]);
  assert.ok(restated.duplicates.some((note) => /close restates|same fact/.test(note)));
  const asked = cleanUnsupported(
    ["三个地区更新了规定，我们正寻求种子轮融资。", "表单仍未进入档案。", "我们希望通过种子轮融资进入下一个区域。"],
    "三个地区更新了规定。我们正寻求种子轮融资。",
  );
  assert.equal(asked.lines.filter((line) => line.includes("种子轮")).length, 1);
  assert.match(asked.lines.at(-1) ?? "", /种子轮/);
  const offer = "Get a free audit. No credit card required. The AI Site Builder creates GEO-native websites.";
  const bundled = lintNarration(["With a free audit, no credit card, the AI Site Builder creates GEO-native websites."], "", offer);
  assert.ok(bundled.fidelity.some((note) => /free/i.test(note)));
  const splitOffer = cleanUnsupported(["With a free audit, no credit card, the AI Site Builder creates GEO-native websites."], offer);
  assert.equal(splitOffer.lines.some((line) => /free/i.test(line) && /builder/i.test(line)), false);
  assert.ok(splitOffer.lines.some((line) => /builder/i.test(line)));
  const joined = cleanUnsupported(
    ["14 天内。", "品牌从 AI 世界查无此人跃升全国前三。", "Both are required to proceed."],
    "14 天，从 AI 世界查无此人到全国前三。",
  );
  assert.equal(joined.lines.some((line) => line === "14 天内。" || /^Both are required/i.test(line)), false);
  const spin = lintNarration(
    ["Turn on the review page, streamlining collaboration.", "品牌能否被推荐，取决于优先解决哪些问题。"],
    "",
    "Turn on the review page so comments appear next to the draft. 品牌在 AI 中被推荐。",
  );
  assert.ok(spin.fidelity.some((note) => /streamlin|取决于|does not map/.test(note)));
  const spelled = cleanUnsupported(["Brands moved in fourteen days."], "In 14 days a brand reached the top 3.");
  assert.ok(spelled.lines.some((line) => /\b14\b/.test(line)));
  assert.equal(spelled.lines.some((line) => /fourteen/.test(line)), false);
  const recap = lintNarration(
    ["Small clinics lose a full day each week to paperwork they still do by hand.", "The ask is a seed round to bring the screen to the next region."],
    "Small clinics lose a full day each week to paperwork.",
  );
  assert.equal(recap.duplicates.length, 0);
});

test("a website capture keeps the section copy and drops cookie chrome", () => {
  const html = `<!doctype html><html><head>
<title>Acme</title>
<meta name="description" content="A workspace for reviews.">
<meta property="og:description" content="Reviews that stay on the page.">
</head><body>
<nav><a>Home</a><a>Features</a><a>Pricing</a></nav>
<h1>Acme</h1>
<h2>Shared drafts</h2>
<p>Editors comment on the same page instead of emailing files around the team.</p>
<footer><a>Cookie policy</a><p>All rights reserved</p><a>Contact the team</a></footer>
</body></html>`;
  const outline = outlineFromHtml(html, "https://acme.example");
  assert.equal(outline.headings.includes("Cookie policy"), false);
  assert.match(outline.capture?.join(" ") ?? "", /Editors comment on the same page/);
  assert.match(outline.capture?.join(" ") ?? "", /Features/);
  assert.equal((outline.capture ?? []).some((line) => /cookie policy/i.test(line)), false);
});
