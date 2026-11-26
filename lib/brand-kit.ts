const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export function brandColorOrNull(raw: string | null | undefined) {
  const value = (raw ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : null;
}

export function logoIssue(bytes: Buffer, filename: string) {
  if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) return "size" as const;
  const name = filename.toLowerCase();
  const png = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const svg = name.endsWith(".svg") && /<svg[\s>]/i.test(bytes.subarray(0, 400).toString("utf8"));
  if (png || jpg || svg) return null;
  return "type" as const;
}

export function logoContentType(bytes: Buffer, filename: string) {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (filename.toLowerCase().endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

/**
 * Fixed badge slot. 16:9 uses 14% of the width and 7% of the height.
 * 9:16 uses the same pixel size on a 1080×1920 frame, lifted so it clears captions.
 * Callers cannot move or resize it.
 */
export function logoFrame(width: number, height: number) {
  const portrait = height > width;
  const maxWidthRatio = portrait ? 0.249 : 0.14;
  const maxHeightRatio = portrait ? 0.0394 : 0.07;
  const marginXRatio = 0.04;
  const marginYRatio = portrait ? 0.1 : 0.045;
  const maxWidth = Math.max(1, Math.round(width * maxWidthRatio));
  const maxHeight = Math.max(1, Math.round(height * maxHeightRatio));
  const marginX = Math.round(width * marginXRatio);
  const marginY = Math.round(height * marginYRatio);
  const pad = Math.max(4, Math.round(Math.min(maxWidth, maxHeight) * 0.12));
  const innerWidth = Math.max(1, maxWidth - pad * 2);
  const innerHeight = Math.max(1, maxHeight - pad * 2);
  return {
    maxWidth,
    maxHeight,
    marginX,
    marginY,
    pad,
    innerWidth,
    innerHeight,
    maxWidthRatio,
    maxHeightRatio,
    marginXRatio,
    marginYRatio,
    opacity: 0.82,
  };
}

export function fitLogo(srcWidth: number, srcHeight: number, frameWidth: number, frameHeight: number) {
  const frame = logoFrame(frameWidth, frameHeight);
  const scale = Math.min(frame.innerWidth / Math.max(1, srcWidth), frame.innerHeight / Math.max(1, srcHeight));
  const logoWidth = Math.max(1, Math.round(srcWidth * scale));
  const logoHeight = Math.max(1, Math.round(srcHeight * scale));
  const plateWidth = Math.min(frame.maxWidth, logoWidth + frame.pad * 2);
  const plateHeight = Math.min(frame.maxHeight, logoHeight + frame.pad * 2);
  const left = frameWidth - frame.marginX - plateWidth;
  const top = frameHeight - frame.marginY - plateHeight;
  return { ...frame, logoWidth, logoHeight, plateWidth, plateHeight, left, top };
}

/** Bottom-right slot used by older callers. The size is the fixed max box, not a free placement. */
export function logoBadgeBox(width: number, height: number) {
  const frame = logoFrame(width, height);
  return {
    width: frame.maxWidth,
    marginX: frame.marginX,
    marginY: frame.marginY,
    left: width - frame.marginX - frame.maxWidth,
    top: height - frame.marginY - frame.maxHeight,
  };
}

/** White plate behind the mark so a dark logo stays readable on any frame. */
export const logoPlate = {
  padRatio: 0.18,
  opacity: 0.82,
  radiusRatio: 0.22,
} as const;

export function logoPlateSize(logoWidth: number, logoHeight: number) {
  const pad = Math.max(6, Math.round(Math.max(logoWidth, logoHeight) * logoPlate.padRatio));
  const width = logoWidth + pad * 2;
  const height = logoHeight + pad * 2;
  const radius = Math.max(4, Math.round(Math.min(width, height) * logoPlate.radiusRatio));
  return { pad, width, height, radius, opacity: logoPlate.opacity };
}
