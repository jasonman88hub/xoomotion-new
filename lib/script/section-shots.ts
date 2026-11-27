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
  /** Hero, a photo or stats card, or an ordinary heading block. */
  visual?: "hero" | "card" | "section";
};

/** A spoken line about a client, a result, or a counted outcome. */
export function asksForResult(line: string) {
  return (
    /\d+\s*(?:days?|天)/i.test(line) ||
    /top\s*(?:\d|three)|前[一二三]/i.test(line) ||
    /testimonial|case study|客户|案例|厂家|maker|institution/i.test(line)
  );
}

function showsResult(text: string) {
  return (
    /\d+\s*(?:days?|天)/i.test(text) ||
    /top\s*(?:\d|three)|前[一二三]/i.test(text) ||
    /testimonial|case study|客户|案例|成果/i.test(text)
  );
}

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
  const hero = pool.find((region) => region.visual === "hero") ?? pool[0]!;
  const used = new Set<number>();
  let zoom = false;
  return lines.map((line, index) => {
    const isClose = index === lines.length - 1;
    const unused = pool.filter((region) => !used.has(region.id));
    let pick = chooseRegion(line, unused, hero);
    if (!pick && isClose) pick = hero;
    if (!pick) pick = unused[0] ?? hero;
    const repeated = used.has(pick.id);
    used.add(pick.id);
    zoom = !zoom;
    return { regionId: pick.id, scroll: repeated ? 0.2 : 0.08, zoom };
  });
}

function chooseRegion(line: string, unused: PageRegion[], hero: PageRegion) {
  if (unused.length === 0) return undefined;
  if (asksForResult(line)) {
    const results = unused.filter((region) => showsResult(region.text));
    const cards = results.filter((region) => region.visual === "card");
    if (cards.length > 0) return best(line, cards);
    if (results.length > 0) return best(line, results);
    const stats = unused.filter((region) => region.visual === "card");
    if (stats.length > 0) return best(line, stats);
    return unused.find((region) => region.id === hero.id) ?? unused[0];
  }
  const positive = unused.filter((region) => scoreLine(line, region.text) > 0);
  if (positive.length > 0) return best(line, positive);
  return unused[0];
}

function best(line: string, regions: PageRegion[]) {
  return [...regions].sort((left, right) => scoreLine(line, right.text) - scoreLine(line, left.text) || left.top - right.top)[0];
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
