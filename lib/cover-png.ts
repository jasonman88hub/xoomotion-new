import sharp from "sharp";
import {
  COVER_SIZES,
  coverLines,
  coverPalette,
  hexColor,
  hslFromHex,
  isCoverTemplate,
  logoTier,
  pickCoverTemplate,
  type CoverAspect,
  type CoverLines,
  type CoverPalette,
  type CoverTemplate,
} from "@/lib/cover";

const SANS =
  "Noto Sans Display, Noto Sans, Noto Sans CJK SC, Noto Sans CJK TC, WenQuanYi Micro Hei, Droid Sans Fallback, DejaVu Sans, sans-serif";
const SERIF =
  "Noto Serif, Noto Serif CJK SC, Noto Sans CJK SC, WenQuanYi Micro Hei, Droid Sans Fallback, DejaVu Serif, serif";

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

export async function renderCoverPng(input: CoverArtInput) {
  if (input.customImage?.length) {
    return sharp(input.customImage, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(input.width, input.height, { fit: "cover", position: "centre" })
      .png()
      .toBuffer();
  }
  const built = await buildCover(input);
  let image = sharp(Buffer.from(built.svg)).png();
  if (built.logo && built.slot) {
    const layers: { input: Buffer; left: number; top: number }[] = [];
    if (built.template === "cinematic" || built.template === "glass") {
      const shadow = await logoShadow(built.logo.bytes);
      layers.push({
        input: shadow,
        left: Math.max(0, built.slot.x - 28),
        top: Math.max(0, built.slot.y - 18),
      });
    }
    layers.push({ input: built.logo.bytes, left: built.slot.x, top: built.slot.y });
    image = sharp(await image.toBuffer()).composite(layers);
  }
  return image.png().toBuffer();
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
  const template = input.template ?? "cinematic";
  return layoutCover({
    width: input.width,
    height: input.height,
    lines: input.lines,
    palette: coverPalette(input.accent),
    template,
    logo: null,
  }).svg;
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
  const logo = measured ? await sizeLogo(measured, input.width, input.height, template) : null;
  const drawn = layoutCover({
    width: input.width,
    height: input.height,
    lines,
    palette: coverPalette(accent),
    template,
    logo: logo ? { width: logo.width, height: logo.height } : null,
  });
  return { ...drawn, logo, template };
}

function layoutCover(input: {
  width: number;
  height: number;
  lines: CoverLines;
  palette: CoverPalette;
  template: CoverTemplate;
  logo: { width: number; height: number } | null;
}) {
  switch (input.template) {
    case "cinematic":
      return cinematic(input);
    case "editorial":
      return editorial(input);
    case "glass":
      return glass(input);
    case "corporate":
      return corporate(input);
    default: {
      const unexpected: never = input.template;
      throw new Error(`Unknown cover template ${unexpected}`);
    }
  }
}

function cinematic(input: LayoutInput) {
  const { width, height, lines, palette: paint } = input;
  const portrait = height > width;
  const margin = Math.round(Math.min(width, height) * 0.075);
  const slot = place(
    input.logo,
    Math.round((width - (input.logo?.width ?? 0)) / 2),
    portrait ? Math.round(height * 0.14) : margin,
  );
  const brandSize = fitSize(lines.brand, portrait ? 64 : 72, portrait ? 18 : 22);
  const titleSize = portrait ? 36 : 40;
  const brandY = (slot ? slot.y + slot.height : margin) + Math.round(height * (portrait ? 0.08 : 0.1)) + brandSize;
  const titleLines = wrapCover(lines.title, lineBudget(width * (portrait ? 0.84 : 0.72), titleSize));
  const titleStart = brandY + titleSize + Math.round(brandSize * 0.45);
  const domainY = height - margin;
  return {
    slot: clampSlot(slot, width, height),
    svg: `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-cinematic" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="depth" cx="50%" cy="36%" r="72%">
      <stop offset="0" stop-color="${paint.mid}"/>
      <stop offset="0.58" stop-color="${paint.deep}"/>
      <stop offset="1" stop-color="#05070d"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="28%" r="36%">
      <stop offset="0" stop-color="${paint.glow}" stop-opacity="0.85"/>
      <stop offset="1" stop-color="${paint.glow}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vignette" cx="50%" cy="46%" r="72%">
      <stop offset="0.52" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.62"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#depth)"/>
  <ellipse cx="${Math.round(width * 0.16)}" cy="${Math.round(height * 0.82)}" rx="${Math.round(width * 0.28)}" ry="${Math.round(height * 0.22)}" fill="${paint.accent}" opacity="0.22"/>
  <ellipse cx="${Math.round(width * 0.86)}" cy="${Math.round(height * 0.14)}" rx="${Math.round(width * 0.22)}" ry="${Math.round(height * 0.18)}" fill="${paint.glow}" opacity="0.35"/>
  <rect width="100%" height="100%" fill="url(#glow)"/>
  <rect width="100%" height="100%" fill="url(#vignette)"/>
  ${rule(width / 2, brandY + Math.round(brandSize * 0.22), Math.round(width * (portrait ? 0.16 : 0.08)), paint.accent)}
  ${brandText(lines.brand, width / 2, brandY, brandSize, paint.onDark, "middle")}
  ${titleBlock(titleLines, width / 2, titleStart, titleSize, paint.mutedDark, "middle", SERIF)}
  ${domainText(lines.domain, width / 2, domainY, portrait ? 22 : 24, paint.mutedDark, "middle")}
</svg>`,
  };
}

function editorial(input: LayoutInput) {
  const { width, height, lines, palette: paint } = input;
  const portrait = height > width;
  const margin = Math.round(Math.min(width, height) * 0.07);
  const panel = portrait
    ? { x: 0, y: 0, w: width, h: Math.round(height * 0.36) }
    : { x: Math.round(width * 0.62), y: 0, w: Math.round(width * 0.38), h: height };
  const slot = input.logo
    ? place(
        input.logo,
        panel.x + Math.round((panel.w - input.logo.width) / 2),
        panel.y + Math.round((panel.h - input.logo.height) / 2),
      )
    : null;
  const textX = portrait ? margin : margin;
  const textRight = portrait ? width - margin : panel.x - margin;
  const textWidth = Math.max(120, textRight - textX);
  const brandSize = fitSize(lines.brand, portrait ? 68 : 84, Math.max(8, Math.floor(textWidth / 28)));
  const brandY = portrait ? panel.h + margin + brandSize : Math.round(height * 0.42);
  const titleSize = portrait ? 32 : 34;
  const titleLines = wrapCover(lines.title, lineBudget(textWidth, titleSize));
  const panelFill = hslFromHex(paint.accent).l > 0.55 ? paint.accentInk : paint.accent;
  const mark = watermarkChar(lines.brand);
  return {
    svg: `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-editorial" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#0c1018"/>
  <rect x="${panel.x}" y="${panel.y}" width="${panel.w}" height="${panel.h}" fill="${panelFill}"/>
  ${mark ? `<text x="${textX}" y="${height - margin}" fill="${paint.accent}" opacity="0.16" font-family="${SANS}" font-size="${Math.round(Math.min(width, height) * 0.46)}" font-weight="700">${xml(mark)}</text>` : ""}
  ${domainText(lines.domain, textX, portrait ? panel.h + margin * 0.7 : margin + 18, 20, paint.accentInk, "start")}
  ${brandText(lines.brand, textX, brandY, brandSize, paint.onDark, "start")}
  ${rule(textX + Math.round(textWidth * 0.08), brandY + Math.round(brandSize * 0.35), Math.round(textWidth * 0.16), paint.accent, "start")}
  ${titleBlock(titleLines, textX, brandY + Math.round(brandSize * 0.7), titleSize, paint.mutedDark, "start", SERIF)}
</svg>`,
    slot: clampSlot(slot, width, height),
  };
}

function glass(input: LayoutInput) {
  const { width, height, lines, palette: paint } = input;
  const portrait = height > width;
  const cardW = Math.round(width * (portrait ? 0.86 : 0.6));
  const cardH = Math.round(height * (portrait ? 0.62 : 0.74));
  const cardX = Math.round((width - cardW) / 2);
  const cardY = Math.round((height - cardH) / 2);
  const lift = Math.round(Math.min(width, height) * 0.018);
  const radius = Math.round(Math.min(cardW, cardH) * 0.06);
  const slot = place(
    input.logo,
    cardX + Math.round((cardW - (input.logo?.width ?? 0)) / 2),
    cardY + Math.round(cardH * 0.1),
  );
  const brandSize = fitSize(lines.brand, portrait ? 48 : 56, 16);
  const brandY = (slot ? slot.y + slot.height : cardY + Math.round(cardH * 0.22)) + Math.round(brandSize * 1.15);
  const titleSize = portrait ? 28 : 30;
  const titleLines = wrapCover(lines.title, lineBudget(cardW * 0.84, titleSize));
  const domainY = cardY + cardH - Math.round(cardH * 0.1);
  return {
    svg: `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-glass" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="glass-base" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${paint.deep}"/>
      <stop offset="1" stop-color="#070b12"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#glass-base)"/>
  <ellipse cx="${Math.round(width * 0.22)}" cy="${Math.round(height * 0.2)}" rx="${Math.round(width * 0.28)}" ry="${Math.round(height * 0.24)}" fill="${paint.accent}" opacity="0.55"/>
  <ellipse cx="${Math.round(width * 0.78)}" cy="${Math.round(height * 0.78)}" rx="${Math.round(width * 0.32)}" ry="${Math.round(height * 0.26)}" fill="${paint.glow}" opacity="0.4"/>
  <ellipse cx="${Math.round(width * 0.5)}" cy="${Math.round(height * 0.5)}" rx="${Math.round(width * 0.2)}" ry="${Math.round(height * 0.16)}" fill="#ffffff" opacity="0.08"/>
  <rect x="${cardX + lift}" y="${cardY + lift * 2}" width="${cardW}" height="${cardH}" rx="${radius}" fill="${paint.accent}" opacity="0.38"/>
  <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="${radius}" fill="#ffffff" fill-opacity="0.14" stroke="#ffffff" stroke-opacity="0.42" stroke-width="2"/>
  <rect x="${cardX + radius}" y="${cardY + 2}" width="${Math.max(0, cardW - radius * 2)}" height="2" fill="#ffffff" opacity="0.55"/>
  ${brandText(lines.brand, width / 2, brandY, brandSize, paint.onDark, "middle")}
  ${titleBlock(titleLines, width / 2, brandY + Math.round(brandSize * 0.85), titleSize, paint.mutedDark, "middle", SANS)}
  ${domainText(lines.domain, width / 2, domainY, 20, paint.onDark, "middle")}
</svg>`,
    slot: clampSlot(slot, width, height),
  };
}

function corporate(input: LayoutInput) {
  const { width, height, lines, palette: paint } = input;
  const portrait = height > width;
  const margin = Math.round(Math.min(width, height) * 0.08);
  const slot = place(input.logo, margin, margin);
  const textX = margin;
  const textTop = slot ? slot.y + slot.height + Math.round(margin * 0.55) : Math.round(height * 0.34);
  const brandSize = fitSize(lines.brand, portrait ? 60 : 68, 18);
  const brandY = textTop + brandSize;
  const titleSize = portrait ? 32 : 36;
  const titleLines = wrapCover(lines.title, lineBudget(width - margin * 2, titleSize));
  const unit = Math.min(width, height);
  return {
    svg: `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-corporate" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="${paint.paper}"/>
  <rect width="${Math.max(8, Math.round(width * 0.008))}" height="100%" fill="${paint.accentInk}"/>
  <circle cx="${width - margin}" cy="${margin}" r="${Math.round(unit * 0.22)}" fill="none" stroke="${paint.accent}" stroke-opacity="0.2" stroke-width="${Math.round(unit * 0.02)}"/>
  <circle cx="${Math.round(width * 0.86)}" cy="${height - margin}" r="${Math.round(unit * 0.14)}" fill="${paint.accent}" opacity="0.08"/>
  ${brandText(lines.brand, textX, brandY, brandSize, paint.onLight, "start")}
  ${rule(textX, brandY + Math.round(brandSize * 0.28), Math.round(unit * 0.08), paint.accentInk, "start")}
  ${titleBlock(titleLines, textX, brandY + brandSize + 8, titleSize, paint.mutedLight, "start", SANS)}
  ${domainText(lines.domain, textX, height - margin, 22, paint.accentInk, "start")}
</svg>`,
    slot: clampSlot(slot, width, height),
  };
}

function clampSlot(slot: LogoSlot | null, width: number, height: number) {
  if (!slot) return null;
  const margin = Math.round(Math.min(width, height) * 0.05);
  const x = Math.min(Math.max(margin, slot.x), Math.max(margin, width - margin - slot.width));
  const y = Math.min(Math.max(margin, slot.y), Math.max(margin, height - margin - slot.height));
  return { ...slot, x, y };
}

type LayoutInput = {
  width: number;
  height: number;
  lines: CoverLines;
  palette: CoverPalette;
  template: CoverTemplate;
  logo: { width: number; height: number } | null;
};

function place(logo: { width: number; height: number } | null, x: number, y: number): LogoSlot | null {
  if (!logo) return null;
  return { x: Math.round(x), y: Math.round(y), width: logo.width, height: logo.height };
}

function brandText(text: string, x: number, y: number, size: number, fill: string, anchor: "start" | "middle") {
  if (!text) return "";
  const tracking = cjk(text) ? 0 : Math.round(size * 0.04);
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-family="${SANS}" font-size="${size}" font-weight="700" letter-spacing="${tracking}">${xml(text)}</text>`;
}

function titleBlock(
  lines: string[],
  x: number,
  y: number,
  size: number,
  fill: string,
  anchor: "start" | "middle",
  family: string,
) {
  return lines
    .slice(0, 2)
    .map((line, index) => {
      const tracking = cjk(line) ? 0 : Math.round(size * 0.01);
      return `<text x="${x}" y="${y + index * Math.round(size * 1.35)}" text-anchor="${anchor}" fill="${fill}" font-family="${family}" font-size="${size}" letter-spacing="${tracking}">${xml(line)}</text>`;
    })
    .join("");
}

function domainText(text: string, x: number, y: number, size: number, fill: string, anchor: "start" | "middle") {
  if (!text) return "";
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-family="${SANS}" font-size="${size}" letter-spacing="${cjk(text) ? 0 : 3}">${xml(text)}</text>`;
}

function rule(x: number, y: number, length: number, fill: string, anchor: "start" | "middle" = "middle") {
  const left = anchor === "middle" ? x - length / 2 : x;
  return `<rect x="${left}" y="${y}" width="${length}" height="3" rx="1.5" fill="${fill}"/>`;
}

function watermarkChar(brand: string) {
  const char = [...brand].find((item) => /[A-Za-z\u3400-\u9fff]/.test(item));
  return char ? char.toUpperCase() : "";
}

function lineBudget(width: number, fontSize: number) {
  return Math.max(8, Math.floor(width / Math.max(1, fontSize)));
}

function fitSize(text: string, base: number, maxUnits: number) {
  const units = [...text].reduce((sum, char) => sum + (cjk(char) ? 1 : 0.58), 0);
  if (units <= maxUnits) return base;
  return Math.max(Math.round(base * (maxUnits / units)), Math.round(base * 0.52));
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

async function sizeLogo(measured: PreparedLogo, frameWidth: number, frameHeight: number, template: CoverTemplate): Promise<PreparedLogo | null> {
  const tier = logoTier(measured.sourceMin);
  if (tier === "wordmark") return null;
  const portrait = frameHeight > frameWidth;
  const box = logoFrame(template, frameWidth, frameHeight, portrait, tier);
  const scale = Math.min(box.maxWidth / measured.sourceWidth, box.maxHeight / measured.sourceHeight, box.cap);
  const width = Math.max(1, Math.round(measured.sourceWidth * scale));
  const height = Math.max(1, Math.round(measured.sourceHeight * scale));
  const resized = await sharp(measured.bytes).resize({ width, height, fit: "inside" }).png().toBuffer();
  const dark = await isDarkMark(resized);
  const platePad = dark ? Math.round(Math.min(width, height) * 0.14) : 0;
  const bytesOut = platePad ? await plateLogo(resized, width, height, platePad) : resized;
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
  if (tier === "small") return { maxWidth: Math.round(frameWidth * 0.16), maxHeight: Math.round(frameHeight * 0.1), cap: 2 };
  switch (template) {
    case "editorial":
      return portrait
        ? { maxWidth: Math.round(frameWidth * 0.46), maxHeight: Math.round(frameHeight * 0.16), cap: 3 }
        : { maxWidth: Math.round(frameWidth * 0.28), maxHeight: Math.round(frameHeight * 0.42), cap: 3 };
    case "glass":
      return {
        maxWidth: Math.round(frameWidth * (portrait ? 0.48 : 0.26)),
        maxHeight: Math.round(frameHeight * (portrait ? 0.14 : 0.24)),
        cap: 3,
      };
    case "corporate":
      return {
        maxWidth: Math.round(frameWidth * (portrait ? 0.42 : 0.28)),
        maxHeight: Math.round(frameHeight * (portrait ? 0.12 : 0.2)),
        cap: 3,
      };
    case "cinematic":
      return {
        maxWidth: Math.round(frameWidth * (portrait ? 0.7 : 0.4)),
        maxHeight: Math.round(frameHeight * (portrait ? 0.16 : 0.24)),
        cap: 3,
      };
    default: {
      const unexpected: never = template;
      throw new Error(`Unknown cover template ${unexpected}`);
    }
  }
}

async function plateLogo(logo: Buffer, width: number, height: number, pad: number) {
  const plateW = width + pad * 2;
  const plateH = height + pad * 2;
  const radius = Math.round(Math.min(plateW, plateH) * 0.16);
  const backing = await sharp(
    Buffer.from(
      `<svg width="${plateW}" height="${plateH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="${radius}" fill="#ffffff"/></svg>`,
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

async function isDarkMark(bytes: Buffer) {
  const { data, info } = await sharp(bytes).ensureAlpha().resize(24, 24, { fit: "inside" }).raw().toBuffer({ resolveWithObject: true });
  let sum = 0;
  let count = 0;
  for (let index = 0; index + 3 < data.length; index += info.channels) {
    if ((data[index + 3] ?? 0) < 140) continue;
    sum += ((data[index] ?? 0) + (data[index + 1] ?? 0) + (data[index + 2] ?? 0)) / 3;
    count += 1;
  }
  return count > 0 && sum / count < 72;
}

async function logoShadow(png: Buffer) {
  const padded = await sharp(png)
    .ensureAlpha()
    .extend({ top: 28, bottom: 36, left: 28, right: 28, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = Buffer.from(padded.data);
  for (let index = 0; index < out.length; index += padded.info.channels) {
    out[index] = 0;
    out[index + 1] = 0;
    out[index + 2] = 0;
    out[index + 3] = Math.round((out[index + 3] ?? 0) * 0.4);
  }
  return sharp(out, { raw: { width: padded.info.width, height: padded.info.height, channels: padded.info.channels } })
    .blur(10)
    .png()
    .toBuffer();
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
