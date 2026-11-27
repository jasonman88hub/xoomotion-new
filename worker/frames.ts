import sharp from "sharp";
import { styleFramePng } from "@/lib/style-preview";
import type { NarrationStyle } from "@/lib/script/types";
import { captionFontFamily, textDirection } from "@/lib/video-language";
import { wrapCaption } from "@/worker/line-break";

export type Box = { x: number; y: number; width: number; height: number };
export type FrameSize = { width: number; height: number };

/** Centred caption plate. Equal side margins, and the bar sits above the corner logo. */
export async function captionOverlayPng(caption: string, width: number, height: number, lift = 0) {
  const margin = Math.round(width * 0.12);
  const maxBar = width - margin * 2;
  let fontSize = height > width ? 32 : 34;
  const shown = caption
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 2);
  const lines = shown.length > 0 ? shown : [""];
  const widest = Math.max(...lines.map(captionUnits), 1);
  while (fontSize > 18 && widest * fontSize + 80 > maxBar) fontSize -= 2;
  const natural = widest * fontSize + 80;
  const barWidth = Math.min(maxBar, Math.max(Math.round(width * 0.28), natural));
  const barX = Math.round((width - barWidth) / 2);
  const barHeight = 36 + lines.length * (fontSize + 16);
  const barTop = Math.max(0, height - barHeight - Math.round(lift) - Math.round(height * 0.03));
  const mid = Math.round(width / 2);
  const text = lines
    .map((line, index) => {
      const y = barTop + 28 + fontSize + index * (fontSize + 12);
      return `<text x="${mid}" y="${y}" text-anchor="middle" fill="#FFFFFF" font-family="${captionFontFamily}" font-size="${fontSize}">${xml(line)}</text>`;
    })
    .join("");
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="${barX}" y="${barTop}" width="${barWidth}" height="${barHeight}" rx="12" fill="#1E3A8A"/>
  ${text}
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

