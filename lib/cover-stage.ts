import type { CoverLines, CoverPalette, CoverTemplate } from "@/lib/cover";

const SANS =
  "Noto Sans Display, Noto Sans, Noto Sans CJK SC, Noto Sans CJK TC, WenQuanYi Micro Hei, Droid Sans Fallback, DejaVu Sans, sans-serif";

export type StageSlot = { x: number; y: number; width: number; height: number };

export type StageArt = {
  svg: string;
  textSvg: string;
  slot: StageSlot | null;
  hero: string;
  tag: string;
  heroSize: number;
};

/**
 * One centred stack: logo, a large headline, then a smaller tagline.
 * Decorative shapes are masked out of that stack, so they cannot cover it.
 */
export function stageCover(input: {
  width: number;
  height: number;
  lines: CoverLines;
  palette: CoverPalette;
  template: CoverTemplate;
  logo: { width: number; height: number } | null;
}): StageArt {
  const { width, height, palette: paint, template } = input;
  const portrait = height > width;
  const margin = Math.round(Math.min(width, height) * (portrait ? 0.07 : 0.08));
  const contentW = portrait ? width - margin * 2 : Math.min(width - margin * 2, Math.round(width * 0.74));
  const wideLogo = input.logo != null && input.logo.width / Math.max(1, input.logo.height) >= 1.7;
  const hero = wideLogo && input.lines.title ? input.lines.title : input.lines.brand || input.lines.title;
  const tag = wideLogo || !input.lines.title || input.lines.title === hero ? "" : input.lines.title;
  const fitted = fitStack(hero, tag, contentW, portrait, height, margin, input.logo?.height ?? 0);
  const heroSize = fitted.heroSize;
  const heroLines = fitted.heroLines;
  const tagSize = fitted.tagSize;
  const tagLines = fitted.tagLines;
  const gap = fitted.gap;
  const heroLeading = Math.round(heroSize * 1.2);
  const tagLeading = Math.round(Math.max(tagSize, 1) * 1.28);
  const logoH = input.logo?.height ?? 0;
  const top = fitted.top;
  const slot = input.logo
    ? {
        x: Math.round((width - input.logo.width) / 2),
        y: top,
        width: input.logo.width,
        height: input.logo.height,
      }
    : null;
  const heroBaseline = top + (logoH ? logoH + gap : 0) + Math.round(heroSize * 0.86);
  const tagBaseline = tagLines.length
    ? heroBaseline + (heroLines.length - 1) * heroLeading + Math.round(gap * 0.7) + Math.round(tagSize * 0.86)
    : heroBaseline;
  const bottom =
    (tagLines.length ? tagBaseline + (tagLines.length - 1) * tagLeading : heroBaseline) + Math.round(heroSize * 0.28);
  const box = {
    x: Math.round((width - contentW) / 2),
    y: top,
    w: contentW,
    h: Math.max(heroSize, bottom - top),
  };
  const heroFill = paint.onLight;
  const tagFill = paint.mutedLight;
  const pad = Math.round(Math.min(width, height) * 0.035);
  const clear = {
    x: box.x - pad,
    y: box.y - pad,
    w: box.w + pad * 2,
    h: box.h + pad * 2,
  };
  return {
    svg: background(template, width, height, paint, clear),
    textSvg: textLayer(width, height, heroLines, tagLines, heroBaseline, tagBaseline, heroSize, tagSize, heroFill, tagFill),
    slot,
    hero,
    tag,
    heroSize,
  };
}

function fitStack(hero: string, tag: string, contentW: number, portrait: boolean, height: number, margin: number, logoH: number) {
  const gap = Math.round(Math.min(contentW, height) * 0.04);
  let heroSize = portrait ? 136 : 100;
  let heroLines: string[] = [];
  let tagSize = 0;
  let tagLines: string[] = [];
  let top = margin;
  for (let guard = 0; guard < 40; guard += 1) {
    const fitted = fitLines(hero, contentW, portrait, heroSize);
    heroSize = fitted.size;
    heroLines = fitted.lines;
    tagSize = tag ? Math.max(portrait ? 36 : 28, Math.round(heroSize * 0.42)) : 0;
    tagLines = tag ? fitLines(tag, contentW, portrait, tagSize, Math.max(22, Math.round(tagSize * 0.8))).lines : [];
    const heroLeading = Math.round(heroSize * 1.2);
    const tagLeading = Math.round(Math.max(tagSize, 1) * 1.28);
    const heroBlock = Math.max(heroLines.length, 1) * heroLeading;
    const tagBlock = tagLines.length ? Math.round(gap * 0.45) + tagLines.length * tagLeading : 0;
    const stackH = (logoH ? logoH + gap : 0) + heroBlock + tagBlock;
    top = Math.max(margin, Math.round((height - stackH) / 2));
    const bottom = top + stackH + Math.round(heroSize * 0.2);
    if (bottom <= height - margin || heroSize <= (portrait ? 56 : 46)) break;
    heroSize -= 4;
  }
  return { heroSize, heroLines, tagSize, tagLines, gap, top };
}

