import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import sharp from "sharp";
import { run } from "@/worker/exec";

/** Logo embedded on the first slide or page. Raster pages fall back to the first small image. */
export async function logoFromOfficeFile(filePath: string) {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".pptx")) return logoFromPptx(await readFile(filePath));
  if (lower.endsWith(".docx")) return logoFromDocx(await readFile(filePath));
  if (lower.endsWith(".pdf")) return logoFromPdf(filePath);
  return null;
}

export async function logoFromPptx(bytes: Buffer) {
  const zip = await JSZip.loadAsync(bytes);
  const rels = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(name))
    .sort((left, right) => slideNumber(left) - slideNumber(right));
  const first = rels[0];
  if (!first) return null;
  return imagesFromRels(zip, first);
}

export async function logoFromDocx(bytes: Buffer) {
  const zip = await JSZip.loadAsync(bytes);
  const headers = Object.keys(zip.files)
    .filter((name) => /^word\/_rels\/header\d+\.xml\.rels$/.test(name))
    .sort();
  for (const header of headers) {
    const logo = await imagesFromRels(zip, header);
    if (logo) return logo;
  }
  return imagesFromRels(zip, "word/_rels/document.xml.rels");
}

async function imagesFromRels(zip: JSZip, relsPath: string) {
  const xml = await zip.file(relsPath)?.async("text");
  if (!xml) return null;
  const preferred: Buffer[] = [];
  const rest: Buffer[] = [];
  for (const target of imageTargets(xml)) {
    const resolved = resolveZipPath(relsPath, target);
    const file = zip.file(resolved);
    if (!file) continue;
    const bytes = Buffer.from(await file.async("nodebuffer"));
    if (/logo|icon|brand/i.test(resolved)) preferred.push(bytes);
    else rest.push(bytes);
  }
  if (preferred.length > 0) return pickLogoBuffer(preferred);
  return pickLogoBuffer(rest);
}

async function logoFromPdf(filePath: string) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "cover-pdf-"));
  try {
    const prefix = path.join(dir, "img");
    await run("pdfimages", ["-png", "-f", "1", "-l", "1", filePath, prefix]);
    const names = (await readdir(dir)).filter((name) => name.startsWith("img") && name.endsWith(".png")).sort();
    const buffers: Buffer[] = [];
    for (const name of names) buffers.push(await readFile(path.join(dir, name)));
    return pickLogoBuffer(buffers);
  } catch {
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export function imageTargets(xml: string) {
  const targets: string[] = [];
  for (const match of xml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const attrs = match[1] ?? "";
    const type = /Type="([^"]+)"/.exec(attrs)?.[1] ?? "";
    const target = /Target="([^"]+)"/.exec(attrs)?.[1] ?? "";
    if (type.includes("/image") && target) targets.push(target);
  }
  return targets;
}

export function resolveZipPath(relsPath: string, target: string) {
  const decoded = decodeURIComponent(target.split("?")[0] ?? target).replace(/\\/g, "/");
  if (decoded.startsWith("/")) return decoded.replace(/^\/+/, "");
  const dir = relsPath.split("/").slice(0, -2).join("/");
  const parts = `${dir}/${decoded}`.split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

async function pickLogoBuffer(images: Buffer[]) {
  const scored: { bytes: Buffer; area: number; square: number }[] = [];
  for (const bytes of images) {
    try {
      const meta = await sharp(bytes, { failOn: "none" }).metadata();
      const width = meta.width ?? 0;
      const height = meta.height ?? 0;
      if (width < 16 || height < 16) continue;
      scored.push({
        bytes,
        area: width * height,
        square: Math.min(width, height) / Math.max(width, height),
      });
    } catch {
      // A broken image in the package is skipped.
    }
  }
  if (scored.length === 0) return null;
  const compact = scored.filter((item) => item.area <= 900 * 900);
  const pool = compact.length > 0 ? compact : scored;
  pool.sort((left, right) => right.square - left.square || left.area - right.area);
  return pool[0]?.bytes ?? null;
}

function slideNumber(name: string) {
  return Number(name.match(/(\d+)/)?.[1] ?? 0);
}
