import sharp from "sharp";
import { fitLogo, logoFrame } from "@/lib/brand-kit";

/** Drop transparent or near-white margins, then fit the mark inside the canonical box. */
export async function logoPixelSize(bytes: Buffer) {
  const meta = await sharp(bytes).metadata();
  return meta.width && meta.height ? { width: meta.width, height: meta.height } : null;
}

export async function prepareLogo(bytes: Buffer) {
  const trimmed = await sharp(bytes, { density: 300, limitInputPixels: 40_000_000 })
    .ensureAlpha()
    .trim({ threshold: 18 })
    .png()
    .toBuffer();
  const meta = await sharp(trimmed).metadata();
  const placed = fitLogo(meta.width ?? 1, meta.height ?? 1, 1920, 1080);
  return sharp(trimmed)
    .resize({
      width: placed.logoWidth,
      height: placed.logoHeight,
      fit: "inside",
      withoutEnlargement: false,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();
}

export async function stampLogo(frame: Buffer, logo: Buffer, width: number, height: number) {
  const prepared = await prepareLogo(logo);
  const meta = await sharp(prepared).metadata();
  const placed = fitLogo(meta.width ?? 1, meta.height ?? 1, width, height);
  const resized = await sharp(prepared)
    .resize({ width: placed.logoWidth, height: placed.logoHeight, fit: "inside" })
    .png()
    .toBuffer();
  const plate = logoFrame(width, height);
  const backing = await sharp(
    Buffer.from(
      `<svg width="${placed.plateWidth}" height="${placed.plateHeight}" xmlns="http://www.w3.org/2000/svg"><rect width="${placed.plateWidth}" height="${placed.plateHeight}" rx="${Math.max(4, Math.round(placed.plateHeight * 0.22))}" ry="${Math.max(4, Math.round(placed.plateHeight * 0.22))}" fill="white" fill-opacity="${plate.opacity}"/></svg>`,
    ),
  )
    .png()
    .toBuffer();
  const badge = await sharp(backing)
    .composite([
      {
        input: resized,
        left: Math.max(0, Math.round((placed.plateWidth - placed.logoWidth) / 2)),
        top: Math.max(0, Math.round((placed.plateHeight - placed.logoHeight) / 2)),
      },
    ])
    .png()
    .toBuffer();
  const left = Math.max(0, Math.min(width - placed.plateWidth, placed.left));
  const top = Math.max(0, Math.min(height - placed.plateHeight, placed.top));
  return sharp(frame).composite([{ input: badge, left, top }]).png().toBuffer();
}

export function captionLiftFor(width: number, height: number) {
  const frame = logoFrame(width, height);
  return frame.maxHeight + frame.marginY;
}
