export type AnswerPart = { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

export const PUBLIC_SITE_ORIGIN = "https://xoomotion.com";

const LOCALE_PATH = String.raw`/(?:en|zh-CN|zh-TW|ja|ko|th|vi|es|pt|ar|ru|sv)(?:/[A-Za-z0-9_~-]+)*`;
const TOKEN = new RegExp(
  String.raw`\[([^\]\n]+)\]\(([^)\s]+)\)|https://xoomotion\.com(${LOCALE_PATH})|(${LOCALE_PATH})(?![A-Za-z0-9._~-])`,
  "g",
);

/** A same-site path. External and protocol-relative URLs stay as text. */
export function isSitePath(href: string) {
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  if (href.includes("..") || href.includes("\\") || /[\s<>"]/.test(href)) return false;
  return true;
}

export function absoluteSiteUrl(href: string) {
  if (href.startsWith(`${PUBLIC_SITE_ORIGIN}/`)) return href;
  if (!isSitePath(href)) return null;
  return `${PUBLIC_SITE_ORIGIN}${href}`;
}

export function answerParts(text: string): AnswerPart[] {
  const parts: AnswerPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push({ kind: "text", text: text.slice(cursor, index) });
    const label = match[1];
    const markdownHref = match[2];
    const absolutePath = match[3];
    const barePath = match[4];
    if (label !== undefined && markdownHref !== undefined) {
      const href = absoluteSiteUrl(markdownHref);
      if (href) {
        const visible = absoluteSiteUrl(label) ?? label;
        parts.push({ kind: "link", text: visible, href });
      } else parts.push({ kind: "text", text: label });
    } else {
      const path = absolutePath ?? barePath ?? "";
      const href = absolutePath ? `${PUBLIC_SITE_ORIGIN}${absolutePath}` : absoluteSiteUrl(path);
      if (href) parts.push({ kind: "link", text: href, href });
    }
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parts.push({ kind: "text", text: text.slice(cursor) });
  if (parts.length === 0) parts.push({ kind: "text", text });
  return parts;
}
