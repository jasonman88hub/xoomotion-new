const STOP = new Set([
  "the", "a", "an", "of", "to", "and", "or", "for", "in", "on", "is", "it", "we", "you", "your",
  "with", "from", "that", "this", "are", "be", "at", "by", "as", "if", "do", "how", "what",
  "which", "can", "i", "my", "me", "our", "does", "did", "will", "about",
]);

const CJK = /[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+/g;

/** Space-separated search text. CJK, kana, hangul, and Thai runs become overlapping bigrams. */
export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  const lower = text.toLowerCase();
  for (const word of lower.match(/[a-z0-9]+(?:[.-][a-z0-9]+)*/g) ?? []) {
    if (word.length < 2 || STOP.has(word)) continue;
    tokens.push(word);
  }
  for (const run of text.match(CJK) ?? []) {
    const chars = Array.from(run);
    if (chars.length === 1) tokens.push(chars[0] ?? "");
    for (let index = 0; index < chars.length - 1; index += 1) {
      tokens.push(`${chars[index] ?? ""}${chars[index + 1] ?? ""}`);
    }
  }
  for (const word of text.match(/[\u0600-\u06ff]{2,}/g) ?? []) tokens.push(word);
  for (const word of lower.match(/[\u0400-\u04ff]{2,}/g) ?? []) tokens.push(word);
  return [...new Set(tokens.filter((token) => token.length > 0))];
}

export function buildSearchText(parts: string[]) {
  return parts.join("\n").replace(/\s+/g, " ").trim();
}

export type RankedArticle = {
  locale: string;
  slug: string;
  title: string;
  body: string;
  tags: string;
  sourcePath: string;
  searchText: string;
};

export function rankArticles<T extends RankedArticle>(articles: T[], query: string, limit: number, preferred?: string): T[] {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0 || limit <= 0) return [];
  const minHits = queryTokens.length >= 4 ? 2 : 1;
  const docs = articles.map((article) => ({
    article,
    tokens: new Set(tokenize(article.searchText || `${article.title}\n${article.body}\n${article.tags}`)),
    title: new Set(tokenize(article.title)),
  }));
  const documentFrequency = new Map<string, number>();
  for (const token of queryTokens) {
    documentFrequency.set(token, docs.filter((doc) => doc.tokens.has(token)).length);
  }
  const scored = docs.flatMap((doc) => {
    let hits = 0;
    let score = 0;
    for (const token of queryTokens) {
      if (!doc.tokens.has(token)) continue;
      hits += 1;
      const foundIn = documentFrequency.get(token) ?? docs.length;
      const rarity = Math.log(1 + docs.length / Math.max(1, foundIn));
      score += rarity * (doc.title.has(token) ? 2 : 1);
    }
    if (hits < minHits) return [];
    if (preferred && doc.article.locale === preferred) score += 0.05;
    return [{ article: doc.article, score }];
  });
  scored.sort((left, right) => right.score - left.score || left.article.slug.localeCompare(right.article.slug));
  return scored.slice(0, limit).map((row) => row.article);
}

export function citationHref(locale: string, sourcePath: string) {
  const origin = "https://xoomotion.com";
  if (!sourcePath) return `${origin}/${locale}`;
  if (sourcePath.startsWith("/llms")) return `${origin}${sourcePath}`;
  const path = sourcePath.startsWith("/") ? sourcePath : `/${sourcePath}`;
  return `${origin}/${locale}${path}`;
}