function captionUnits(text: string) {
  let units = 0;
  for (const char of text) units += /[A-Za-z0-9 .,'’]/.test(char) ? 0.58 : 1;
  return units;
}

export async function frameScene(input: {
  png: Buffer;
  caption: string;
  size: FrameSize;
  language?: string;
  style?: NarrationStyle;
  box?: Box | null;
  captionLift?: number;
  burnCaptions?: boolean;
}) {
  const framed = await styleFramePng(
    input.style ?? "professional",
    input.png,
    input.caption,
    input.size.width,
    input.size.height,
    input.captionLift ?? 0,
    input.burnCaptions !== false,
  );
  if (!input.box) return framed;
  const highlight = Buffer.from(
    `<svg width="${input.size.width}" height="${input.size.height}" xmlns="http://www.w3.org/2000/svg"><rect x="${input.box.x}" y="${input.box.y}" width="${input.box.width}" height="${input.box.height}" rx="12" fill="none" stroke="#2563eb" stroke-width="8"/></svg>`,
  );
  return sharp(framed).composite([{ input: highlight, top: 0, left: 0 }]).png().toBuffer();
}

export async function endCardPng(input: {
  size: FrameSize;
  headline: string;
  url: string;
  contact: string;
  logoText: string;
  language?: string;
  logoPng?: Buffer | null;
  accent?: string;
}) {
  const { width, height } = input.size;
  const accent = /^#[0-9a-fA-F]{6}$/.test(input.accent ?? "") ? input.accent : "#2563eb";
  const rtl = textDirection(input.language) === "rtl";
  const portrait = height > width;
  const segmented = /[\u0E00-\u0E7F\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(input.headline);
  const headlineLimit = portrait ? (segmented ? 12 : 22) : segmented ? 16 : 32;
  const headlineLines = wrapCaption(input.headline, headlineLimit, input.language).slice(0, 2);
  const headlineSize = portrait ? 56 : 72;
  const anchorX = rtl ? width - 96 : 96;
  const headline = headlineLines
    .map((line, index) => {
      const y = Math.round(height * 0.46) + index * (headlineSize + 8);
      return `<text ${textAnchor(rtl, anchorX)} y="${y}" fill="#f8fafc" font-family="${captionFontFamily}" font-size="${headlineSize}">${xml(line)}</text>`;
    })
    .join("");
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#07111f"/>
  <rect x="48" y="48" width="${width - 96}" height="${height - 96}" rx="28" fill="none" stroke="${accent}" stroke-width="4"/>
  <text x="96" y="${Math.round(height * 0.32)}" fill="#67e8f9" font-family="${captionFontFamily}" font-size="${portrait ? 24 : 28}" letter-spacing="4">${xml(input.logoText)}</text>
  ${headline}
  <text ${ltrAnchor(rtl, anchorX)} y="${Math.round(height * 0.68)}" fill="#f4efe6" font-family="${captionFontFamily}" font-size="${portrait ? 28 : 32}">${xml(input.url)}</text>
  <text ${ltrAnchor(rtl, anchorX)} y="${Math.round(height * 0.76)}" fill="#d9d0c2" font-family="${captionFontFamily}" font-size="${portrait ? 24 : 28}">${xml(input.contact)}</text>
</svg>`;
  let image = sharp(Buffer.from(svg)).png();
  if (input.logoPng) {
    const logo = await sharp(input.logoPng).resize(180, 180, { fit: "inside" }).png().toBuffer();
    image = sharp(await image.toBuffer()).composite([{ input: logo, top: 80, left: width - 280 }]);
  }
  return image.png().toBuffer();
}

/** Centered XOOMOTION mark on a clean field. The customer's badge stays on the scenes. */
export async function logoEndCardPng(size: FrameSize, logoPng: Buffer) {
  const { width, height } = size;
  const maxWidth = Math.round(width * 0.36);
  const maxHeight = Math.round(height * 0.36);
  const logo = await sharp(logoPng).resize(maxWidth, maxHeight, { fit: "inside" }).png().toBuffer();
  const meta = await sharp(logo).metadata();
  const logoWidth = meta.width ?? maxWidth;
  const logoHeight = meta.height ?? maxHeight;
  const wordSize = height > width ? 36 : 48;
  const left = Math.max(0, Math.round((width - logoWidth) / 2));
  const top = Math.max(0, Math.round((height - logoHeight) / 2) - Math.round(wordSize * 0.8));
  const word = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <text x="${Math.round(width / 2)}" y="${top + logoHeight + Math.round(wordSize * 1.35)}" text-anchor="middle" fill="#f8fafc" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="${wordSize}" letter-spacing="8">XOOMOTION</text>
</svg>`);
  const base = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#07111f"/>
</svg>`);
  return sharp(base).composite([{ input: logo, left, top }, { input: word, left: 0, top: 0 }]).png().toBuffer();
}

export async function madeWithPng(size: FrameSize) {
  const { width, height } = size;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#07111f"/>
  <text x="${width / 2}" y="${height / 2}" fill="#f8fafc" font-family="Noto Sans, DejaVu Sans, sans-serif" font-size="${height > width ? 42 : 48}" text-anchor="middle">Made with XOOMOTION</text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

function captionSvg(input: { width: number; height: number; caption: string; language?: string; box?: Box | null }) {
  const portrait = input.height > input.width;
  const fontSize = portrait ? 40 : 36;
  const lineHeight = fontSize + 12;
  const lines = wrapCaption(input.caption, portrait ? 16 : 40, input.language).slice(0, 3);
  const bar = Math.max(portrait ? Math.round(input.height * 0.16) : 140, 36 + lines.length * lineHeight);
  const rtl = textDirection(input.language) === "rtl";
  const anchorX = rtl ? input.width - 64 : 64;
  const text = lines
    .map((line, index) => {
      const y = input.height - bar + 70 + index * lineHeight;
      return `<text ${textAnchor(rtl, anchorX)} y="${y}" fill="#f4efe6" font-family="${captionFontFamily}" font-size="${fontSize}">${xml(line)}</text>`;
    })
    .join("");
  const highlight = input.box
    ? `<rect x="${clamp(input.box.x, 0, input.width)}" y="${clamp(input.box.y, 0, input.height)}" width="${clamp(input.box.width, 0, input.width)}" height="${clamp(input.box.height, 0, input.height)}" rx="12" fill="none" stroke="#2563eb" stroke-width="8"/>`
    : "";
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${input.width}" height="${input.height}" xmlns="http://www.w3.org/2000/svg">
  ${highlight}
  <rect x="0" y="${input.height - bar}" width="${input.width}" height="${bar}" fill="#07111f" fill-opacity="0.9"/>
  ${text}
</svg>`);
}

function textAnchor(rtl: boolean, x: number) {
  if (!rtl) return `x="${x}" text-anchor="start"`;
  return `x="${x}" text-anchor="end" direction="rtl" unicode-bidi="embed"`;
}

function ltrAnchor(rtl: boolean, x: number) {
  if (!rtl) return `x="${x}" text-anchor="start"`;
  return `x="${x}" text-anchor="end" direction="ltr"`;
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
