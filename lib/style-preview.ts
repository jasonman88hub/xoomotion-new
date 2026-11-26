import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { NarrationStyle } from "@/lib/script/types";

const WIDTH = 1280;
const HEIGHT = 720;

export function previewFileName(style: NarrationStyle) {
  return `preview-${style}.png`;
}

export async function loadPreviewBase() {
  try {
    const file = path.join(process.cwd(), "public/demos/northline-16x9.jpg");
    const bytes = await readFile(file);
    return sharp(bytes).resize(WIDTH, HEIGHT, { fit: "cover", position: "attention" }).png().toBuffer();
  } catch {
    return sharp({
      create: { width: WIDTH, height: HEIGHT, channels: 3, background: "#1E3A8A" },
    })
      .png()
      .toBuffer();
  }
}

export async function renderStylePreview(style: NarrationStyle, caption: string, base?: Buffer) {
  const plate = base ?? (await loadPreviewBase());
  const graded = sharp(plate).modulate(styleGrade(style));
  const png = await graded.png().toBuffer();
  const overlay = Buffer.from(frameSvg(style, oneLine(caption)));
  return sharp(png).composite([{ input: overlay, top: 0, left: 0 }]).png().toBuffer();
}

function oneLine(caption: string) {
  const value = caption.replace(/\s+/g, " ").trim();
  if (value.length <= 42) return value;
  return `${value.slice(0, 41).trim()}…`;
}

export function styleGrade(style: NarrationStyle) {
  if (style === "friendly") return { brightness: 1.06, saturation: 1.2 };
  if (style === "storytelling") return { brightness: 0.7, saturation: 0.75 };
  return { brightness: 0.9, saturation: 0.8 };
}

export async function styleFramePng(
  style: NarrationStyle,
  png: Buffer,
  caption: string,
  width: number,
  height: number,
  captionLift = 0,
) {
  const plate = await sharp(png).resize(width, height, { fit: "cover", position: "attention" }).modulate(styleGrade(style)).png().toBuffer();
  const overlay = Buffer.from(frameSvg(style, oneLine(caption), width, height, captionLift));
  return sharp(plate).composite([{ input: overlay, top: 0, left: 0 }]).png().toBuffer();
}

function frameSvg(style: NarrationStyle, caption: string, width = WIDTH, height = HEIGHT, captionLift = 0) {
  const text = xml(caption);
  const sx = (value: number) => Math.round((value * width) / WIDTH);
  const sy = (value: number) => Math.max(0, Math.round((value * height) / HEIGHT) - captionLift);
  const font = (value: number) => Math.max(14, sy(value));
  if (style === "friendly") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="${sy(520)}" width="${width}" height="${sy(200)}" fill="#F8FAFC"/>
  <rect x="${sx(48)}" y="${sy(556)}" width="${sx(820)}" height="${sy(120)}" rx="${sy(28)}" fill="#ffffff" stroke="#BFDBFE" stroke-width="2"/>
  <rect x="${sx(48)}" y="${sy(556)}" width="${sx(12)}" height="${sy(120)}" rx="${sy(6)}" fill="#06B6D4"/>
  <text x="${sx(88)}" y="${sy(606)}" fill="#0891B2" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="${font(18)}" letter-spacing="3">FRIENDLY</text>
  <text x="${sx(88)}" y="${sy(648)}" fill="#0F172A" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="${font(32)}">${text}</text>
</svg>`;
  }
  if (style === "storytelling") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${sy(78)}" fill="#020617"/>
  <rect x="0" y="${sy(560)}" width="${width}" height="${sy(160)}" fill="#020617"/>
  <text x="${sx(72)}" y="${sy(618)}" fill="#67E8F9" font-family="Noto Serif CJK SC, DejaVu Serif, serif" font-size="${font(42)}">“</text>
  <text x="${sx(110)}" y="${sy(640)}" fill="#F8FAFC" font-family="Noto Serif CJK SC, DejaVu Serif, serif" font-size="${font(32)}">${text}</text>
  <text x="${sx(110)}" y="${sy(684)}" fill="#94A3B8" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="${font(16)}" letter-spacing="4">STORYTELLING</text>
</svg>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${width}" height="${Math.max(4, sy(8))}" fill="#2563EB"/>
  <rect x="0" y="${sy(580)}" width="${width}" height="${sy(140)}" fill="#1E3A8A"/>
  <text x="${sx(56)}" y="${sy(628)}" fill="#93C5FD" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="${font(16)}" letter-spacing="4">PROFESSIONAL</text>
  <text x="${sx(56)}" y="${sy(674)}" fill="#FFFFFF" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="${font(34)}">${text}</text>
</svg>`;
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
