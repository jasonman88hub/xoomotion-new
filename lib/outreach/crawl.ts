import { emailDomain, extractEmails, isFreeWebmail, keepBusinessEmails } from "@/lib/outreach/emails";
import { contactLinks, pageSignals } from "@/lib/outreach/discover";
import { fetchPublicText, type FetchedPage } from "@/lib/outreach/http";
import { robotsAllows, robotsDelayMs } from "@/lib/outreach/robots";

export type CrawledEmail = { email: string; personal: boolean; sourceUrl: string };

export type CrawlResult = {
  pages: number;
  emails: CrawledEmail[];
  signals: { title: string; company: string; snippet: string } | null;
  log: string;
};

async function pause(ms: number) {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function crawlSite(input: {
  homepage: string;
  maxPages: number;
  timeoutMs: number;
  delayMs: number;
  flagPersonal: boolean;
  fetchText?: (url: string, timeoutMs: number) => Promise<FetchedPage | null>;
  sleep?: (ms: number) => Promise<void>;
}): Promise<CrawlResult> {
  const fetchText = input.fetchText ?? ((url: string, timeoutMs: number) => fetchPublicText(url, timeoutMs));
  const sleep = input.sleep ?? pause;
  let origin: URL;
  try {
    origin = new URL(input.homepage);
  } catch {
    return { pages: 0, emails: [], signals: null, log: "Invalid homepage." };
  }
  const robots = await fetchText(new URL("/robots.txt", origin).toString(), input.timeoutMs);
  const rules = robots?.body ?? "";
  const delay = Math.min(15_000, Math.max(input.delayMs, robotsDelayMs(rules) ?? 0));
  if (rules && !robotsAllows(rules, "/")) {
    return { pages: 0, emails: [], signals: null, log: "robots.txt disallows the homepage." };
  }
  await sleep(delay);
  const home = await fetchText(origin.toString(), input.timeoutMs);
  if (!home?.body) return { pages: 0, emails: [], signals: null, log: "Homepage was not available." };
  const signals = pageSignals(home.body, origin.hostname.replace(/^www\./, ""));
  const pages = [origin.toString()];
  const chunks = [{ url: origin.toString(), body: home.body }];
  for (const link of contactLinks(home.body, origin.toString(), Math.max(0, input.maxPages - 1))) {
    if (pages.length >= input.maxPages) break;
    const path = new URL(link).pathname;
    if (!robotsAllows(rules, path)) continue;
    await sleep(delay);
    const page = await fetchText(link, input.timeoutMs);
    if (!page?.body) continue;
    pages.push(link);
    chunks.push({ url: link, body: page.body });
  }
  const found = new Map<string, CrawledEmail>();
  for (const chunk of chunks) {
    const emails = keepBusinessEmails(extractEmails(chunk.body), input.flagPersonal);
    for (const email of emails) {
      if (found.has(email)) continue;
      found.set(email, { email, personal: isFreeWebmail(email), sourceUrl: chunk.url });
    }
  }
  return {
    pages: pages.length,
    emails: [...found.values()],
    signals,
    log: `Fetched ${pages.length} page(s) on ${emailDomain(`x@${origin.hostname}`)}. ${found.size} address(es).`,
  };
}
