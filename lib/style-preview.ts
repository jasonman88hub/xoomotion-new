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
  const graded =
    style === "friendly"
      ? sharp(plate).modulate({ brightness: 1.06, saturation: 1.2 })
      : style === "storytelling"
        ? sharp(plate).modulate({ brightness: 0.7, saturation: 0.75 })
        : sharp(plate).modulate({ brightness: 0.9, saturation: 0.8 });
  const png = await graded.png().toBuffer();
  const overlay = Buffer.from(frameSvg(style, oneLine(caption)));
  return sharp(png).composite([{ input: overlay, top: 0, left: 0 }]).png().toBuffer();
}

function oneLine(caption: string) {
  const value = caption.replace(/\s+/g, " ").trim();
  if (value.length <= 42) return value;
  return `${value.slice(0, 41).trim()}…`;
}

function frameSvg(style: NarrationStyle, caption: string) {
  const text = xml(caption);
  if (style === "friendly") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="520" width="${WIDTH}" height="200" fill="#F8FAFC"/>
  <rect x="48" y="556" width="820" height="120" rx="28" fill="#ffffff" stroke="#BFDBFE" stroke-width="2"/>
  <rect x="48" y="556" width="12" height="120" rx="6" fill="#06B6D4"/>
  <text x="88" y="606" fill="#0891B2" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="18" letter-spacing="3">FRIENDLY</text>
  <text x="88" y="648" fill="#0F172A" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="32">${text}</text>
</svg>`;
  }
  if (style === "storytelling") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${WIDTH}" height="78" fill="#020617"/>
  <rect x="0" y="560" width="${WIDTH}" height="160" fill="#020617"/>
  <text x="72" y="618" fill="#67E8F9" font-family="Noto Serif CJK SC, DejaVu Serif, serif" font-size="42">“</text>
  <text x="110" y="640" fill="#F8FAFC" font-family="Noto Serif CJK SC, DejaVu Serif, serif" font-size="32">${text}</text>
  <text x="110" y="684" fill="#94A3B8" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="16" letter-spacing="4">STORYTELLING</text>
</svg>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="${WIDTH}" height="8" fill="#2563EB"/>
  <rect x="0" y="580" width="${WIDTH}" height="140" fill="#1E3A8A"/>
  <text x="56" y="628" fill="#93C5FD" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="16" letter-spacing="4">PROFESSIONAL</text>
  <text x="56" y="674" fill="#FFFFFF" font-family="Noto Sans CJK SC, DejaVu Sans, sans-serif" font-size="34">${text}</text>
</svg>`;
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
