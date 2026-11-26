import sharp from "sharp";
import { logoBadgeBox } from "@/lib/brand-kit";

export async function stampLogo(frame: Buffer, logo: Buffer, width: number, height: number) {
  const box = logoBadgeBox(width, height);
  const resized = await sharp(logo, { density: 144 })
    .resize({ width: box.width, height: box.width, fit: "inside", withoutEnlargement: false })
    .ensureAlpha()
    .png()
    .toBuffer();
  const meta = await sharp(resized).metadata();
  const logoWidth = meta.width ?? box.width;
  const logoHeight = meta.height ?? box.width;
  const mask = await sharp({
    create: { width: logoWidth, height: logoHeight, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.9 } },
  })
    .png()
    .toBuffer();
  const faded = await sharp(resized).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const left = Math.max(0, width - box.marginX - logoWidth);
  const top = Math.max(0, height - box.marginY - logoHeight);
  const png = await sharp(frame).composite([{ input: faded, left, top }]).png().toBuffer();
  return png;
}

export function captionLiftFor(width: number, height: number) {
  const box = logoBadgeBox(width, height);
  return box.width + box.marginY;
}
