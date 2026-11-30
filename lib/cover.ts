/**
 * Opening cover for every rendered video.
 * Drawn locally. The hold is part of the tier length, not added on top of it.
 */

export const COVER_HOLD_SEC = 1;

export const COVER_SIZES = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
  thumbnail: { width: 1280, height: 720 },
} as const;

export type CoverAspect = "16:9" | "9:16";

export type LogoHint = {
  rel: string;
  href: string;
  sizes: string;
};

export type CapturedBrand = {
  logo: Buffer | null;
  color: string | null;
  name: string | null;
  domain: string | null;
};

export type CoverMeta = {
  sourceLogo?: string;
  coverLogo?: string;
  coverImage?: string;
  brandColor?: string;
  brandName?: string;
  coverDomain?: string;
};

const COVER_KEYS = ["sourceLogo", "coverLogo", "coverImage", "brandColor", "brandName", "coverDomain"] as const;

export type CoverLines = {
  brand: string;
  title: string;
  domain: string;
};

export function coverFileName(format: CoverAspect | "thumbnail", language: string) {
  const safe = language.replace(/[^a-zA-Z0-9-]/g, "") || "video";
  if (format === "thumbnail") return `thumb-1280x720-${safe}.png`;
  return `cover-${format.replace(":", "x")}-${safe}.png`;
}

export function coverOutputFormat(format: CoverAspect | "thumbnail") {
  if (format === "16:9") return "cover-16:9";
  if (format === "9:16") return "cover-9:16";
  return "thumbnail";
}

export function isPlayableFormat(format: string) {
  return format === "16:9" || format === "9:16";
}

export function isCoverFormat(format: string) {
  return format === "cover-16:9" || format === "cover-9:16" || format === "thumbnail";
}

/** Header mark, then apple-touch icon, then favicon, then og:image. */
export function rankLogoHints(hints: LogoHint[]) {
  return hints
    .filter((hint) => {
      const href = hint.href.trim();
      return /^https?:\/\//i.test(href);
    })
    .sort((left, right) => logoScore(right) - logoScore(left));
}

export function pickLogoHint(hints: LogoHint[]) {
  return rankLogoHints(hints)[0] ?? null;
}

export function readCoverMeta(raw: string | null): CoverMeta {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const meta: CoverMeta = {};
    for (const key of COVER_KEYS) {
      const value = parsed[key];
      if (typeof value === "string" && value.length > 0 && !value.includes("..")) meta[key] = value;
    }
    return meta;
  } catch {
    return {};
  }
}

/** Merges cover fields and leaves page shots and style previews in place. */
export function writeCoverMeta(raw: string | null, patch: CoverMeta) {
  let parsed: Record<string, unknown> = {};
  if (raw) {
    try {
      const value = JSON.parse(raw) as unknown;
      if (value && typeof value === "object" && !Array.isArray(value)) parsed = { ...(value as Record<string, unknown>) };
    } catch {
      parsed = {};
    }
  }
  for (const key of COVER_KEYS) {
    if (!(key in patch)) continue;
    const value = patch[key];
    if (typeof value === "string" && value.length > 0) parsed[key] = value;
    else delete parsed[key];
  }
  return JSON.stringify(parsed);
}

export function coverLines(input: {
  brand?: string | null;
  title?: string | null;
  headline?: string | null;
  url?: string | null;
}): CoverLines {
  const source = input.title || input.headline || "";
  const brand = brandWord(input.brand || source);
  const rest = titleRest(source);
  const titleSource = rest || scrubCoverText(source);
  const title = !titleSource || titleSource.toLowerCase() === brand.toLowerCase() ? "" : titleSource.slice(0, 90);
  return { brand, title, domain: coverDomain(input.url) };
}

