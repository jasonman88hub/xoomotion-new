import { outreachConfig } from "@/lib/outreach/config";
import { firecrawlHits } from "@/lib/outreach/discover";
import { readEnv } from "@/lib/env";

export async function searchSeeds(query: string) {
  const trimmed = query.trim();
  const key = readEnv("FIRECRAWL_API_KEY");
  if (!trimmed) return { hits: [] as { url: string; title: string; description: string }[], note: "" };
  if (!key) return { hits: [], note: "FIRECRAWL_API_KEY is not set. Using pasted URLs only." };
  try {
    const response = await fetch("https://api.firecrawl.dev/v1/search", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ query: trimmed, limit: outreachConfig().searchLimit }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return { hits: [], note: `Search failed (${response.status}). Using pasted URLs only.` };
    const payload: unknown = await response.json();
    return { hits: firecrawlHits(payload), note: "" };
  } catch {
    return { hits: [], note: "Search request failed. Using pasted URLs only." };
  }
}
