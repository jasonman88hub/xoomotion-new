export type AnswerPart = { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

const MARKDOWN_LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/** A same-site path. External and protocol-relative URLs stay as text. */
export function isSitePath(href: string) {
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  if (href.includes("..") || href.includes("\\") || /[\s<>"]/.test(href)) return false;
  return true;
}

export function answerParts(text: string): AnswerPart[] {
  const parts: AnswerPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(MARKDOWN_LINK)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push({ kind: "text", text: text.slice(cursor, index) });
    const label = match[1] ?? "";
    const href = match[2] ?? "";
    if (isSitePath(href)) parts.push({ kind: "link", text: label, href });
    else parts.push({ kind: "text", text: label });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parts.push({ kind: "text", text: text.slice(cursor) });
  if (parts.length === 0) parts.push({ kind: "text", text });
  return parts;
}