export function coverDomain(value: string | null | undefined) {
  const raw = (value ?? "").trim();
  if (!raw || /\s/.test(raw) || !/^https?:\/\//i.test(raw)) return "";
  try {
    const host = new URL(raw).hostname.replace(/^www\./i, "").toLowerCase();
    if (!host.includes(".") || /\d/.test(host) || host.endsWith(".local")) return "";
    return host;
  } catch {
    return "";
  }
}

/** Drop prices, counts, and any other digits. The cover never prints a number. */
export function scrubCoverText(value: string) {
  const withoutMoney = value.replace(/(?:usd|hkd|cny|eur|gbp|rmb|[$€£¥￥])\s*\d[\d,.]*/gi, " ");
  const withoutCounts = withoutMoney.replace(/\d[\d,.]*\s*(?:%|px|秒|天|元|个|次)?/gi, " ");
  const clean = withoutCounts
    .replace(/\d/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/^[,.;:|·\-–—\s]+|[,.;:|·\-–—\s]+$/g, "")
    .trim();
  return clean;
}

export function brandWord(value: string) {
  const piece = (value.split(/[|·–—]/)[0] ?? value).split(/\s[-–—]\s/)[0] ?? value;
  const clean = scrubCoverText(piece).slice(0, 40);
  return clean || "Brand";
}

function titleRest(value: string) {
  const parts = value
    .split(/[|·–—]/)
    .map((part) => scrubCoverText(part))
    .filter((part) => part.length > 0);
  if (parts.length < 2) return "";
  return parts.slice(1).join(" ").slice(0, 90);
}

export const coverTemplates = ["cinematic", "editorial", "glass", "corporate"] as const;
export type CoverTemplate = (typeof coverTemplates)[number];

export function isCoverTemplate(value: string): value is CoverTemplate {
  return (coverTemplates as readonly string[]).includes(value);
}

/**
 * Pick a template from the mark we already extracted.
 * Wide multi-colour wordmarks get depth. A square cool icon sits on glass.
 * A warm mark uses editorial type. A very light colour stays on a paper field.
 */
export function pickCoverTemplate(input: { accent?: string | null; logoMinSide?: number | null; logoAspect?: number | null }): CoverTemplate {
  const accent = hexColor(input.accent ?? null);
  const side = input.logoMinSide ?? 0;
  const aspect = input.logoAspect && input.logoAspect > 0 ? input.logoAspect : 1;
  if (!accent) return "cinematic";
  const { h, s, l } = hslFromHex(accent);
  if (l >= 0.78) return "corporate";
  if (s >= 0.32 && (h <= 42 || h >= 338) && aspect < 2.5) return "editorial";
  if (s >= 0.25 && h >= 200 && h <= 285 && side >= 48 && aspect < 1.65) return "glass";
  if (l >= 0.64 && s < 0.28) return "corporate";
  return "cinematic";
}

/** Crisp marks can be large. A tiny favicon stays small, or becomes a wordmark. */
export function logoTier(minSide: number): "hero" | "small" | "wordmark" {
  if (minSide >= 80) return "hero";
  if (minSide >= 32) return "small";
  return "wordmark";
}

export function hexColor(value: string | null | undefined) {
  const raw = (value ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : null;
}

export type CoverPalette = {
  accent: string;
  accentInk: string;
  deep: string;
  mid: string;
  glow: string;
  paper: string;
  onDark: string;
  mutedDark: string;
  onLight: string;
  mutedLight: string;
};

export function coverPalette(accent: string | null): CoverPalette {
  const color = hexColor(accent) ?? "#2457d6";
  const { l } = hslFromHex(color);
  const accentInk = l > 0.62 ? mixHex(color, "#0b1220", 0.58) : color;
  return {
    accent: color,
    accentInk,
    deep: mixHex(color, "#070b14", 0.8),
    mid: mixHex(color, "#10192b", 0.42),
    glow: mixHex(color, "#ffffff", l < 0.4 ? 0.28 : 0.08),
    paper: mixHex(color, "#f6f7fb", 0.9),
    onDark: "#f6f8fb",
    mutedDark: "#c9d3e0",
    onLight: "#101624",
    mutedLight: "#3c4a62",
  };
}

export function hslFromHex(hex: string) {
  const value = hexColor(hex) ?? "#2457d6";
  const red = Number.parseInt(value.slice(1, 3), 16) / 255;
  const green = Number.parseInt(value.slice(3, 5), 16) / 255;
  const blue = Number.parseInt(value.slice(5, 7), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const light = (max + min) / 2;
  const delta = max - min;
  let hue = 0;
  let sat = 0;
  if (delta > 0.0001) {
    sat = light > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === red) hue = (green - blue) / delta + (green < blue ? 6 : 0);
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
  }
  return { h: hue, s: sat, l: light };
}

export function coverBackground(accent: string | null) {
  const color = hexColor(accent);
  if (!color) return { from: "#122033", to: "#07111f", accent: "#94a3b8" };
  return { from: mixHex(color, "#102033", 0.62), to: "#07111f", accent: color };
}

function logoScore(hint: LogoHint) {
  const rel = hint.rel.toLowerCase();
  const href = hint.href.toLowerCase();
  let value = 0;
  if (rel === "header" || href.includes("logo")) value += 100;
  if (rel.includes("apple-touch")) value += 80;
  if (rel.includes("icon") && !rel.includes("apple")) value += 40;
  if (rel.includes("og:image")) value += 10;
  const size = Number((hint.sizes || "").split(/[x×]/i)[0]);
  if (Number.isFinite(size)) value += Math.min(size, 512) / 50;
  return value;
}

function mixHex(from: string, to: string, toward: number) {
  const left = rgb(from);
  const right = rgb(to);
  const channel = (index: number) =>
    Math.round((left[index] ?? 0) * (1 - toward) + (right[index] ?? 0) * toward)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

function rgb(hex: string) {
  return [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];
}
