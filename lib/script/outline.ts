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
  const siteName = htmlSiteName(html);
  return {
    url,
    title,
    description,
    ...(siteName ? { siteName } : {}),
    headings: htmlHeadings(html),
    capture: htmlCapture(html),
  };
}

export function outlineFromExtracted(input: {
  url: string;
  title: string;
  description: string;
  headings: string[];
  text: string;
  nav?: string[];
  sections?: string[];
  footer?: string[];
}): PageOutline {
  const headings = input.headings.map((heading) => heading.trim()).filter(Boolean).slice(0, 24);
  const lines = input.text
    .split(/(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 2)
    .slice(0, 40);
  const title = input.title.trim() || lines[0] || input.url;
  const description = (input.description.trim() || input.text.trim() || title).slice(0, 500);
  const capture = uniqueLines([
    input.description,
    ...(input.nav ?? []),
    ...(input.sections ?? []),
    ...(input.footer ?? []),
    ...lines,
  ]);
  return {
    url: input.url,
    title,
    description,
    headings: headings.length > 0 ? headings : lines.slice(0, 8),
    capture,
  };
}

function htmlSiteName(html: string) {
  return decode(
    html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([\s\S]*?)["']/i)?.[1] ??
      html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+property=["']og:site_name["']/i)?.[1] ??
      "",
  );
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
    .slice(0, 40);
}

function isChromeHeading(value: string) {
  return /^(home|menu|about|contact|log ?in|sign ?in|sign ?up|privacy|terms|cookies?|subscribe|首页|登录|注册|隐私|条款)$/i.test(value.trim());
}

const captureNoise =
  /^(home|menu|log ?in|sign ?in|sign ?up|register|privacy|privacy policy|terms|terms of service|cookies?|cookie policy|subscribe|follow us|all rights reserved|search|skip to content|facebook|twitter|linkedin|instagram)$/i;

function htmlCapture(html: string) {
  return uniqueLines([
    htmlSiteName(html),
    htmlDescription(html),
    htmlOg(html),
    ...htmlNav(html),
    ...htmlSections(html),
    ...htmlFooter(html),
  ]).slice(0, 160);
}

function htmlOg(html: string) {
  return decode(
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["']/i)?.[1] ??
      html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+property=["']og:description["']/i)?.[1] ??
      "",
  );
}

function htmlNav(html: string) {
  const nav = html.match(/<nav\b[\s\S]*?<\/nav>/i)?.[0] ?? "";
  return textItems(nav, /<(?:a|button|li|h[1-3])[^>]*>([\s\S]*?)<\/(?:a|button|li|h[1-3])>/gi);
}

function htmlFooter(html: string) {
  const footer = html.match(/<footer\b[\s\S]*?<\/footer>/i)?.[0] ?? "";
  return textItems(footer, /<(?:a|p|li|h[1-3])[^>]*>([\s\S]*?)<\/(?:a|p|li|h[1-3])>/gi);
}

function htmlSections(html: string) {
  const body = html.replace(/<(nav|script|style|footer)\b[\s\S]*?<\/\1>/gi, " ");
  const matches = Array.from(body.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi));
  const lines: string[] = [];
  for (let index = 0; index < matches.length; index += 1) {
    const heading = decode(matches[index]?.[1] ?? "");
    if (!heading || captureNoise.test(heading)) continue;
    lines.push(heading);
    const start = (matches[index]?.index ?? 0) + (matches[index]?.[0].length ?? 0);
    const end = matches[index + 1]?.index ?? body.length;
    const following = decode(body.slice(start, end)).slice(0, 900);
    if (following.length > 24) lines.push(following);
  }
  return lines;
}

function textItems(html: string, pattern: RegExp) {
  return Array.from(html.matchAll(pattern))
    .map((match) => decode(match[1] ?? ""))
    .filter((line) => line.length > 1 && !captureNoise.test(line));
}

function uniqueLines(lines: string[]) {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const line of lines) {
    const text = line.replace(/\s+/g, " ").trim();
    const key = text.toLowerCase();
    if (text.length < 2 || seen.has(key)) continue;
    seen.add(key);
    kept.push(text);
  }
  return kept;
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
    const capture = slides.flatMap((slide) => [slide.title, ...slide.body, slide.notes].map((line) => line.trim()).filter(Boolean));
    return {
      url: filename,
      title: deckTitle(filename, slides[0]?.title),
      description: slides
        .map((slide) => [slide.title, slide.notes, ...slide.body].filter(Boolean).join(". "))
        .filter(Boolean)
        .join(" ")
        .slice(0, 8000),
      headings: slides.map((slide) => slide.notes || slide.title).filter(Boolean),
      capture,
      slideCount: slides.length,
      slides,
    };
  }
  if (lower.endsWith(".pdf")) {
    const text = await readPdfText(bytes);
    const pages = text.split("\f").map((page) => page.trim()).filter(Boolean);
    if (pages.length === 0) throw new OutlineLimitError("empty");
    if (pages.length > DOC_MAX_PAGES) throw new OutlineLimitError("pages");
    const lines = pages.flatMap((page) => page.split("\n").map((line) => line.trim()).filter((line) => line.length > 2)).slice(0, 80);
    return {
      url: filename,
      title: lines[0] || filename,
      description: lines.slice(0, 3).join(" "),
      headings: lines.slice(0, 12),
      capture: lines,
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

const slideSection =
  /^(problem|solution|why now|market|traction|team|the ask|ask|findings|agenda|thank you|introduction|overview|summary|step\s*\d+|warning)$/i;

function deckTitle(filename: string, firstSlide: string | undefined) {
  const stem = fileStem(filename);
  const first = (firstSlide ?? "").trim();
  if (!first || slideSection.test(first)) return stem || first || filename;
  if (first.split(/\s+/).length <= 4 && !/[.!?。]$/.test(first)) return first;
  return stem || first;
}

function fileStem(filename: string) {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  const stem = base.replace(/\.(pptx|ppt|pdf|docx|doc|txt)$/i, "").replace(/[-_]+/g, " ").trim();
  if (!stem || stem.toLowerCase() === base.toLowerCase()) return "";
  return stem.charAt(0).toUpperCase() + stem.slice(1);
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
  const tables = Array.from(html.value.matchAll(/<table[\s\S]*?<\/table>/gi))
    .map((match) => decode(match[0] ?? ""))
    .filter((line) => line.length > 2);
  const lines = headings.length > 0 ? headings : paragraphs;
  if (lines.length === 0 && tables.length === 0) throw new OutlineLimitError("empty");
  const pages = Math.max(1, Math.ceil((headings.length > 0 ? headings.length : paragraphs.length) / 2));
  if (pages > DOC_MAX_PAGES) throw new OutlineLimitError("pages");
  const intro = paragraphs.slice(0, 2);
  const conclusion = paragraphs.length > 4 ? paragraphs.slice(-2) : [];
  return {
    url: filename,
    title: lines[0] || filename,
    description: paragraphs.slice(0, 3).join(" ") || lines[0] || filename,
    headings: lines.slice(0, 12),
    capture: uniqueLines([...headings, ...intro, ...conclusion, ...tables, ...paragraphs]).slice(0, 80),
    slideCount: pages,
  };
}