function fitLines(text: string, contentW: number, portrait: boolean, max = portrait ? 136 : 100, min = portrait ? 56 : 46) {
  const lineCap = portrait ? 3 : 2;
  const start = Math.min(max, portrait ? Math.round(contentW * 0.15) : Math.round(contentW * 0.072));
  let size = Math.max(min, start);
  let lines = wrapCover(text, lineBudget(contentW, size), lineCap);
  while (size > min && !sameWords(text, lines)) {
    size -= 2;
    lines = wrapCover(text, lineBudget(contentW, size), lineCap);
  }
  return { size, lines };
}

function sameWords(text: string, lines: string[]) {
  const want = text.replace(/\s+/g, " ").trim();
  const got = (cjk(want) && !want.includes(" ") ? lines.join("") : lines.join(" ")).replace(/\s+/g, " ").trim();
  return got === want;
}

function lineBudget(width: number, fontSize: number) {
  return Math.max(4, Math.floor(width / Math.max(1, fontSize)));
}

function background(
  template: CoverTemplate,
  width: number,
  height: number,
  paint: CoverPalette,
  clear: { x: number; y: number; w: number; h: number },
) {
  const mask = `<mask id="clear"><rect width="100%" height="100%" fill="white"/><rect x="${clear.x}" y="${clear.y}" width="${clear.w}" height="${clear.h}" rx="32" fill="black"/></mask>`;
  switch (template) {
    case "cinematic-light":
      return cinematicField(width, height, paint, mask);
    case "editorial-light":
      return editorialField(width, height, paint, mask);
    case "glass-light":
      return glassField(width, height, paint, mask, clear);
    case "corporate":
      return corporateField(width, height, paint, mask);
    default: {
      const unexpected: never = template;
      throw new Error(`Unknown cover template ${unexpected}`);
    }
  }
}

function cinematicField(width: number, height: number, paint: CoverPalette, mask: string) {
  const beamH = Math.max(28, Math.round(height * 0.07));
  const beamY = Math.round(height * 0.16);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-cinematic-light" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${mask}
    <radialGradient id="spot" cx="50%" cy="46%" r="62%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.55" stop-color="#ffffff" stop-opacity="0.35"/>
      <stop offset="1" stop-color="${paint.paper}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="wash-a" cx="8%" cy="0%" r="48%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="wash-b" cx="100%" cy="100%" r="42%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0"/>
      <stop offset="0.45" stop-color="${paint.accent}" stop-opacity="0.22"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="${paint.paper}"/>
  <rect width="100%" height="100%" fill="url(#wash-a)"/>
  <rect width="100%" height="100%" fill="url(#wash-b)"/>
  <rect width="100%" height="100%" fill="url(#spot)"/>
  <g mask="url(#clear)">
    <rect x="${Math.round(-width * 0.08)}" y="${beamY}" width="${Math.round(width * 1.16)}" height="${beamH}" fill="url(#beam)" transform="rotate(-16 ${width / 2} ${beamY + beamH / 2})"/>
    ${cornerRings(width, height, paint)}
  </g>
</svg>`;
}

function editorialField(width: number, height: number, paint: CoverPalette, mask: string) {
  const rail = Math.max(8, Math.round(width * 0.006));
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-editorial-light" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${mask}
    <radialGradient id="edit-spot" cx="92%" cy="8%" r="46%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.2"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="edit-paper" cx="40%" cy="55%" r="70%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#fbf8f4"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#edit-paper)"/>
  <rect width="100%" height="100%" fill="url(#edit-spot)"/>
  <g mask="url(#clear)">
    <rect width="${rail}" height="100%" fill="${paint.accentInk}"/>
    <circle cx="${width - Math.round(width * 0.04)}" cy="${height - Math.round(height * 0.06)}" r="${Math.round(Math.min(width, height) * 0.11)}" fill="none" stroke="${paint.accentInk}" stroke-opacity="0.45" stroke-width="1.25"/>
  </g>
</svg>`;
}

