import sharp from "sharp";

export type Box = { x: number; y: number; width: number; height: number };
export type FrameSize = { width: number; height: number };

export async function frameScene(input: {
  png: Buffer;
  caption: string;
  size: FrameSize;
  box?: Box | null;
}) {
  const { width, height } = input.size;
  const base = await sharp(input.png)
    .resize(width, height, { fit: "cover", position: "attention" })
    .png()
    .toBuffer();
  const overlay = captionSvg({
    width,
    height,
    caption: input.caption,
    box: input.box,
  });
  return sharp(base).composite([{ input: overlay, top: 0, left: 0 }]).png().toBuffer();
}

export async function endCardPng(input: {
  size: FrameSize;
  headline: string;
  url: string;
  contact: string;
  logoText: string;
  logoPng?: Buffer | null;
}) {
  const { width, height } = input.size;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#07111f"/>
  <rect x="48" y="48" width="${width - 96}" height="${height - 96}" rx="28" fill="none" stroke="#2563eb" stroke-width="4"/>
  <text x="96" y="${Math.round(height * 0.38)}" fill="#67e8f9" font-family="Noto Sans CJK SC, Noto Sans, sans-serif" font-size="${width > height ? 28 : 24}" letter-spacing="4">${xml(input.logoText)}</text>
  <text x="96" y="${Math.round(height * 0.5)}" fill="#f8fafc" font-family="Noto Sans CJK SC, Noto Sans, sans-serif" font-size="${width > height ? 72 : 56}">${xml(input.headline)}</text>
  <text x="96" y="${Math.round(height * 0.64)}" fill="#f4efe6" font-family="Noto Sans CJK SC, Noto Sans, sans-serif" font-size="${width > height ? 32 : 28}">${xml(input.url)}</text>
  <text x="96" y="${Math.round(height * 0.72)}" fill="#d9d0c2" font-family="Noto Sans CJK SC, Noto Sans, sans-serif" font-size="${width > height ? 28 : 24}">${xml(input.contact)}</text>
</svg>`;
  let image = sharp(Buffer.from(svg)).png();
  if (input.logoPng) {
    const logo = await sharp(input.logoPng).resize(180, 180, { fit: "inside" }).png().toBuffer();
    image = sharp(await image.toBuffer()).composite([{ input: logo, top: 80, left: width - 280 }]);
  }
  return image.png().toBuffer();
}

function captionSvg(input: { width: number; height: number; caption: string; box?: Box | null }) {
  const portrait = input.height > input.width;
  const bar = portrait ? Math.round(input.height * 0.16) : 140;
  const fontSize = portrait ? 40 : 36;
  const lines = wrap(input.caption, portrait ? 16 : 40).slice(0, 3);
  const text = lines
    .map((line, index) => {
      const y = input.height - bar + 70 + index * (fontSize + 12);
      return `<text x="64" y="${y}" fill="#f4efe6" font-family="Noto Sans CJK SC, Noto Sans CJK TC, Noto Sans, sans-serif" font-size="${fontSize}">${xml(line)}</text>`;
    })
    .join("");
  const highlight = input.box
    ? `<rect x="${clamp(input.box.x, 0, input.width)}" y="${clamp(input.box.y, 0, input.height)}" width="${clamp(input.box.width, 0, input.width)}" height="${clamp(input.box.height, 0, input.height)}" rx="12" fill="none" stroke="#2563eb" stroke-width="8"/>`
    : "";
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="${input.width}" height="${input.height}" xmlns="http://www.w3.org/2000/svg">
  ${highlight}
  <rect x="0" y="${input.height - bar}" width="${input.width}" height="${bar}" fill="#07111f" fill-opacity="0.9"/>
  ${text}
</svg>`);
}

function wrap(text: string, maxChars: number) {
  const value = text.replace(/\s+/g, " ").trim();
  if (!value) return [""];
  const cjk = (value.match(/[^\u0000-\u007f]/g) ?? []).length > value.length * 0.3;
  if (cjk) {
    const lines = [];
    for (let index = 0; index < value.length; index += maxChars) lines.push(value.slice(index, index + maxChars));
    return lines;
  }
  const words = value.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines;
}

function xml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
