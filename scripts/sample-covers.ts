import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { coverTemplates, type CoverTemplate } from "@/lib/cover";
import { dominantColor, renderCoverPng, renderCoverSet } from "@/lib/cover-png";

const outDir = process.env.COVER_SAMPLE_DIR ?? "/opt/cursor/artifacts";

const brands = [
  {
    id: "xooer",
    page: "https://www.xooer.com/",
    logo: "https://www.xooer.com/images/logo/logo.png",
    brand: "XOOER",
    title: "XOOER | Cross-Border GEO for China and global AI",
  },
  {
    id: "xoomotion",
    page: "https://xoomotion.com/",
    logo: "https://xoomotion.com/brand/og.png",
    brand: "XOOMOTION",
    title: "XOOMOTION | AI video for multilingual explainer videos",
  },
  {
    id: "stripe",
    page: "https://stripe.com/",
    logo: "https://images.stripeassets.com/fzn2n1nzq965/4vVgZi0ZMoEzOhkcv7EVwK/8cce6fdcf2733b2ec8e99548908847ed/favicon.png?w=180&h=180",
    brand: "Stripe",
    title: "Stripe | Financial infrastructure to grow your revenue",
  },
] as const;

async function main() {
  await mkdir(outDir, { recursive: true });
  const sheets: { id: string; template: CoverTemplate; wide: Buffer; tall: Buffer }[] = [];
  for (const brand of brands) {
    const logo = Buffer.from(await (await fetch(brand.logo)).arrayBuffer());
    const accent = await dominantColor(logo);
    const set = await renderCoverSet({
      aspects: ["16:9", "9:16"],
      language: "en",
      brand: brand.brand,
      title: brand.title,
      url: brand.page,
      logo,
      accent,
    });
    const wide = set.find((page) => page.format === "16:9");
    const tall = set.find((page) => page.format === "9:16");
    const thumb = set.find((page) => page.format === "thumbnail");
    if (!wide || !tall || !thumb) throw new Error(`Missing cover for ${brand.id}`);
    await writeFile(path.join(outDir, `cover-${brand.id}-16x9.png`), wide.png);
    await writeFile(path.join(outDir, `cover-${brand.id}-9x16.png`), tall.png);
    await writeFile(path.join(outDir, `cover-${brand.id}-thumb.png`), thumb.png);
    sheets.push({ id: brand.id, template: wide.template, wide: wide.png, tall: tall.png });
    console.log(`${brand.id} ${wide.template} ${accent ?? "default"}`);
  }
  const templateRow: Buffer[] = [];
  const xooer = Buffer.from(await (await fetch(brands[0].logo)).arrayBuffer());
  const xooerAccent = await dominantColor(xooer);
  for (const template of coverTemplates) {
    templateRow.push(
      await renderCoverPng({
        width: 1920,
        height: 1080,
        brand: "XOOER",
        title: brands[0].title,
        url: brands[0].page,
        logo: xooer,
        accent: xooerAccent,
        template,
      }),
    );
  }
  await writeFile(path.join(outDir, "cover-contact-sheet.png"), await contactSheet(sheets, templateRow));
  console.log(path.join(outDir, "cover-contact-sheet.png"));
}

async function contactSheet(
  brands: { id: string; template: string; wide: Buffer; tall: Buffer }[],
  templates: Buffer[],
) {
  const width = 2100;
  const wideW = 640;
  const wideH = 360;
  const tallW = 200;
  const tallH = 356;
  const height = 1180;
  const base = sharp({
    create: { width, height, channels: 3, background: "#0b1220" },
  });
  const layers: { input: Buffer; left: number; top: number }[] = [];
  for (const [index, brand] of brands.entries()) {
    const left = 40 + index * 690;
    layers.push({
      input: await sharp(brand.wide).resize(wideW, wideH).png().toBuffer(),
      left,
      top: 70,
    });
    layers.push({
      input: await sharp(brand.tall).resize(tallW, tallH).png().toBuffer(),
      left: left + 220,
      top: 460,
    });
    layers.push({
      input: await label(`${brand.id} · ${brand.template}`),
      left,
      top: 36,
    });
  }
  for (const [index, png] of templates.entries()) {
    layers.push({
      input: await sharp(png).resize(480, 270).png().toBuffer(),
      left: 40 + index * 510,
      top: 860,
    });
  }
  return base.composite(layers).png().toBuffer();
}

async function label(text: string) {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="640" height="28" xmlns="http://www.w3.org/2000/svg">
  <text x="0" y="20" fill="#d6dee8" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="18">${text}</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
