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

/** Bottom-right badge: about 9% of the frame width, 3.5% in from the edges. */
export function logoBadgeBox(width: number, height: number) {
  const logoWidth = Math.round(width * 0.09);
  const marginX = Math.round(width * 0.035);
  const marginY = Math.round(height * 0.035);
  return { width: logoWidth, marginX, marginY, left: width - marginX - logoWidth, top: height - marginY - logoWidth };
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
