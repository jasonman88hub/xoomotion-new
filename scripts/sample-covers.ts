import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { coverTemplates, type CoverTemplate } from "@/lib/cover";
import { dominantColor, renderCoverDetail, renderCoverPng } from "@/lib/cover-png";

const outDir = process.env.COVER_SAMPLE_DIR ?? "/opt/cursor/artifacts";

type Brand = {
  id: string;
  page: string;
  brand: string;
  title: string;
  accent: string;
  logo: Buffer;
};

async function main() {
  await mkdir(outDir, { recursive: true });
  const brands = await loadBrands();
  const sheets: { id: string; template: CoverTemplate; wide: Buffer; tall: Buffer }[] = [];
  for (const brand of brands) {
    const wide = await renderCoverDetail({
      width: 1920,
      height: 1080,
      brand: brand.brand,
      title: brand.title,
      url: brand.page,
      logo: brand.logo,
      accent: brand.accent,
    });
    const tall = await renderCoverDetail({
      width: 1080,
      height: 1920,
      brand: brand.brand,
      title: brand.title,
      url: brand.page,
      logo: brand.logo,
      accent: brand.accent,
    });
    const thumb = await renderCoverDetail({
      width: 1280,
      height: 720,
      brand: brand.brand,
      title: brand.title,
      url: brand.page,
      logo: brand.logo,
      accent: brand.accent,
    });
    await assertClear(wide, 1920, 1080, brand.id);
    await assertClear(tall, 1080, 1920, brand.id);
    await assertClear(thumb, 1280, 720, brand.id);
    await writeFile(path.join(outDir, `cover-${brand.id}-16x9.png`), wide.png);
    await writeFile(path.join(outDir, `cover-${brand.id}-9x16.png`), tall.png);
    await writeFile(path.join(outDir, `cover-${brand.id}-thumb.png`), thumb.png);
    sheets.push({ id: brand.id, template: wide.template, wide: wide.png, tall: tall.png });
    console.log(`${brand.id} ${wide.template} hero ${wide.heroSize}px`);
  }
  const templateRow: Buffer[] = [];
  const xooer = brands[0];
  if (!xooer) throw new Error("Missing first brand");
  for (const template of coverTemplates) {
    templateRow.push(
      await renderCoverPng({
        width: 1920,
        height: 1080,
        brand: xooer.brand,
        title: xooer.title,
        url: xooer.page,
        logo: xooer.logo,
        accent: xooer.accent,
        template,
      }),
    );
  }
  await writeFile(path.join(outDir, "cover-contact-sheet.png"), await contactSheet(sheets, templateRow));
  console.log(path.join(outDir, "cover-contact-sheet.png"));
}

async function loadBrands(): Promise<Brand[]> {
  const xooer = await fetchBuffer("https://www.xooer.com/images/logo/logo.png");
  const motion = await fetchBuffer("https://xoomotion.com/brand/og.png");
  const stripe = await stripeWordmark();
  const xiaomi = await fetchBuffer("https://i02.appmifile.com/111_operator_global/31/08/2026/ae311013b41b20d6f64e8515208749f9.png");
  return [
    {
      id: "xooer",
      page: "https://www.xooer.com/",
      brand: "XOOER",
      title: "XOOER | Cross-Border GEO for China and global AI",
      accent: (await dominantColor(xooer)) ?? "#172a89",
      logo: xooer,
    },
    {
      id: "xoomotion",
      page: "https://xoomotion.com/",
      brand: "XOOMOTION",
      title: "XOOMOTION | AI video for multilingual explainer videos",
      accent: "#1d4ed8",
      logo: motion,
    },
    {
      id: "stripe",
      page: "https://stripe.com/",
      brand: "Stripe",
      title: "Stripe | Financial infrastructure to grow your revenue",
      accent: "#635bff",
      logo: stripe,
    },
    {
      id: "xiaomi",
      page: "https://www.mi.com/",
      brand: "小米",
      title: "小米 | 为发烧而生",
      accent: "#ff6900",
      logo: xiaomi,
    },
  ];
}

