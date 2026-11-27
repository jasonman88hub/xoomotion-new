/**
 * Picks a page crop for each spoken line.
 * Content sections come first. A footer or link list is used only when the
 * page has no content section, and then only once. The same section may
 * return, but the scroll position and zoom change so the crop does not.
 */

export type PageRegion = {
  id: number;
  text: string;
  top: number;
  height: number;
  kind: "content" | "links";
};

/** A footer, a FAQ block, or a dense set of short links. */
export function regionKind(input: { label: string; text: string; anchors: number }): "content" | "links" {
  if (/^footer$/i.test(input.label) || /\bfaq\b|常见问题|常見問題/i.test(`${input.label} ${input.text.slice(0, 80)}`)) return "links";
  if (input.anchors >= 6 && input.text.length / Math.max(1, input.anchors) < 48) return "links";
  const lines = input.text
    .split(/\n|(?<=[。？?])/)
    .map((line) => line.trim())
    .filter((line) => line.length > 1);
  const short = lines.filter((line) => line.length < 40).length;
  if (lines.length >= 6 && short / lines.length > 0.75) return "links";
  return "content";
}

export type ShotPlan = {
  regionId: number;
  /** 0 is the top of the region. 1 is the bottom. */
  scroll: number;
  zoom: boolean;
};

const STOP = new Set([
  "the", "and", "for", "with", "you", "your", "this", "that", "from", "are", "was",
  "have", "has", "into", "about", "more", "than", "they", "them", "our", "not", "but",
  "its", "can", "will", "的", "了", "在", "是", "和", "与", "或", "就", "也", "都", "而", "被",
]);

export function assignSectionCrops(lines: string[], regions: PageRegion[]): ShotPlan[] {
  const content = regions.filter((region) => region.kind === "content").sort((left, right) => left.top - right.top);
  const links = regions.filter((region) => region.kind === "links").sort((left, right) => left.top - right.top);
  const pool = content.length > 0 ? content : links.slice(0, 1);
  if (pool.length === 0 || lines.length === 0) return [];
  let lastId = -1;
  let lastScroll = -1;
  let zoom = false;
  let linkUses = 0;
  const uses = new Map<number, number>();
  return lines.map((line, index) => {
    const ranked = [...pool].sort((left, right) => scoreLine(line, right.text) - scoreLine(line, left.text) || left.top - right.top);
    const positive = ranked.filter((region) => scoreLine(line, region.text) > 0);
    let pick = positive.find((region) => region.id !== lastId) ?? positive[0];
    if (!pick) {
      const previous = pool.findIndex((region) => region.id === lastId);
      pick = pool[(previous + 1) % pool.length] ?? pool[0];
    }
    if (!pick) pick = pool[0]!;
    if (pick.kind === "links") {
      if (linkUses >= 1 && content.length > 0) {
        pick = content[index % content.length] ?? pick;
      } else {
        linkUses += 1;
      }
    }
    const seen = uses.get(pick.id) ?? 0;
    let scroll = seen === 0 ? 0.08 : seen === 1 ? 0.62 : 0.34;
    if (pick.id === lastId && Math.abs(scroll - lastScroll) < 0.25) scroll = lastScroll < 0.4 ? 0.72 : 0.1;
    zoom = !zoom;
    uses.set(pick.id, seen + 1);
    lastId = pick.id;
    lastScroll = scroll;
    return { regionId: pick.id, scroll, zoom };
  });
}

function scoreLine(line: string, region: string) {
  const want = new Set(tokens(line));
  if (want.size === 0) return 0;
  let hits = 0;
  for (const token of tokens(region)) {
    if (!want.has(token)) continue;
    hits += token.length >= 4 || /^\d/.test(token) ? 2 : 1;
  }
  return hits;
}

function tokens(text: string) {
  const out: string[] = [];
  for (const word of text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []) {
    if (!STOP.has(word)) out.push(word);
  }
  for (const run of text.match(/\p{Script=Han}+/gu) ?? []) {
    if (STOP.has(run)) continue;
    if (run.length < 2) {
      out.push(run);
      continue;
    }
    for (let index = 0; index < run.length - 1; index += 1) out.push(run.slice(index, index + 2));
  }
  return out;
}