function glassField(
  width: number,
  height: number,
  paint: CoverPalette,
  mask: string,
  clear: { x: number; y: number; w: number; h: number },
) {
  const radius = Math.round(Math.min(clear.w, clear.h) * 0.055);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-glass-light" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${mask}
    <radialGradient id="g1" cx="0%" cy="0%" r="46%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.34"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="100%" cy="100%" r="40%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.18"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="gbase" cx="50%" cy="42%" r="75%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#eef1f6"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#gbase)"/>
  <g mask="url(#clear)">
    <rect width="100%" height="100%" fill="url(#g1)"/>
    <rect width="100%" height="100%" fill="url(#g2)"/>
  </g>
  <rect x="${clear.x + 10}" y="${clear.y + 16}" width="${clear.w}" height="${clear.h}" rx="${radius}" fill="#1c2433" fill-opacity="0.06"/>
  <rect x="${clear.x + 3}" y="${clear.y + 6}" width="${clear.w}" height="${clear.h}" rx="${radius}" fill="#1c2433" fill-opacity="0.045"/>
  <rect x="${clear.x}" y="${clear.y}" width="${clear.w}" height="${clear.h}" rx="${radius}" fill="#ffffff" fill-opacity="0.94" stroke="${paint.accent}" stroke-opacity="0.32" stroke-width="1.25"/>
</svg>`;
}

function corporateField(width: number, height: number, paint: CoverPalette, mask: string) {
  const step = Math.round(Math.min(width, height) * 0.05);
  const lines: string[] = [];
  for (let x = step; x < width; x += step) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${paint.accentInk}" stroke-opacity="0.09" stroke-width="1"/>`);
  for (let y = step; y < height; y += step) lines.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${paint.accentInk}" stroke-opacity="0.09" stroke-width="1"/>`);
  const rail = Math.max(6, Math.round(width * 0.005));
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-corporate" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${mask}
    <radialGradient id="paper-spot" cx="50%" cy="42%" r="68%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="${paint.paper}"/>
    </radialGradient>
    <radialGradient id="corp-wash" cx="100%" cy="0%" r="40%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.12"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#paper-spot)"/>
  <rect width="100%" height="100%" fill="url(#corp-wash)"/>
  <g mask="url(#clear)">${lines.join("")}</g>
  <rect width="${rail}" height="100%" fill="${paint.accentInk}"/>
</svg>`;
}

function textLayer(
  width: number,
  height: number,
  heroLines: string[],
  tagLines: string[],
  heroBaseline: number,
  tagBaseline: number,
  heroSize: number,
  tagSize: number,
  heroFill: string,
  tagFill: string,
) {
  const hero = heroLines
    .map((line, index) => {
      const y = heroBaseline + index * Math.round(heroSize * 1.2);
      return `<text x="${width / 2}" y="${y}" text-anchor="middle" fill="${heroFill}" font-family="${SANS}" font-size="${heroSize}" font-weight="700">${xml(line)}</text>`;
    })
    .join("");
  const tag = tagLines
    .map((line, index) => {
      const y = tagBaseline + index * Math.round(tagSize * 1.28);
      return `<text x="${width / 2}" y="${y}" text-anchor="middle" fill="${tagFill}" font-family="${SANS}" font-size="${tagSize}" font-weight="500">${xml(line)}</text>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${hero}${tag}</svg>`;
}

function wrapCover(text: string, maxUnits: number, maxLines = 2) {
  const value = text.trim();
  if (!value) return [];
  const limit = Math.max(4, maxUnits);
  if (cjk(value) && !value.includes(" ")) {
    const lines: string[] = [];
    for (let index = 0; index < value.length && lines.length < maxLines; index += limit) lines.push(value.slice(index, index + limit));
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
      if (lines.length === maxLines) return lines;
      current = word;
    } else current = next;
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function cornerRings(width: number, height: number, paint: CoverPalette) {
  const reach = Math.round(Math.min(width, height) * 0.12);
  return `<circle cx="0" cy="0" r="${reach}" fill="none" stroke="${paint.accentInk}" stroke-opacity="0.4" stroke-width="1.25"/>
    <circle cx="${width}" cy="${height}" r="${Math.round(reach * 0.7)}" fill="none" stroke="${paint.accentInk}" stroke-opacity="0.28" stroke-width="1.15"/>`;
}

function cjk(text: string) {
  return /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(text);
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
