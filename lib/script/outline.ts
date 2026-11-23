import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import type { PageOutline } from "@/lib/script/types";

function decode(text: string) {
  return text
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export async function extractOutline(url: string): Promise<PageOutline> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: { "user-agent": "XOOMOTIONBot/1.0" },
  });
  if (!response.ok) {
    throw new Error(`Could not read ${url} (${response.status})`);
  }
  const html = await response.text();
  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "") || url;
  const description =
    decode(
      html.match(
        /<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i,
      )?.[1] ??
        html.match(
          /<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i,
        )?.[1] ??
        "",
    ) || title;
  const headings = Array.from(html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi))
    .map((match) => decode(match[1] ?? ""))
    .filter((heading) => heading.length > 0)
    .slice(0, 8);
  return { url, title, description, headings };
}

export async function extractUploadOutline(
  filePath: string,
  filename: string,
): Promise<PageOutline & { slideCount: number }> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pptx")) {
    const slides = await readPptxSlides(filePath);
    return {
      url: filename,
      title: slides[0]?.title || filename,
      description: slides.map((slide) => slide.title).filter(Boolean).join(" · "),
      headings: slides.map((slide) => slide.title).filter(Boolean),
      slideCount: Math.max(slides.length, 1),
    };
  }
  if (lower.endsWith(".pdf")) {
    const text = await readPdfText(filePath);
    const lines = text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 2)
      .slice(0, 8);
    return {
      url: filename,
      title: lines[0] || filename,
      description: lines.slice(0, 3).join(" "),
      headings: lines,
      slideCount: Math.max(countPdfPages(text), lines.length > 0 ? 1 : 1),
    };
  }
  return {
    url: filename,
    title: filename,
    description: filename,
    headings: [filename],
    slideCount: 1,
  };
}

async function readPptxSlides(filePath: string) {
  const zip = await JSZip.loadAsync(await readFile(filePath));
  const names = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => slideNumber(a) - slideNumber(b));
  const slides = [];
  for (const name of names) {
    const xml = await zip.files[name]!.async("text");
    const texts = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((match) =>
      decode(match[1] ?? ""),
    );
    slides.push({ title: texts[0] || `Slide ${slides.length + 1}`, lines: texts });
  }
  return slides;
}

function slideNumber(name: string) {
  return Number(name.match(/slide(\d+)/)?.[1] ?? 0);
}

async function readPdfText(filePath: string) {
  return await new Promise<string>((resolve) => {
    const child = spawn("pdftotext", ["-layout", filePath, "-"], { stdio: ["ignore", "pipe", "ignore"] });
    const chunks: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.on("error", () => resolve(""));
    child.on("close", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function countPdfPages(text: string) {
  const breaks = text.split("\f").filter((part) => part.trim().length > 0);
  return Math.max(breaks.length, 1);
}
