import mammoth from "mammoth";
import { extractText } from "unpdf";
import JSZip from "jszip";
import { DOC_MAX_PAGES, PPT_MAX_SLIDES } from "@/lib/sources/limits";
import type { SlideDraft } from "@/lib/sources/script";
import type { PageOutline } from "@/lib/script/types";
import { assertPublicHttpUrl } from "@/lib/url-guard";

export class OutlineLimitError extends Error {
  constructor(public code: "slides" | "pages" | "empty") {
    super(code);
  }
}

export type UploadOutline = PageOutline & { slideCount: number; slides?: SlideDraft[] };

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
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, digits: string) => String.fromCodePoint(Number(digits)))
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchPublicPage(url: string) {
  let current = url;
  for (let hop = 0; hop < 4; hop += 1) {
    await assertPublicHttpUrl(current);
    const response = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        accept: "text/html,application/xhtml+xml",
      },
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      current = new URL(location, current).toString();
      continue;
    }
    return response;
  }
  throw new Error(`Could not read ${url} (too many redirects)`);
}

/** Plain fetch was blocked, challenged, or returned no page text. The worker reads it in Chromium. */
export class BrowserOutlineNeeded extends Error {
  constructor(public url: string) {
    super("browser");
  }
}

export function isBrowserChallenge(html: string) {
  return /cf-browser-verification|challenge-platform|cf-mitigated|cdn-cgi\/challenge|Just a moment|Checking your browser|Enable JavaScript and cookies|Attention Required/i.test(
    html,
  );
}

export function pageNeedsBrowser(status: number, html: string) {
  if (status === 401 || status === 403 || status === 429 || status === 503) return true;
  if (isBrowserChallenge(html)) return true;
  return status >= 200 && status < 300 && pageIsEmpty(html);
}

export function pageIsEmpty(html: string) {
  if (decode(html).length >= 40) return false;
  return htmlHeadings(html).length === 0 && htmlDescription(html).length === 0;
}

export function outlineFromHtml(html: string, url: string): PageOutline {
  const title = htmlTitle(html) || url;
  const description = htmlDescription(html) || title;
  return { url, title, description, headings: htmlHeadings(html) };
}

export function outlineFromExtracted(input: {
  url: string;
  title: string;
  description: string;
  headings: string[];
  text: string;
}): PageOutline {
  const headings = input.headings.map((heading) => heading.trim()).filter(Boolean).slice(0, 8);
  const lines = input.text
    .split(/(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 2)
    .slice(0, 8);
  const title = input.title.trim() || lines[0] || input.url;
  const description = (input.description.trim() || input.text.trim() || title).slice(0, 500);
  return {
    url: input.url,
    title,
    description,
    headings: headings.length > 0 ? headings : lines,
  };
}

function htmlTitle(html: string) {
  return decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
}

function htmlDescription(html: string) {
  return decode(
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i)?.[1] ??
      html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i)?.[1] ??
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["']/i)?.[1] ??
      "",
  );
}

function htmlHeadings(html: string) {
  const withoutChrome = html
    .replace(/<(nav|footer|header)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+(?:cookie|consent|privacy)[^>]*>[\s\S]*?<\/[^>]+>/gi, " ");
  return Array.from(withoutChrome.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi))
    .map((match) => decode(match[1] ?? ""))
    .filter((heading) => heading.length > 0 && !isChromeHeading(heading))
    .slice(0, 8);
}

function isChromeHeading(value: string) {
  return /^(home|menu|about|contact|log ?in|sign ?in|sign ?up|privacy|terms|cookies?|subscribe|首页|登录|注册|隐私|条款)$/i.test(value.trim());
}

export async function extractOutline(url: string): Promise<PageOutline> {
  const response = await fetchPublicPage(url);
  const html = await response.text();
  if (pageNeedsBrowser(response.status, html)) throw new BrowserOutlineNeeded(url);
  if (!response.ok) throw new Error(`Could not read ${url} (${response.status})`);
  return outlineFromHtml(html, url);
}

export async function extractUploadOutline(bytes: Buffer, filename: string): Promise<UploadOutline> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pptx")) {
    const slides = await readPptxSlides(bytes);
    if (slides.length === 0) throw new OutlineLimitError("empty");
    if (slides.length > PPT_MAX_SLIDES) throw new OutlineLimitError("slides");
    return {
      url: filename,
      title: slides[0]?.title || filename,
      description: slides.map((slide) => slide.notes || slide.title).filter(Boolean).join(" · ").slice(0, 500),
      headings: slides.map((slide) => slide.notes || slide.title).filter(Boolean),
      slideCount: slides.length,
      slides,
    };
  }
  if (lower.endsWith(".pdf")) {
    const text = await readPdfText(bytes);
    const pages = text.split("\f").map((page) => page.trim()).filter(Boolean);
    if (pages.length === 0) throw new OutlineLimitError("empty");
    if (pages.length > DOC_MAX_PAGES) throw new OutlineLimitError("pages");
    const lines = pages.flatMap((page) => page.split("\n").map((line) => line.trim()).filter((line) => line.length > 2)).slice(0, 12);
    return {
      url: filename,
      title: lines[0] || filename,
      description: lines.slice(0, 3).join(" "),
      headings: lines,
      slideCount: pages.length,
    };
  }
  if (lower.endsWith(".docx")) return docxOutline(bytes, filename);
  throw new OutlineLimitError("empty");
}

async function readPptxSlides(bytes: Buffer) {
  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => slideNumber(a) - slideNumber(b));
  const slides = [];
  for (const name of names) {
    const xml = await zip.files[name]!.async("text");
    const texts = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((match) =>
      decode(match[1] ?? ""),
    );
    const notesName = `ppt/notesSlides/notesSlide${slideNumber(name)}.xml`;
    const notesXml = zip.files[notesName] ? await zip.files[notesName].async("text") : "";
    const notes = Array.from(notesXml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g))
      .map((match) => decode(match[1] ?? ""))
      .filter(Boolean)
      .join(" ");
    slides.push({
      title: texts[0] || `Slide ${slides.length + 1}`,
      body: texts.slice(1, 8),
      notes,
      lines: texts,
    });
  }
  return slides;
}

function slideNumber(name: string) {
  return Number(name.match(/slide(\d+)/)?.[1] ?? 0);
}

export async function readPdfText(bytes: Buffer) {
  const extracted = await extractText(new Uint8Array(bytes), { mergePages: false });
  const pages = Array.isArray(extracted.text) ? extracted.text : [extracted.text];
  return pages.map((page) => page.trim()).filter(Boolean).join("\n\f");
}

async function docxOutline(bytes: Buffer, filename: string): Promise<UploadOutline> {
  const html = await mammoth.convertToHtml({ buffer: bytes });
  const headings = Array.from(html.value.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi))
    .map((match) => decode(match[1] ?? ""))
    .filter(Boolean);
  const paragraphs = Array.from(html.value.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi))
    .map((match) => decode(match[1] ?? ""))
    .filter((line) => line.length > 2);
  const lines = headings.length > 0 ? headings : paragraphs;
  if (lines.length === 0) throw new OutlineLimitError("empty");
  const pages = Math.max(1, Math.ceil((headings.length > 0 ? headings.length : paragraphs.length) / 2));
  if (pages > DOC_MAX_PAGES) throw new OutlineLimitError("pages");
  return {
    url: filename,
    title: lines[0] || filename,
    description: paragraphs.slice(0, 3).join(" ") || lines[0] || filename,
    headings: lines.slice(0, 12),
    slideCount: pages,
  };
}
