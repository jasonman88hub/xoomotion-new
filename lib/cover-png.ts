import sharp from "sharp";
import {
  COVER_SIZES,
  coverLines,
  coverPalette,
  hexColor,
  isCoverTemplate,
  logoTier,
  pickCoverTemplate,
  type CoverAspect,
  type CoverLines,
  type CoverTemplate,
} from "@/lib/cover";
import { stageCover } from "@/lib/cover-stage";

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
  template?: CoverTemplate | null;
};

type PreparedLogo = {
  bytes: Buffer;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  sourceMin: number;
};

type LogoSlot = { x: number; y: number; width: number; height: number };

export type CoverDetail = {
  png: Buffer;
  svg: string;
  template: CoverTemplate;
  slot: LogoSlot | null;
  hero: string;
  tag: string;
  heroSize: number;
};

export async function renderCoverPng(input: CoverArtInput) {
  return (await renderCoverDetail(input)).png;
}

export async function renderCoverDetail(input: CoverArtInput): Promise<CoverDetail> {
  if (input.customImage?.length) {
    const png = await sharp(input.customImage, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(input.width, input.height, { fit: "cover", position: "centre" })
      .png()
      .toBuffer();
    return { png, svg: "", template: "cinematic-light", slot: null, hero: "", tag: "", heroSize: 0 };
  }
  const built = await buildCover(input);
  const layers: { input: Buffer; left: number; top: number }[] = [{ input: await grain(input.width, input.height), left: 0, top: 0 }];
  if (built.logo && built.slot) layers.push({ input: built.logo.bytes, left: built.slot.x, top: built.slot.y });
  layers.push({ input: Buffer.from(built.textSvg), left: 0, top: 0 });
  const png = await sharp(Buffer.from(built.svg)).composite(layers).png().toBuffer();
  return {
    png,
    svg: built.svg + built.textSvg,
    template: built.template,
    slot: built.slot,
    hero: built.hero,
    tag: built.tag,
    heroSize: built.heroSize,
  };
}

export async function renderCoverSet(
  input: Omit<CoverArtInput, "width" | "height"> & { aspects: CoverAspect[]; language: string },
) {
  const probe = await measureLogo(input.logo ?? null);
  const accent = hexColor(input.accent ?? null) ?? (probe ? await dominantColor(probe.bytes) : null);
  const template =
    input.template && isCoverTemplate(input.template)
      ? input.template
      : pickCoverTemplate({
          accent,
          logoMinSide: probe?.sourceMin ?? 0,
          logoAspect: probe ? probe.sourceWidth / Math.max(1, probe.sourceHeight) : 1,
        });
  const pages: { format: CoverAspect | "thumbnail"; png: Buffer; template: CoverTemplate }[] = [];
  for (const aspect of input.aspects) {
    const size = COVER_SIZES[aspect];
    pages.push({
      format: aspect,
      template,
      png: await renderCoverPng({ ...input, ...size, accent, template }),
    });
  }
  const thumb = COVER_SIZES.thumbnail;
  pages.push({
    format: "thumbnail",
    template,
    png: await renderCoverPng({ ...input, width: thumb.width, height: thumb.height, accent, template }),
  });
  return pages;
}

/** SVG for tests. The same markup is rasterised into the PNG. */
export function coverSvg(input: {
  width: number;
  height: number;
  lines: CoverLines;
  accent: string | null;
  template?: CoverTemplate;
}) {
  const template = input.template ?? "cinematic-light";
  const drawn = stageCover({
    width: input.width,
    height: input.height,
    lines: input.lines,
    palette: coverPalette(input.accent),
    template,
    logo: null,
  });
  return drawn.svg + drawn.textSvg;
}

async function buildCover(input: CoverArtInput) {
  const lines = coverLines(input);
  const measured = await measureLogo(input.logo ?? null);
  const accent = hexColor(input.accent ?? null) ?? (measured ? await dominantColor(measured.bytes) : null);
  const template =
    input.template && isCoverTemplate(input.template)
      ? input.template
      : pickCoverTemplate({
          accent,
          logoMinSide: measured?.sourceMin ?? 0,
          logoAspect: measured ? measured.sourceWidth / Math.max(1, measured.sourceHeight) : 1,
        });
  const palette = coverPalette(accent);
  const logo = measured ? await sizeLogo(measured, input.width, input.height, template, palette.plate) : null;
  const drawn = stageCover({
    width: input.width,
    height: input.height,
    lines,
    palette,
    template,
    logo: logo ? { width: logo.width, height: logo.height } : null,
  });
  return { ...drawn, logo, template };
}

async function grain(width: number, height: number) {
  const pixels = width * height;
  const raw = Buffer.alloc(pixels * 4);
  let seed = 20261130;
  for (let index = 0; index < pixels; index += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const tone = 150 + (seed % 50);
    const offset = index * 4;
    raw[offset] = tone;
    raw[offset + 1] = tone;
    raw[offset + 2] = tone;
    raw[offset + 3] = 10;
  }
  return sharp(raw, { raw: { width, height, channels: 4 } }).png().toBuffer();
}


export function wrapCover(text: string, maxUnits: number) {
  const value = text.trim();
  if (!value) return [];
  const limit = Math.max(4, maxUnits);
  if (cjk(value) && !value.includes(" ")) {
    const lines: string[] = [];
    for (let index = 0; index < value.length && lines.length < 2; index += limit) lines.push(value.slice(index, index + limit));
    return lines;
  }
  const words = value.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  const units = (line: string) => [...line].reduce((sum, char) => sum + (cjk(char) ? 1 : 0.58), 0);
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && units(next) > limit) {
      lines.push(current);
      current = word;
      if (lines.length === 2) return lines;
    } else current = next;
  }
  if (current && lines.length < 2) lines.push(current);
  return lines;
}

