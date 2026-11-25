export type CrawlTarget = {
  domain: string;
  homepage: string;
  title: string;
  description: string;
};

const CONTACT = /\/(contact|contact-us|contacts|about|about-us|team|our-team|company|impressum)(\/|$)/i;

export function parseSeedUrls(text: string) {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const chunk of text.split(/[\s,;]+/)) {
    const trimmed = chunk.trim();
    if (!trimmed || trimmed.toLowerCase() === "url") continue;
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let url: URL;
    try {
      url = new URL(withProtocol);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") continue;
    if (!url.hostname.includes(".")) continue;
    url.hash = "";
    const key = url.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(key);
  }
  return found;
}

export function domainOf(url: string) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function buildTargets(
  urls: string[],
  hits: { url: string; title?: string; description?: string }[],
  limit: number,
): CrawlTarget[] {
  const targets = new Map<string, CrawlTarget>();
  const add = (raw: string, title = "", description = "") => {
    if (targets.size >= limit && !domainOf(raw)) return;
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return;
    }
    const domain = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!domain.includes(".")) return;
    const existing = targets.get(domain);
    if (existing) {
      if (!existing.title && title) existing.title = title;
      if (!existing.description && description) existing.description = description;
      return;
    }
    if (targets.size >= limit) return;
    const homepage = `${url.protocol}//${url.host}/`;
    targets.set(domain, {
      domain,
      homepage,
      title: title.slice(0, 200),
      description: description.slice(0, 400),
    });
  };
  for (const url of urls) add(url);
  for (const hit of hits) add(hit.url, hit.title ?? "", hit.description ?? "");
  return [...targets.values()];
}

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function meta(html: string, key: string) {
  const patterns = [
    new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]+content=["']([^"']*)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${key}["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeEntities(match[1]);
  }
  return "";
}

export function pageSignals(html: string, domain: string) {
  const title = decodeEntities(html.match(/<title[^>]*>([^<]{1,200})<\/title>/i)?.[1] ?? "");
  const site = meta(html, "og:site_name");
  const description = meta(html, "description") || meta(html, "og:description");
  const company = (site || title || domain).replace(/\s+[|–—-]\s+.*$/, "").slice(0, 160);
  return {
    title: title.slice(0, 200),
    company: company || domain,
    snippet: description.slice(0, 400),
  };
}

export function contactLinks(html: string, homepage: string, limit: number) {
  let base: URL;
  try {
    base = new URL(homepage);
  } catch {
    return [];
  }
  const found: string[] = [];
  const seen = new Set<string>();
  const add = (raw: string) => {
    if (found.length >= limit) return;
    let url: URL;
    try {
      url = new URL(raw, base);
    } catch {
      return;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    if (url.hostname.toLowerCase().replace(/^www\./, "") !== base.hostname.toLowerCase().replace(/^www\./, "")) return;
    if (!CONTACT.test(url.pathname)) return;
    url.hash = "";
    const key = url.toString();
    if (seen.has(key)) return;
    seen.add(key);
    found.push(key);
  };
  for (const match of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) add(match[1] ?? "");
  for (const path of ["/contact", "/contact-us", "/about", "/about-us", "/team", "/our-team", "/impressum"]) {
    add(path);
  }
  return found;
}

export function firecrawlHits(payload: unknown) {
  const data = payload && typeof payload === "object" && "data" in payload ? payload.data : payload;
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && "web" in data && Array.isArray(data.web)
      ? data.web
      : [];
  const hits: { url: string; title: string; description: string }[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const record = item as { url?: unknown; title?: unknown; description?: unknown };
    if (typeof record.url !== "string" || !record.url.startsWith("http")) continue;
    hits.push({
      url: record.url,
      title: typeof record.title === "string" ? record.title : "",
      description: typeof record.description === "string" ? record.description : "",
    });
  }
  return hits;
}
