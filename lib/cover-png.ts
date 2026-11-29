import sharp from "sharp";
import {
  COVER_SIZES,
  coverBackground,
  coverLines,
  hexColor,
  type CoverAspect,
  type CoverLines,
} from "@/lib/cover";
import { captionFontFamily } from "@/lib/video-language";

export type CoverArtInput = {
  width: number;
  height: number;
  brand?: string | null;
  title?: string | null;
  headline?: string | null;
  url?: string | null;
  logo?: Buffer | null;
  /** Full-bleed artwork supplied by the customer. No extra text is drawn on it. */
  customImage?: Buffer | null;
  accent?: string | null;
};

export async function renderCoverPng(input: CoverArtInput) {
  if (input.customImage?.length) {
    const fitted = await sharp(input.customImage, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(input.width, input.height, { fit: "cover", position: "centre" })
      .png()
      .toBuffer();
    return fitted;
  }
  const lines = coverLines(input);
  const prepared = input.logo?.length ? await prepareCoverLogo(input.logo, input.width, input.height) : null;
  const accent = hexColor(input.accent) ?? (prepared ? await dominantColor(input.logo ?? prepared.bytes) : null);
  const portrait = input.height > input.width;
  const logoTop = prepared ? Math.round(input.height * (portrait ? 0.12 : 0.08)) : 0;
  const logoLeft = prepared ? Math.max(0, Math.round((input.width - prepared.width) / 2)) : 0;
  const brandTop = prepared
    ? logoTop + prepared.height + Math.round(input.height * 0.08)
    : Math.round(input.height * (portrait ? 0.42 : 0.46));
  const titleTop = lines.title ? brandTop + Math.round(input.height * (prepared ? 0.07 : 0.1)) : brandTop;
  const svg = coverSvg({
    width: input.width,
    height: input.height,
    lines,
    accent,
    brandTop,
    titleTop,
    domainTop: Math.round(input.height * 0.86),
    wordmarkSize: prepared ? (portrait ? 40 : 44) : portrait ? 78 : 92,
  });
  let image = sharp(Buffer.from(svg)).png();
  if (prepared) {
    const base = await image.toBuffer();
    image = sharp(base).composite([{ input: prepared.bytes, left: logoLeft, top: logoTop }]);
  }
  return image.png().toBuffer();
}

export async function renderCoverSet(input: Omit<CoverArtInput, "width" | "height"> & { aspects: CoverAspect[]; language: string }) {
  const pages: { format: CoverAspect | "thumbnail"; png: Buffer }[] = [];
  for (const aspect of input.aspects) {
    const size = COVER_SIZES[aspect];
    pages.push({
      format: aspect,
      png: await renderCoverPng({ ...input, width: size.width, height: size.height }),
    });
  }
  const thumb = COVER_SIZES.thumbnail;
  pages.push({
    format: "thumbnail",
    png: await renderCoverPng({ ...input, width: thumb.width, height: thumb.height }),
  });
  return pages;
}

export function coverSvg(input: {
  width: number;
  height: number;
  lines: CoverLines;
  accent: string | null;
  brandTop: number;
  titleTop: number;
  domainTop: number;
  wordmarkSize: number;
}) {
  const { width, height, lines } = input;
  const paint = coverBackground(input.accent);
  const portrait = height > width;
  const titleSize = portrait ? 40 : 46;
  const domainSize = portrait ? 28 : 32;
  const titleLines = wrapCover(lines.title, portrait ? 16 : 32).slice(0, 2);
  const title = titleLines
    .map((line, index) => {
      const y = input.titleTop + index * (titleSize + 14);
      return `<text x="${width / 2}" y="${y}" text-anchor="middle" fill="#f8fafc" font-family="${captionFontFamily}" font-size="${titleSize}">${xml(line)}</text>`;
    })
    .join("");
  const wordmark = lines.brand
    ? `<text x="${width / 2}" y="${input.brandTop}" text-anchor="middle" fill="#f8fafc" font-family="${captionFontFamily}" font-size="${input.wordmarkSize}" font-weight="700">${xml(lines.brand)}</text>`
    : "";
  const domain = lines.domain
    ? `<text x="${width / 2}" y="${input.domainTop}" text-anchor="middle" fill="#d6dee8" font-family="${captionFontFamily}" font-size="${domainSize}" letter-spacing="2">${xml(lines.domain)}</text>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="cover" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${paint.from}"/>
      <stop offset="1" stop-color="${paint.to}"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#cover)"/>
  <rect x="0" y="0" width="14" height="${height}" fill="${paint.accent}"/>
  ${wordmark}
  ${title}
  ${domain}
</svg>`;
}

export async function normalizeLogo(bytes: Buffer) {
  try {
    return await sharp(bytes, { density: 220, limitInputPixels: 40_000_000, failOn: "none" })
      .ensureAlpha()
      .png()
      .toBuffer();
  } catch {
    return null;
  }
}

export async function dominantColor(bytes: Buffer) {
  try {
    const { data, info } = await sharp(bytes, { failOn: "none" })
      .resize(32, 32, { fit: "inside" })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const buckets = new Map<string, { n: number; r: number; g: number; b: number }>();
    const step = info.channels;
    for (let index = 0; index + 2 < data.length; index += step) {
      const red = data[index] ?? 0;
      const green = data[index + 1] ?? 0;
      const blue = data[index + 2] ?? 0;
      const alpha = step > 3 ? (data[index + 3] ?? 255) : 255;
      if (alpha < 160) continue;
      const max = Math.max(red, green, blue);
      const min = Math.min(red, green, blue);
      if (max < 36 || min > 236 || max - min < 28) continue;
      const key = `${red >> 4},${green >> 4},${blue >> 4}`;
      const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
      bucket.n += 1;
      bucket.r += red;
      bucket.g += green;
      bucket.b += blue;
      buckets.set(key, bucket);
    }
    let best: { n: number; r: number; g: number; b: number } | null = null;
    for (const bucket of buckets.values()) {
      if (!best || bucket.n > best.n) best = bucket;
    }
    if (!best || best.n < 6) return null;
    const winner = best;
    const channel = (total: number) => Math.round(total / winner.n).toString(16).padStart(2, "0");
    return `#${channel(winner.r)}${channel(winner.g)}${channel(winner.b)}`;
  } catch {
    return null;
  }
}

export function coverPlate(frameWidth: number, frameHeight: number, logoWidth: number, logoHeight: number) {
  const pad = Math.max(16, Math.round(Math.min(frameWidth, frameHeight) * 0.02));
  const top = Math.round(frameHeight * (frameHeight > frameWidth ? 0.14 : 0.1));
  const plateWidth = logoWidth + pad * 2;
  const plateHeight = logoHeight + pad * 2;
  const left = Math.max(0, Math.round((frameWidth - plateWidth) / 2));
  return {
    top,
    left,
    width: plateWidth,
    height: plateHeight,
    logoLeft: left + pad,
    logoTop: top + pad,
  };
}

async function prepareCoverLogo(bytes: Buffer, frameWidth: number, frameHeight: number) {
  const source = await sharp(bytes, { density: 220, limitInputPixels: 40_000_000, failOn: "none" }).ensureAlpha().png().toBuffer();
  const trimmed = await sharp(source).trim({ threshold: 12 }).png().toBuffer().catch(() => source);
  const trimmedMeta = await sharp(trimmed).metadata();
  const usable = (trimmedMeta.width ?? 0) >= 8 && (trimmedMeta.height ?? 0) >= 8 ? trimmed : source;
  const maxWidth = Math.round(frameWidth * (frameHeight > frameWidth ? 0.42 : 0.26));
  const maxHeight = Math.round(frameHeight * (frameHeight > frameWidth ? 0.18 : 0.28));
  const resized = await sharp(usable)
    .resize({ width: maxWidth, height: maxHeight, fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const meta = await sharp(resized).metadata();
  const plate = coverPlate(frameWidth, frameHeight, meta.width ?? maxWidth, meta.height ?? maxHeight);
  const backing = await sharp(
    Buffer.from(
      `<svg width="${plate.width}" height="${plate.height}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="${Math.round(plate.height * 0.14)}" fill="#ffffff"/></svg>`,
    ),
  )
    .png()
    .toBuffer();
  const bytesOut = await sharp(backing)
    .composite([
      {
        input: resized,
        left: Math.max(0, Math.round((plate.width - (meta.width ?? maxWidth)) / 2)),
        top: Math.max(0, Math.round((plate.height - (meta.height ?? maxHeight)) / 2)),
      },
    ])
    .png()
    .toBuffer();
  const placed = await sharp(bytesOut).metadata();
  return { bytes: bytesOut, width: placed.width ?? plate.width, height: placed.height ?? plate.height };
}

function wrapCover(text: string, max: number) {
  const value = text.trim();
  if (!value) return [];
  if (value.length <= max) return [value];
  const words = value.split(" ");
  if (words.length === 1) return [value.slice(0, max)];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && next.length > max) {
      lines.push(current);
      current = word;
      if (lines.length === 2) break;
    } else {
      current = next;
    }
  }
  if (current && lines.length < 2) lines.push(current);
  return lines.slice(0, 2);
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
