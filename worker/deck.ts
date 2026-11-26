import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import sharp from "sharp";
import { captionFontFamily } from "@/lib/video-language";
import { run } from "@/worker/exec";

export async function deckFrames(file: string, dir: string) {
  const lower = file.toLowerCase();
  if (lower.endsWith(".docx")) return docxPages(file, dir);
  if (lower.endsWith(".pdf")) return pdfPages(file, dir);
  if (lower.endsWith(".pptx")) return pptxPages(file, dir);
  return pdfPages(file, dir);
}

async function docxPages(file: string, dir: string) {
  const zip = await JSZip.loadAsync(await readFile(file));
  const xml = (await zip.files["word/document.xml"]?.async("text")) ?? "";
  const lines = Array.from(xml.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g))
    .map((match) => decode(match[1] ?? ""))
    .filter(Boolean)
    .slice(0, 6);
  const title = lines[0] || "Document";
  const bullets = lines.slice(1, 5);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg">
  <rect width="1920" height="1080" fill="#f7f1e8"/>
  <rect x="0" y="0" width="18" height="1080" fill="#2563EB"/>
  <text x="96" y="220" font-family="${captionFontFamily}" font-size="72" fill="#1c1915">${escapeXml(title)}</text>
  ${bullets
    .map(
      (line, lineIndex) =>
        `<text x="110" y="${360 + lineIndex * 90}" font-family="${captionFontFamily}" font-size="36" fill="#3d3832">${escapeXml(line)}</text>`,
    )
    .join("")}
  <text x="96" y="1000" font-family="${captionFontFamily}" font-size="24" fill="#5c564c">XOOMOTION · document</text>
</svg>`;
  const target = path.join(dir, "deck-1.png");
  await writeFile(target, await sharp(Buffer.from(svg)).png().toBuffer());
  return [target];
}

async function pdfPages(file: string, dir: string) {
  const prefix = path.join(dir, "deck");
  await run("pdftoppm", ["-png", "-r", "140", file, prefix]);
  const names = (await readdir(dir))
    .filter((name) => name.startsWith("deck-") && name.endsWith(".png"))
    .sort((a, b) => pageNumber(a) - pageNumber(b));
  return names.map((name) => path.join(dir, name));
}

async function pptxPages(file: string, dir: string) {
  const zip = await JSZip.loadAsync(await readFile(file));
  const names = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => pageNumber(a) - pageNumber(b));
  const pages: string[] = [];
  for (const [index, name] of names.entries()) {
    const xml = await zip.files[name]!.async("text");
    const lines = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g))
      .map((match) => decode(match[1] ?? ""))
      .filter(Boolean)
      .slice(0, 6);
    const title = lines[0] || `Slide ${index + 1}`;
    const bullets = lines.slice(1, 5);
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg">
  <rect width="1920" height="1080" fill="#f7f1e8"/>
  <rect x="0" y="0" width="18" height="1080" fill="#e23d2b"/>
  <text x="96" y="220" font-family="${captionFontFamily}" font-size="72" fill="#1c1915">${escapeXml(title)}</text>
  ${bullets
    .map(
      (line, lineIndex) =>
        `<text x="110" y="${360 + lineIndex * 90}" font-family="${captionFontFamily}" font-size="36" fill="#3d3832">${escapeXml(line)}</text>`,
    )
    .join("")}
  <text x="96" y="1000" font-family="${captionFontFamily}" font-size="24" fill="#5c564c">XOOMOTION · slide ${index + 1}</text>
</svg>`;
    const target = path.join(dir, `deck-${index + 1}.png`);
    await writeFile(target, await sharp(Buffer.from(svg)).png().toBuffer());
    pages.push(target);
  }
  if (pages.length === 0) {
    const target = path.join(dir, "deck-1.png");
    await writeFile(
      target,
      await sharp({
        create: { width: 1920, height: 1080, channels: 3, background: "#f7f1e8" },
      })
        .png()
        .toBuffer(),
    );
    pages.push(target);
  }
  return pages;
}

function pageNumber(name: string) {
  return Number(name.match(/(\d+)/)?.[1] ?? 0);
}

function decode(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#10;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