function cjk(text: string) {
  return /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(text);
}

async function measureLogo(bytes: Buffer | null): Promise<PreparedLogo | null> {
  if (!bytes?.length) return null;
  try {
    const knocked = await knockOutBackdrop(bytes);
    const source = await sharp(knocked, { density: 220, limitInputPixels: 40_000_000, failOn: "none" }).ensureAlpha().png().toBuffer();
    const trimmed = await sharp(source).trim({ threshold: 12 }).png().toBuffer().catch(() => source);
    const meta = await sharp(trimmed).metadata();
    const sourceWidth = meta.width ?? 0;
    const sourceHeight = meta.height ?? 0;
    const sourceMin = Math.min(sourceWidth, sourceHeight);
    if (logoTier(sourceMin) === "wordmark" || sourceWidth < 8 || sourceHeight < 8) return null;
    return { bytes: trimmed, width: sourceWidth, height: sourceHeight, sourceWidth, sourceHeight, sourceMin };
  } catch {
    return null;
  }
}

async function sizeLogo(
  measured: PreparedLogo,
  frameWidth: number,
  frameHeight: number,
  template: CoverTemplate,
  plate: string,
): Promise<PreparedLogo | null> {
  const tier = logoTier(measured.sourceMin);
  if (tier === "wordmark") return null;
  const portrait = frameHeight > frameWidth;
  const box = logoFrame(template, frameWidth, frameHeight, portrait, tier);
  const scale = Math.min(box.maxWidth / measured.sourceWidth, box.maxHeight / measured.sourceHeight, box.cap);
  let width = Math.max(1, Math.round(measured.sourceWidth * scale));
  let height = Math.max(1, Math.round(measured.sourceHeight * scale));
  const probe = await sharp(measured.bytes).resize({ width, height, fit: "inside" }).png().toBuffer();
  const light = await isLightMark(probe);
  if (light) {
    const pad = Math.round(Math.min(width, height) * 0.16);
    const fitted = Math.min(1, box.maxWidth / (width + pad * 2), box.maxHeight / (height + pad * 2));
    if (fitted < 1) {
      width = Math.max(1, Math.round(width * fitted));
      height = Math.max(1, Math.round(height * fitted));
    }
  }
  const resized = await sharp(measured.bytes).resize({ width, height, fit: "inside" }).png().toBuffer();
  const platePad = light ? Math.round(Math.min(width, height) * 0.16) : 0;
  const bytesOut = platePad ? await plateLogo(resized, width, height, platePad, plate) : resized;
  const placed = await sharp(bytesOut).metadata();
  return {
    bytes: bytesOut,
    width: placed.width ?? width,
    height: placed.height ?? height,
    sourceWidth: measured.sourceWidth,
    sourceHeight: measured.sourceHeight,
    sourceMin: measured.sourceMin,
  };
}

