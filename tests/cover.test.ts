import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import JSZip from "jszip";
import sharp from "sharp";
import {
  COVER_HOLD_SEC,
  COVER_SIZES,
  brandWord,
  coverDomain,
  coverFileName,
  coverLines,
  coverPalette,
  coverTemplates,
  hslFromHex,
  logoTier,
  pickCoverTemplate,
  pickLogoHint,
  scrubCoverText,
  writeCoverMeta,
  type LogoHint,
} from "@/lib/cover";
import { coverSvg, dominantColor, renderCoverDetail, renderCoverPng, renderCoverSet, wrapCover } from "@/lib/cover-png";
import { imageTargets, logoFromPptx, resolveZipPath } from "@/lib/document-logo";
import { durationWindow } from "@/lib/delivery-qa";
import { explainerTune } from "@/lib/explainer-tune";
import { sceneAudioStarts } from "@/lib/script/caption-sync";
import { playbackSeconds } from "@/lib/script/fit-timing";
import { concatCrossfade, encodeCoverMotion, encodeHold, probeDuration } from "@/worker/encode";
import { run } from "@/worker/exec";

const hints = {
  icon: { rel: "icon", href: "https://cdn.example/favicon.ico", sizes: "32x32" },
  apple: { rel: "apple-touch-icon", href: "https://cdn.example/apple-touch-icon.png", sizes: "180x180" },
  og: { rel: "og:image", href: "https://cdn.example/og.jpg", sizes: "" },
  header: { rel: "header", href: "https://cdn.example/brand/logo.png", sizes: "" },
} satisfies Record<string, LogoHint>;

test("a logo is chosen from the page, and a missing logo falls back to a wordmark", () => {
  assert.equal(pickLogoHint([hints.icon, hints.og, hints.apple, hints.header])?.href, hints.header.href);
  assert.equal(pickLogoHint([hints.icon, hints.og, hints.apple])?.href, hints.apple.href);
  assert.equal(pickLogoHint([hints.og, hints.icon])?.href, hints.icon.href);
  assert.equal(pickLogoHint([hints.og])?.href, hints.og.href);
  assert.equal(pickLogoHint([]), null);
  assert.equal(pickLogoHint([{ rel: "icon", href: "/favicon.ico", sizes: "32x32" }]), null);
  assert.equal(brandWord("XOOER | Cross-border visibility"), "XOOER");
  assert.equal(brandWord("XOOBAY"), "XOOBAY");
  const fallback = coverLines({ title: "XOOBAY | Global wholesale", url: "https://www.xoobay.com/shop" });
  assert.equal(fallback.brand, "XOOBAY");
  assert.equal(fallback.domain, "xoobay.com");
  assert.equal(fallback.title, "Global wholesale");
});

