import sharp from "sharp";
import { logoBadgeBox, logoPlateSize } from "@/lib/brand-kit";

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
  const plate = logoPlateSize(logoWidth, logoHeight);
  const backing = await sharp(
    Buffer.from(
      `<svg width="${plate.width}" height="${plate.height}" xmlns="http://www.w3.org/2000/svg"><rect width="${plate.width}" height="${plate.height}" rx="${plate.radius}" ry="${plate.radius}" fill="white" fill-opacity="${plate.opacity}"/></svg>`,
    ),
  )
    .png()
    .toBuffer();
  const badge = await sharp(backing)
    .composite([{ input: resized, left: plate.pad, top: Math.max(0, Math.round((plate.height - logoHeight) / 2)) }])
    .png()
    .toBuffer();
  const left = Math.max(0, width - box.marginX - plate.width);
  const top = Math.max(0, height - box.marginY - plate.height);
  return sharp(frame).composite([{ input: badge, left, top }]).png().toBuffer();
}

export function captionLiftFor(width: number, height: number) {
  const box = logoBadgeBox(width, height);
  const plate = logoPlateSize(box.width, box.width);
  return plate.height + box.marginY;
}