function logoFrame(template: CoverTemplate, frameWidth: number, frameHeight: number, portrait: boolean, tier: "hero" | "small") {
  const margin = Math.round(Math.min(frameWidth, frameHeight) * (portrait ? 0.06 : 0.08));
  const maxWidth = Math.max(32, frameWidth - margin * 2);
  const maxHeight = Math.round(frameHeight * (portrait ? 0.32 : 0.22));
  const cap = portrait ? (tier === "small" ? 3.2 : 4.8) : tier === "small" ? 2 : 3;
  switch (template) {
    case "cinematic-light":
    case "editorial-light":
    case "glass-light":
    case "corporate":
      return { maxWidth, maxHeight, cap };
    default: {
      const unexpected: never = template;
      throw new Error(`Unknown cover template ${unexpected}`);
    }
  }
}

async function plateLogo(logo: Buffer, width: number, height: number, pad: number, fill: string) {
  const plateW = width + pad * 2;
  const plateH = height + pad * 2;
  const radius = Math.round(Math.min(plateW, plateH) * 0.16);
  const backing = await sharp(
    Buffer.from(
      `<svg width="${plateW}" height="${plateH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="${radius}" fill="${fill}"/></svg>`,
    ),
  )
    .png()
    .toBuffer();
  return sharp(backing)
    .composite([{ input: logo, left: pad, top: pad }])
    .png()
    .toBuffer();
}

async function knockOutBackdrop(bytes: Buffer) {
  const { data, info } = await sharp(bytes, { failOn: "none" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (!info.width || !info.height || info.channels < 4) return bytes;
  const pixel = (x: number, y: number) => {
    const index = (y * info.width + x) * info.channels;
    return [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0];
  };
  const corners = [pixel(0, 0), pixel(info.width - 1, 0), pixel(0, info.height - 1), pixel(info.width - 1, info.height - 1)];
  const average = corners.reduce((sum, item) => [sum[0] + item[0], sum[1] + item[1], sum[2] + item[2]], [0, 0, 0]);
  const light = (average[0] + average[1] + average[2]) / (3 * 4);
  const mode = light < 28 ? "dark" : light > 236 ? "light" : null;
  if (!mode) return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).png().toBuffer();
  const out = Buffer.from(data);
  for (let index = 0; index < out.length; index += info.channels) {
    const red = out[index] ?? 0;
    const green = out[index + 1] ?? 0;
    const blue = out[index + 2] ?? 0;
    const lum = (red + green + blue) / 3;
    const spread = Math.max(red, green, blue) - Math.min(red, green, blue);
    if (mode === "dark" && lum < 34 && spread < 22) out[index + 3] = 0;
    if (mode === "light" && lum > 240 && spread < 14) out[index + 3] = 0;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: info.channels } }).png().toBuffer();
}

/** A white or very light mark has no dark variant, so it sits on a brand-colour plate. The field stays light. */
async function isLightMark(bytes: Buffer) {
  const { data, info } = await sharp(bytes).ensureAlpha().resize(24, 24, { fit: "inside" }).raw().toBuffer({ resolveWithObject: true });
  let sum = 0;
  let count = 0;
  for (let index = 0; index + 3 < data.length; index += info.channels) {
    if ((data[index + 3] ?? 0) < 140) continue;
    sum += ((data[index] ?? 0) + (data[index + 1] ?? 0) + (data[index + 2] ?? 0)) / 3;
    count += 1;
  }
  return count > 0 && sum / count >= 200;
}

export async function normalizeLogo(bytes: Buffer) {
  try {
    return await sharp(bytes, { density: 220, limitInputPixels: 40_000_000, failOn: "none" }).ensureAlpha().png().toBuffer();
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
      const sat = max - min;
      const lum = (red + green + blue) / 3;
      if (max < 40 || sat < 36) continue;
      if (lum > 205 && sat < 100) continue;
      const key = `${red >> 4},${green >> 4},${blue >> 4}`;
      const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
      bucket.n += sat;
      bucket.r += red * sat;
      bucket.g += green * sat;
      bucket.b += blue * sat;
      buckets.set(key, bucket);
    }
    let best: { n: number; r: number; g: number; b: number } | null = null;
    for (const bucket of buckets.values()) {
      if (!best || bucket.n > best.n) best = bucket;
    }
    if (!best || best.n < 6) return null;
    const winner = best;
    const channel = (total: number) => Math.round(total / Math.max(1, winner.n)).toString(16).padStart(2, "0");
    return `#${channel(winner.r)}${channel(winner.g)}${channel(winner.b)}`;
  } catch {
    return null;
  }
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
