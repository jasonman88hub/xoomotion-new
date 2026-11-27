import { generatorSupport } from "@/lib/script/pipeline";
import type { PageOutline, VideoLanguage } from "@/lib/script/types";
import { BlockedUrlError } from "@/lib/url-guard";

/** Extra same-site pages after the landing page. */
export const MAX_NAV_FOLLOWS = 3;

export type NavLink = { text: string; href: string };

const preferred = [
  { pattern: /pric|plan|billing|quote|定价|价格|方案|收费|料金|요금|precio|preço|цена/i, score: 50 },
  { pattern: /feature|product|platform|solution|capabilit|产品|功能|平台|サービス|기능|producto|продукт/i, score: 40 },
  { pattern: /about|company|story|who-we|团队|关于|会社|회사|empresa|компании/i, score: 30 },
  { pattern: /case|customer|客户|案例|事例/i, score: 25 },
];

const utility = /login|log-in|sign[\s-]?in|sign[\s-]?up|signup|register|account|cart|checkout|privacy|terms|cookie|legal/i;

export function pickNavLinks(pageUrl: string, links: NavLink[], limit = MAX_NAV_FOLLOWS) {
  let origin: URL;
  try {
    origin = new URL(pageUrl);
  } catch {
    return [];
  }
  const seen = new Set<string>([canonical(origin)]);
  const ranked: { url: string; score: number; index: number }[] = [];
  links.forEach((link, index) => {
    let url: URL;
    try {
      url = new URL(link.href, pageUrl);
    } catch {
      return;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (url.username || url.password) return;
    if (isPrivateHost(url.hostname) || !sameSite(origin, url)) return;
    url.hash = "";
    const key = canonical(url);
    if (seen.has(key)) return;
    if (utility.test(`${url.pathname} ${link.text}`)) return;
    seen.add(key);
    ranked.push({ url: url.toString(), score: scoreLink(url, link.text), index });
  });
  ranked.sort((left, right) => right.score - left.score || left.index - right.index);
  return ranked.slice(0, limit).map((item) => item.url);
}

export function mergePageOutlines(pages: PageOutline[]): PageOutline {
  const first = pages[0];
  if (!first) throw new Error("No page was read");
  const seen = new Set<string>();
  const headings: string[] = [];
  const capture: string[] = [];
  const add = (value: string | undefined, bucket: string[]) => {
    const line = (value ?? "").replace(/\s+/g, " ").trim();
    const key = line.toLowerCase();
    if (line.length < 2 || seen.has(key)) return;
    seen.add(key);
    bucket.push(line);
  };
  for (const page of pages) {
    for (const heading of page.headings) add(heading, headings);
    add(page.description, capture);
    for (const line of page.capture ?? []) add(line, capture);
  }
  return {
    url: first.url,
    title: first.title,
    description: first.description,
    headings,
    ...(first.siteName ? { siteName: first.siteName } : {}),
    capture,
  };
}

export type SiteRead = {
  blocked: boolean;
  outline: PageOutline | null;
  links: NavLink[];
};

/**
 * Read the landing page, then up to three same-site nav links, and stop when
 * the script generator can fill the tier. Pages that are blocked are skipped.
 */
export async function collectSitePages(input: {
  startUrl: string;
  maxSeconds?: number;
  language?: VideoLanguage;
  read: (url: string) => Promise<SiteRead>;
  pause?: () => Promise<void>;
  allow?: (url: string) => Promise<void>;
}) {
  const maxSeconds = input.maxSeconds ?? 60;
  const language = input.language ?? "en";
  const pause = input.pause ?? (async () => undefined);
  const allow = input.allow ?? (async () => undefined);
  const visited: string[] = [];
  const outlines: PageOutline[] = [];
  let queue: string[] = [];
  let queued = false;

  const visit = async (url: string, first: boolean) => {
    await allow(url);
    if (!first) await pause();
    const page = await input.read(url);
    visited.push(url);
    if (page.blocked || !page.outline) {
      if (first) throw new Error(`Could not read ${url} (blocked)`);
      return;
    }
    outlines.push(page.outline);
    if (!queued) {
      queue = pickNavLinks(input.startUrl, page.links);
      queued = true;
    }
  };

  await visit(input.startUrl, true);
  for (const url of queue) {
    if (generatorSupport(mergePageOutlines(outlines), language, maxSeconds).enough) break;
    try {
      await visit(url, false);
    } catch (error) {
      if (error instanceof BlockedUrlError) continue;
      throw error;
    }
  }
  return { outline: mergePageOutlines(outlines), visited };
}

function scoreLink(url: URL, text: string) {
  const blob = `${url.pathname} ${text}`;
  let score = 0;
  for (const item of preferred) {
    if (item.pattern.test(blob)) score = Math.max(score, item.score);
  }
  return score;
}

function sameSite(left: URL, right: URL) {
  return left.hostname.replace(/^www\./i, "").toLowerCase() === right.hostname.replace(/^www\./i, "").toLowerCase();
}

function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase();
  return host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal");
}

function canonical(url: URL) {
  const copy = new URL(url.href);
  copy.hash = "";
  copy.hostname = copy.hostname.replace(/^www\./i, "").toLowerCase();
  if (copy.pathname.length > 1 && copy.pathname.endsWith("/")) copy.pathname = copy.pathname.slice(0, -1);
  return copy.toString();
}