test("cover text drops prices and every other number", () => {
  assert.equal(scrubCoverText("Save $9.90 in 14 days"), "Save in days");
  assert.equal(coverDomain("https://www.xooer.com/pricing"), "xooer.com");
  assert.equal(coverDomain("notes.docx"), "");
  assert.equal(coverDomain("https://10.0.0.8/"), "");
  const lines = coverLines({
    brand: "XOOER",
    title: "Plans from $24.90 and 10 channels",
    url: "https://www.xooer.com/",
  });
  const svg = coverSvg({
    width: 1920,
    height: 1080,
    lines,
    accent: "#0f766e",
    template: "cinematic-light",
  });
  const texts = [...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map((match) => match[1] ?? "");
  assert.ok(texts.some((text) => text.includes("XOOER")));
  assert.ok(texts.some((text) => text.includes("Plans from and channels")));
  for (const text of texts) assert.doesNotMatch(text, /\d/);
  assert.equal(texts.join(" ").includes("24"), false);
  assert.equal(texts.join(" ").includes("xooer.com"), false);
});

test("a slide logo is read from the first slide package", async () => {
  const mark = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#0f766e" } }).png().toBuffer();
  const banner = await sharp({ create: { width: 800, height: 200, channels: 3, background: "#111111" } }).png().toBuffer();
  const zip = new JSZip();
  zip.file(
    "ppt/slides/_rels/slide1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/banner.png"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.png"/>
</Relationships>`,
  );
  zip.file("ppt/media/banner.png", banner);
  zip.file("ppt/media/logo.png", mark);
  const rels = "ppt/slides/_rels/slide1.xml.rels";
  assert.deepEqual(imageTargets(await zip.file(rels)!.async("text")), ["../media/banner.png", "../media/logo.png"]);
  assert.equal(resolveZipPath(rels, "../media/logo.png"), "ppt/media/logo.png");
  const found = await logoFromPptx(await zip.generateAsync({ type: "nodebuffer" }));
  assert.ok(found);
  const meta = await sharp(found).metadata();
  assert.equal(meta.width, 64);
  assert.equal(meta.height, 64);
  const color = await dominantColor(found);
  assert.equal(color, "#0f766e");
});

test("a template follows the brand colour, and a weak logo becomes a wordmark", () => {
  assert.equal(pickCoverTemplate({ accent: "#635bff", logoMinSide: 180, logoAspect: 1 }), "glass-light");
  assert.equal(pickCoverTemplate({ accent: "#e11d48", logoMinSide: 200, logoAspect: 1.2 }), "editorial-light");
  assert.equal(pickCoverTemplate({ accent: "#f8fafc", logoMinSide: 0, logoAspect: 1 }), "corporate");
  assert.equal(pickCoverTemplate({ accent: "#123a73", logoMinSide: 400, logoAspect: 3.4 }), "cinematic-light");
  assert.equal(pickCoverTemplate({ accent: null, logoMinSide: 0 }), "cinematic-light");
  assert.equal(logoTier(24), "wordmark");
  assert.equal(logoTier(48), "small");
  assert.equal(logoTier(180), "hero");
  assert.deepEqual(coverTemplates, ["cinematic-light", "editorial-light", "glass-light", "corporate"]);
  for (const accent of ["#172a89", "#635bff", "#ff6900", "#f8fafc"]) {
    const paint = coverPalette(accent);
    assert.ok(hslFromHex(paint.onLight).l < 0.32, `${accent} ink ${paint.onLight}`);
    assert.ok(hslFromHex(paint.paper).l > 0.9, `${accent} field ${paint.paper}`);
  }
  const chinese = coverLines({ brand: "XOOER", title: "让品牌成为答案", url: "https://www.xooer.com/" });
  const svg = coverSvg({ width: 1080, height: 1920, lines: chinese, accent: "#1d4ed8", template: "editorial-light" });
  assert.match(svg, /id="cover-editorial-light"/);
  assert.match(svg, /Noto Sans CJK SC/);
  assert.match(svg, /让品牌成为答案/);
  assert.equal([...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].some((match) => (match[1] ?? "").trim().length === 1), false);
  assert.deepEqual(wrapCover("让品牌成为答案", 6).length > 0, true);
  for (const template of coverTemplates) {
    const markup = coverSvg({ width: 1920, height: 1080, lines: chinese, accent: "#1d4ed8", template });
    const texts = [...markup.matchAll(/<text\b[^>]*fill="(#[0-9a-fA-F]{6})"[^>]*>([^<]*)<\/text>/g)];
    assert.ok(texts.length > 0, template);
    for (const match of texts) {
      assert.ok(hslFromHex(match[1] ?? "").l < 0.35, `${template} text ${match[1]}`);
      assert.doesNotMatch(match[2] ?? "", /\d/);
    }
    assert.equal(markup.includes("#070b12"), false);
    assert.equal(markup.includes("#0c1222"), false);
  }
});

test("a cover exists for each delivered aspect and the thumbnail", async () => {
  const logo = await sharp({
    create: { width: 120, height: 120, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      {
        input: await sharp({ create: { width: 72, height: 72, channels: 4, background: { r: 220, g: 38, b: 38, alpha: 1 } } }).png().toBuffer(),
        left: 24,
        top: 24,
      },
    ])
    .png()
    .toBuffer();
  const pages = await renderCoverSet({
    aspects: ["16:9", "9:16"],
    language: "en",
    brand: "XOOER",
    title: "See how a brand gets recommended",
    url: "https://www.xooer.com/",
    logo,
    accent: "#0f766e",
  });
  assert.deepEqual(
    pages.map((page) => page.format),
    ["16:9", "9:16", "thumbnail"],
  );
  for (const page of pages) {
    const size = COVER_SIZES[page.format];
    const meta = await sharp(page.png).metadata();
    assert.equal(meta.width, size.width);
    assert.equal(meta.height, size.height);
    assert.equal(coverFileName(page.format, "en").includes(".."), false);
  }
  const wordmark = await renderCoverPng({
    width: COVER_SIZES["16:9"].width,
    height: COVER_SIZES["16:9"].height,
    brand: "XOOBAY",
    title: "Factory goods, shipped worldwide",
    url: "https://www.xoobay.com/",
  });
  const wordMeta = await sharp(wordmark).metadata();
  assert.equal(wordMeta.width, 1920);
  assert.equal(wordMeta.height, 1080);
  const withLogo = pages.find((page) => page.format === "16:9")!.png;
  assert.equal(pages[0]?.template, "cinematic-light");
  const corner = await sharp(withLogo).extract({ left: 48, top: 48, width: 24, height: 24 }).stats();
  const field = corner.channels.slice(0, 3).reduce((sum, channel) => sum + channel.mean, 0) / 3;
  assert.ok(field > 190, `field luminance ${field}`);
  const logoRed = await countChannel(withLogo, (red, green, blue) => red > 180 && green < 90 && blue < 90);
  const plainRed = await countChannel(wordmark, (red, green, blue) => red > 180 && green < 90 && blue < 90);
  assert.ok(logoRed > plainRed + 400, `logo pixels ${logoRed} vs wordmark ${plainRed}`);
  const edge = await countChannel(withLogo, (red, green, blue, x, y, width, height) => {
    const near = x < width * 0.04 || y < height * 0.04 || x > width * 0.96 || y > height * 0.96;
    return near && red > 180 && green < 90 && blue < 90;
  });
  assert.equal(edge, 0);
  const kept = writeCoverMeta(JSON.stringify({ pages: ["jobs/1/page-1.png"], professional: "jobs/1/professional.png" }), {
    sourceLogo: "jobs/1/source-logo.png",
  });
  const parsed = JSON.parse(kept) as { pages: string[]; sourceLogo: string };
  assert.deepEqual(parsed.pages, ["jobs/1/page-1.png"]);
  assert.equal(parsed.sourceLogo, "jobs/1/source-logo.png");

  const thumb = pages.find((page) => page.format === "thumbnail")!.png;
  assert.equal((await sharp(thumb).metadata()).width, 1280);
  const tiny = await sharp({ create: { width: 20, height: 20, channels: 4, background: { r: 220, g: 20, b: 20, alpha: 1 } } }).png().toBuffer();
  const fallback = await renderCoverPng({
    width: 640,
    height: 360,
    brand: "XOOER",
    title: "A short line",
    logo: tiny,
    accent: "#123a73",
  });
  const tinyRed = await countChannel(fallback, (red, green, blue) => red > 180 && green < 80 && blue < 80);
  assert.equal(tinyRed, 0);

  const lightMark = await sharp({
    create: { width: 120, height: 120, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      {
        input: await sharp({ create: { width: 72, height: 72, channels: 4, background: { r: 248, g: 248, b: 248, alpha: 1 } } }).png().toBuffer(),
        left: 24,
        top: 24,
      },
    ])
    .png()
    .toBuffer();
  const plated = await renderCoverPng({
    width: 640,
    height: 360,
    brand: "North",
    title: "A light mark stays on a bright field",
    logo: lightMark,
    accent: "#635bff",
  });
  const platePixels = await countChannel(plated, (red, green, blue) => red > 40 && red < 90 && green < 70 && blue > 90);
  const darkLogo = await renderCoverPng({
    width: 640,
    height: 360,
    brand: "North",
    title: "A light mark stays on a bright field",
    logo,
    accent: "#635bff",
  });
  const darkPlate = await countChannel(darkLogo, (red, green, blue) => red > 40 && red < 90 && green < 70 && blue > 90);
  assert.ok(platePixels > darkPlate + 200, `light mark plate ${platePixels} vs dark mark ${darkPlate}`);
  const platedCorner = await sharp(plated).extract({ left: 12, top: 12, width: 16, height: 16 }).stats();
  const platedField = platedCorner.channels.slice(0, 3).reduce((sum, channel) => sum + channel.mean, 0) / 3;
  assert.ok(platedField > 190, `plated field ${platedField}`);

  const big = await sharp({
    create: { width: 200, height: 200, channels: 4, background: { r: 15, g: 40, b: 120, alpha: 1 } },
  })
    .png()
    .toBuffer();
  const tall = await renderCoverDetail({
    width: 1080,
    height: 1920,
    brand: "XOOER",
    title: "答案",
    accent: "#123a73",
    logo: big,
  });
  assert.ok(tall.heroSize >= 120, `portrait headline ${tall.heroSize}`);
  assert.ok(tall.slot && tall.slot.height >= 560, `portrait logo ${tall.slot?.height}`);
  assert.ok(tall.slot && tall.slot.x >= 48 && tall.slot.x + tall.slot.width <= 1080 - 48);
  assert.equal(tall.svg.includes("xooer.com"), false);
});

test("the opening frame is the cover and subtitles start after it", async () => {
  assert.equal(explainerTune.openCardSec, COVER_HOLD_SEC);
  assert.equal(explainerTune.loudnessLufs, -14);
  const starts = sceneAudioStarts(explainerTune.openCardSec, explainerTune.transitionSec, [4.2, 5.1]);
  assert.equal(starts[0], COVER_HOLD_SEC - explainerTune.transitionSec);
  const shifted = { start: (starts[0] ?? 0) + 0.2, end: (starts[0] ?? 0) + 1.4 };
  assert.equal(Math.round(shifted.start * 10) / 10, 0.8);
  assert.ok(shifted.end > shifted.start);

  const pack = durationWindow("pack1");
  const seconds = playbackSeconds(54, 6, explainerTune.scenePauseSec, explainerTune.transitionSec);
  assert.ok(seconds >= pack.floorSec && seconds <= pack.capSec, `pack1 cut ${seconds}`);
  const long = durationWindow("pack6");
  const longSeconds = playbackSeconds(84, 8, explainerTune.scenePauseSec, explainerTune.transitionSec);
  assert.ok(longSeconds >= long.floorSec && longSeconds <= long.capSec, `pack6 cut ${longSeconds}`);
  assert.equal(
    playbackSeconds(0, 1, 0, 0),
    explainerTune.openCardSec + explainerTune.endCardSec + explainerTune.logoEndCardSec,
  );

  const dir = await mkdtemp(path.join(os.tmpdir(), "cover-open-"));
  try {
    const cover = path.join(dir, "cover.png");
    const scene = path.join(dir, "scene.png");
    await writeFile(cover, await sharp({ create: { width: 320, height: 180, channels: 3, background: "#ff0000" } }).png().toBuffer());
    await writeFile(scene, await sharp({ create: { width: 320, height: 180, channels: 3, background: "#0000ff" } }).png().toBuffer());
    const coverClip = path.join(dir, "cover.mp4");
    const sceneClip = path.join(dir, "scene.mp4");
    const full = path.join(dir, "full.mp4");
    await encodeHold({ imagePath: cover, outputPath: coverClip, width: 320, height: 180, seconds: COVER_HOLD_SEC });
    await encodeHold({ imagePath: scene, outputPath: sceneClip, width: 320, height: 180, seconds: 1 });
    await concatCrossfade([coverClip, sceneClip], full, explainerTune.transitionSec);
    const duration = await probeDuration(full);
    assert.ok(duration > 1.3 && duration < 2.1, `opening duration ${duration}`);
    const frame = path.join(dir, "frame.png");
    await run("ffmpeg", ["-y", "-ss", "0.04", "-i", full, "-frames:v", "1", frame]);
    const stats = await sharp(frame).stats();
    assert.ok(stats.channels[0]!.mean > stats.channels[2]!.mean + 40, "opening frame is the cover");
    const later = path.join(dir, "later.png");
    await run("ffmpeg", ["-y", "-ss", "1.35", "-i", full, "-frames:v", "1", later]);
    const after = await sharp(later).stats();
    assert.ok(after.channels[2]!.mean > after.channels[0]!.mean, "the picture after the cover is the scene");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the cover motion stays one second", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "cover-motion-"));
  try {
    const image = path.join(dir, "cover.png");
    await writeFile(
      image,
      await sharp({
        create: { width: 320, height: 180, channels: 3, background: "#123a73" },
      })
        .composite([
          {
            input: await sharp({ create: { width: 40, height: 180, channels: 3, background: "#f8fafc" } }).png().toBuffer(),
            left: 0,
            top: 0,
          },
        ])
        .png()
        .toBuffer(),
    );
    const clip = path.join(dir, "cover.mp4");
    await encodeCoverMotion({ imagePath: image, outputPath: clip, width: 320, height: 180, seconds: COVER_HOLD_SEC });
    const duration = await probeDuration(clip);
    assert.ok(duration > 0.9 && duration < 1.2, `cover motion ${duration}`);
    const early = path.join(dir, "early.png");
    const late = path.join(dir, "late.png");
    await run("ffmpeg", ["-y", "-ss", "0.02", "-i", clip, "-frames:v", "1", early]);
    await run("ffmpeg", ["-y", "-ss", "0.85", "-i", clip, "-frames:v", "1", late]);
    const earlyBytes = await sharp(early).raw().toBuffer();
    const lateBytes = await sharp(late).raw().toBuffer();
    assert.equal(earlyBytes.equals(lateBytes), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

async function countChannel(
  bytes: Buffer,
  match: (red: number, green: number, blue: number, x: number, y: number, width: number, height: number) => boolean,
) {
  const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let count = 0;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const index = (y * info.width + x) * info.channels;
      if (match(data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0, x, y, info.width, info.height)) count += 1;
    }
  }
  return count;
}