async function stripeWordmark() {
  const html = await (await fetch("https://stripe.com/")).text();
  const match = html.match(/<svg[^>]*aria-label="Stripe logo"[\s\S]*?<\/svg>/);
  if (!match) throw new Error("Stripe wordmark was not on the page");
  const svg = match[0].replace(/var\(--hds-color-text-solid\)/g, "#635BFF").replace('fill="#031323"', 'fill="#635BFF"');
  return sharp(Buffer.from(svg), { density: 400 }).png().toBuffer();
}

async function fetchBuffer(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not fetch ${url}`);
  return Buffer.from(await response.arrayBuffer());
}

async function assertClear(
  detail: { png: Buffer; svg: string; slot: { x: number; y: number; width: number; height: number } | null; hero: string; heroSize: number; template: CoverTemplate },
  width: number,
  height: number,
  id: string,
) {
  const margin = Math.round(Math.min(width, height) * 0.05);
  const slot = detail.slot;
  if (slot && (slot.x < margin || slot.y < margin || slot.x + slot.width > width - margin || slot.y + slot.height > height - margin)) {
    throw new Error(`${id} logo is outside the safe area`);
  }
  if (detail.heroSize < 40) throw new Error(`${id} headline is too small`);
  const texts = [...detail.svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map((item) => item[1] ?? "").join("");
  const want = detail.hero.replace(/\s+/g, "");
  if (want && !texts.replace(/\s+/g, "").includes(want)) throw new Error(`${id} headline is clipped`);
  const { data, info } = await sharp(detail.png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const samples = [
    [0.1, 0.08],
    [0.9, 0.08],
    [0.9, 0.9],
  ];
  const lums = samples.map(([px, py]) => {
    const x = Math.round(width * (px ?? 0));
    const y = Math.round(height * (py ?? 0));
    const index = (y * info.width + x) * info.channels;
    return ((data[index] ?? 0) + (data[index + 1] ?? 0) + (data[index + 2] ?? 0)) / 3;
  });
  const lum = lums.reduce((sum, value) => sum + value, 0) / lums.length;
  if (lum < 185) throw new Error(`${id} field is too dark (${lum.toFixed(0)})`);
  const fills = [...detail.svg.matchAll(/<text\b[^>]*fill="(#[0-9a-fA-F]{6})"/g)].map((item) => item[1] ?? "");
  for (const fill of fills) {
    const ink = Number.parseInt(fill.slice(1, 3), 16) + Number.parseInt(fill.slice(3, 5), 16) + Number.parseInt(fill.slice(5, 7), 16);
    if (ink / 3 > 90) throw new Error(`${id} headline ink is too light (${fill})`);
  }
}

async function contactSheet(
  brands: { id: string; template: string; wide: Buffer; tall: Buffer }[],
  templates: Buffer[],
) {
  const width = 2200;
  const height = 1280;
  const layers: { input: Buffer; left: number; top: number }[] = [];
  for (const [index, brand] of brands.entries()) {
    const left = 24 + (index % 4) * 540;
    layers.push({ input: await sharp(brand.wide).resize(500, 281).png().toBuffer(), left, top: 48 });
    layers.push({ input: await sharp(brand.tall).resize(150, 267).png().toBuffer(), left: left + 175, top: 350 });
    layers.push({ input: await label(`${brand.id} · ${brand.template}`), left, top: 18 });
  }
  for (const [index, png] of templates.entries()) {
    layers.push({ input: await sharp(png).resize(500, 281).png().toBuffer(), left: 40 + index * 540, top: 960 });
  }
  return sharp({ create: { width, height, channels: 3, background: "#eef1f5" } })
    .composite(layers)
    .png()
    .toBuffer();
}

async function label(text: string) {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="500" height="24" xmlns="http://www.w3.org/2000/svg">
  <text x="0" y="18" fill="#1a1f28" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="16">${text}</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
