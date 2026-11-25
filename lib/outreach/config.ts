import { readEnv } from "@/lib/env";
import { DEFAULT_LOCATION_LINE } from "@/lib/outreach/message";

function num(name: string, fallback: number, min: number, max: number) {
  const raw = readEnv(name);
  const value = raw ? Number(raw) : fallback;
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function outreachConfig() {
  return {
    maxPages: num("OUTREACH_MAX_PAGES", 6, 1, 12),
    timeoutMs: num("OUTREACH_FETCH_TIMEOUT_MS", 8000, 1000, 20_000),
    delayMs: num("OUTREACH_CRAWL_DELAY_MS", 1000, 0, 15_000),
    maxDomains: num("OUTREACH_MAX_DOMAINS", 30, 1, 100),
    searchLimit: num("OUTREACH_SEARCH_LIMIT", 10, 1, 25),
    dailyCap: num("OUTREACH_DAILY_CAP", 50, 1, 2000),
    demoVideoUrl: readEnv("OUTREACH_DEMO_VIDEO_URL") ?? "",
    locationLine: readEnv("OUTREACH_LOCATION") ?? DEFAULT_LOCATION_LINE,
  };
}

export function outreachFrom() {
  return readEnv("OUTREACH_FROM") ?? readEnv("RESEND_FROM") ?? "XOOMOTION <hello@xoomotion.com>";
}

export function resendConfigured() {
  return Boolean(readEnv("RESEND_API_KEY"));
}
