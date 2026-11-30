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
  const fitted = fitLines(hero, contentW, portrait);
  const heroSize = fitted.size;
  const heroLines = fitted.lines;
  const tagSize = tag ? Math.max(28, Math.round(heroSize * 0.42)) : 0;
  const tagLines = tag ? fitLines(tag, contentW, portrait, Math.max(22, Math.round(tagSize * 0.8)), tagSize).lines : [];
  const gap = Math.round(Math.min(width, height) * (portrait ? 0.035 : 0.04));
  const heroLeading = Math.round(heroSize * 1.2);
  const tagLeading = Math.round(Math.max(tagSize, 1) * 1.28);
  const logoH = input.logo?.height ?? 0;
  const heroBlock = Math.max(heroLines.length, 1) * heroLeading;
  const tagBlock = tagLines.length ? Math.round(gap * 0.45) + tagLines.length * tagLeading : 0;
  const stackH = (logoH ? logoH + gap : 0) + heroBlock + tagBlock;
  const top = Math.max(margin, Math.round((height - stackH) / 2));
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
  const dark = template !== "corporate";
  const heroFill = dark ? "#f4f7fb" : paint.onLight;
  const tagFill = dark ? "#d7e0ea" : paint.mutedLight;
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

function fitLines(text: string, contentW: number, portrait: boolean, min = portrait ? 40 : 46, max = portrait ? 88 : 100) {
  const start = Math.min(max, portrait ? Math.round(contentW * 0.092) : Math.round(contentW * 0.072));
  let size = Math.max(min, start);
  let lines = wrapCover(text, lineBudget(contentW, size));
  while (size > min && !sameWords(text, lines)) {
    size -= 2;
    lines = wrapCover(text, lineBudget(contentW, size));
  }
  return { size, lines };
}

function sameWords(text: string, lines: string[]) {
  const want = text.replace(/\s+/g, " ").trim();
  const got = (cjk(want) && !want.includes(" ") ? lines.join("") : lines.join(" ")).replace(/\s+/g, " ").trim();
  return got === want;
}

function lineBudget(width: number, fontSize: number) {
  return Math.max(8, Math.floor(width / Math.max(1, fontSize)));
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
    case "cinematic":
      return mesh(width, height, paint, mask, "#070b12", true);
    case "editorial":
      return editorialField(width, height, paint, mask);
    case "glass":
      return glassField(width, height, paint, mask, clear);
    case "corporate":
      return corporateField(width, height, paint, mask);
    default: {
      const unexpected: never = template;
      throw new Error(`Unknown cover template ${unexpected}`);
    }
  }
}

function mesh(width: number, height: number, paint: CoverPalette, mask: string, base: string, beams: boolean) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-cinematic" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${mask}
    <radialGradient id="spot" cx="50%" cy="46%" r="58%">
      <stop offset="0" stop-color="${paint.glow}" stop-opacity="0.55"/>
      <stop offset="0.45" stop-color="${paint.mid}" stop-opacity="0.35"/>
      <stop offset="1" stop-color="${base}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="wash-a" cx="18%" cy="12%" r="52%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="wash-b" cx="88%" cy="88%" r="46%">
      <stop offset="0" stop-color="${paint.mid}" stop-opacity="0.9"/>
      <stop offset="1" stop-color="${base}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="${base}"/>
  <rect width="100%" height="100%" fill="url(#wash-b)"/>
  <rect width="100%" height="100%" fill="url(#wash-a)"/>
  <rect width="100%" height="100%" fill="url(#spot)"/>
  ${beams ? cornerRings(width, height, paint) : ""}
</svg>`;
}

function editorialField(width: number, height: number, paint: CoverPalette, mask: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-editorial" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${mask}
    <linearGradient id="edit" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#12161e"/>
      <stop offset="0.55" stop-color="#0c1016"/>
      <stop offset="1" stop-color="${paint.deep}"/>
    </linearGradient>
    <radialGradient id="edit-spot" cx="50%" cy="42%" r="48%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#edit)"/>
  <rect width="100%" height="100%" fill="url(#edit-spot)"/>
  <rect width="${Math.max(10, Math.round(width * 0.008))}" height="100%" fill="${paint.accent}"/>
</svg>`;
}

function glassField(
  width: number,
  height: number,
  paint: CoverPalette,
  mask: string,
  clear: { x: number; y: number; w: number; h: number },
) {
  const radius = Math.round(Math.min(clear.w, clear.h) * 0.06);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-glass" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${mask}
    <radialGradient id="g1" cx="12%" cy="18%" r="42%">
      <stop offset="0" stop-color="${paint.accent}" stop-opacity="0.85"/>
      <stop offset="1" stop-color="${paint.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="90%" cy="84%" r="40%">
      <stop offset="0" stop-color="${paint.glow}" stop-opacity="0.7"/>
      <stop offset="1" stop-color="${paint.glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gbase" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${paint.deep}"/>
      <stop offset="1" stop-color="#070b12"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#gbase)"/>
  <g mask="url(#clear)">
    <rect width="100%" height="100%" fill="url(#g1)"/>
    <rect width="100%" height="100%" fill="url(#g2)"/>
  </g>
  <rect x="${clear.x}" y="${clear.y}" width="${clear.w}" height="${clear.h}" rx="${radius}" fill="#0c1222" fill-opacity="0.78" stroke="#ffffff" stroke-opacity="0.38" stroke-width="1.5"/>
</svg>`;
}

function corporateField(width: number, height: number, paint: CoverPalette, mask: string) {
  const step = Math.round(Math.min(width, height) * 0.045);
  const lines: string[] = [];
  for (let x = step; x < width; x += step) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${paint.accentInk}" stroke-opacity="0.08" stroke-width="1"/>`);
  for (let y = step; y < height; y += step) lines.push(`<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${paint.accentInk}" stroke-opacity="0.08" stroke-width="1"/>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg id="cover-corporate" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${mask}
    <radialGradient id="paper-spot" cx="50%" cy="40%" r="55%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="${paint.paper}"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#paper-spot)"/>
  <g mask="url(#clear)">${lines.join("")}</g>
  <rect width="${Math.max(8, Math.round(width * 0.007))}" height="100%" fill="${paint.accentInk}"/>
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

function wrapCover(text: string, maxUnits: number) {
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
      if (lines.length === 2) return lines;
      current = word;
    } else current = next;
  }
  if (current && lines.length < 2) lines.push(current);
  return lines;
}

function cornerRings(width: number, height: number, paint: CoverPalette) {
  const reach = Math.round(Math.min(width, height) * 0.16);
  return `<circle cx="0" cy="0" r="${reach}" fill="none" stroke="${paint.accent}" stroke-opacity="0.35" stroke-width="1.5"/>
    <circle cx="${width}" cy="${height}" r="${Math.round(reach * 0.72)}" fill="none" stroke="${paint.glow}" stroke-opacity="0.45" stroke-width="1.25"/>`;
}

function cjk(text: string) {
  return /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(text);
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
