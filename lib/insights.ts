import type { UsageLedger } from "@/lib/usage";

export type FunnelCounts = {
  visited: number;
  signups: number;
  drafts: number;
  purchases: number;
  renders: number;
  downloads: number;
};

export type FunnelStep = { id: keyof FunnelCounts; count: number; fromStart: number; fromPrevious: number };

const FUNNEL_ORDER: (keyof FunnelCounts)[] = ["visited", "signups", "drafts", "purchases", "renders", "downloads"];

export function peopleFunnel(input: {
  visited: Iterable<string | null | undefined>;
  signups: Iterable<string>;
  drafts: Iterable<string>;
  purchases: Iterable<string>;
  renders: Iterable<string>;
  downloads: Iterable<string | null | undefined>;
}): FunnelStep[] {
  const ids = (values: Iterable<string | null | undefined>) => new Set([...values].filter((id): id is string => Boolean(id)));
  const signups = ids(input.signups);
  const visited = ids(input.visited);
  for (const id of signups) visited.add(id);
  return creationFunnel({
    visited: visited.size,
    signups: signups.size,
    drafts: ids(input.drafts).size,
    purchases: ids(input.purchases).size,
    renders: ids(input.renders).size,
    downloads: ids(input.downloads).size,
  });
}

export function creationFunnel(input: FunnelCounts): FunnelStep[] {
  const visited = Math.max(input.visited, input.signups);
  const counts: FunnelCounts = { ...input, visited };
  return FUNNEL_ORDER.map((id, index) => {
    const count = counts[id];
    const start = counts.visited;
    const previous = index === 0 ? count : counts[FUNNEL_ORDER[index - 1]];
    return {
      id,
      count,
      fromStart: start === 0 ? 0 : Math.round((count / start) * 100),
      fromPrevious: previous === 0 ? 0 : Math.round((count / previous) * 100),
    };
  });
}

export function tally(values: string[]) {
  const map = new Map<string, number>();
  for (const value of values) {
    const key = value.trim() || "Unknown";
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export function sourceDomain(url: string | null | undefined) {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function retryCount(log: string | null | undefined) {
  if (!log) return 0;
  return log.split("\n").filter((line) => /retried/i.test(line)).length;
}

export function scriptExcerpt(raw: string | null | undefined, max = 700) {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw) as { versions?: { scenes?: { narration?: string }[] }[] };
    const text = (parsed.versions ?? [])
      .flatMap((version) => version.scenes ?? [])
      .map((scene) => scene.narration?.trim() ?? "")
      .filter(Boolean)
      .join("\n");
    return text.slice(0, max);
  } catch {
    return raw.slice(0, max);
  }
}

export function costEstimate(input: { charged: number; drafts: number; scriptEdits: number }) {
  return {
    heygenCents: Math.max(0, input.charged) * 8,
    openaiCents: Math.max(0, input.drafts) * 2 + Math.max(0, input.scriptEdits),
  };
}

export function avgDurationMs(jobs: { status: string; createdAt: Date; updatedAt: Date }[]) {
  const done = jobs.filter((job) => job.status === "done");
  if (done.length === 0) return 0;
  const total = done.reduce((sum, job) => sum + Math.max(0, job.updatedAt.getTime() - job.createdAt.getTime()), 0);
  return Math.round(total / done.length);
}

export function failureBreakdown(jobs: { status: string; error: string | null }[]) {
  const failed = jobs.filter((job) => job.status === "failed");
  const finished = jobs.filter((job) => job.status === "done" || job.status === "failed");
  return {
    rate: finished.length === 0 ? 0 : failed.length / finished.length,
    reasons: tally(failed.map((job) => job.error?.trim() || "Unknown")),
  };
}

export function dailyCounts(dates: Date[], days = 14, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: days }, (_, index) => {
    const day = today - (days - 1 - index) * 86400000;
    const count = dates.reduce((sum, date) => {
      const stamp = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
      return stamp === day ? sum + 1 : sum;
    }, 0);
    return { label: String(new Date(day).getUTCDate()), count };
  });
}

export type JobInsight = {
  domain: string;
  languages: string[];
  style: string;
  aspects: string[];
  drafts: number;
  edits: number;
  script: string;
  voice: string;
  provider: string;
  music: string;
  retries: number;
  charged: number;
  refunded: number;
  heygenCents: number;
  openaiCents: number;
  status: string;
  error: string;
};

export function describeJob(input: {
  sourceUrl: string | null;
  languages: string;
  style: string | null;
  voice: string | null;
  ttsProvider: string | null;
  musicId: string | null;
  status: string;
  error: string | null;
  log: string | null;
  scriptJson: string | null;
  outputJson: string | null;
  ledger: UsageLedger[];
  edits: number;
  siblingDrafts: number;
}): JobInsight {
  const charged = input.ledger.filter((row) => row.reason === "render" && row.delta < 0).length;
  const refunded = input.ledger.filter((row) => row.reason === "render_failed" && row.delta > 0).length;
  const aspects = outputAspects(input.outputJson);
  const cost = costEstimate({ charged, drafts: Math.max(1, input.siblingDrafts), scriptEdits: input.edits });
  return {
    domain: sourceDomain(input.sourceUrl),
    languages: parseLanguageList(input.languages),
    style: input.style || "professional",
    aspects,
    drafts: Math.max(1, input.siblingDrafts),
    edits: input.edits,
    script: scriptExcerpt(input.scriptJson),
    voice: input.voice || "",
    provider: input.ttsProvider || "",
    music: input.musicId || "tech",
    retries: retryCount(input.log),
    charged,
    refunded,
    heygenCents: cost.heygenCents,
    openaiCents: cost.openaiCents,
    status: input.status,
    error: input.error || "",
  };
}

function outputAspects(raw: string | null) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { files?: { format?: string; name?: string }[] };
    const formats = (parsed.files ?? [])
      .map((file) => file.format || "")
      .filter((format) => format === "16:9" || format === "9:16" || format === "srt");
    return [...new Set(formats)];
  } catch {
    return [];
  }
}

function parseLanguageList(raw: string) {
  try {
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [raw];
  } catch {
    return raw ? [raw] : [];
  }
}

export type TimelineKind = "signup" | "login" | "draft" | "purchase" | "render" | "download" | "refund";

export type TimelineItem = { at: Date; type: TimelineKind; detail: string };

export function activityTimeline(input: {
  signup: Date;
  events: { type: string; createdAt: Date; meta?: string; jobId?: string | null }[];
  jobs: { id: string; title: string; createdAt: Date; status: string; updatedAt: Date }[];
  orders: { planId: string; status: string; paidAt: Date | null; createdAt: Date; amount: number }[];
}): TimelineItem[] {
  const items: TimelineItem[] = [{ at: input.signup, type: "signup", detail: "" }];
  for (const event of input.events) {
    const kind = timelineKind(event.type);
    if (!kind || kind === "signup") continue;
    items.push({ at: event.createdAt, type: kind, detail: event.jobId ?? "" });
  }
  if (!input.events.some((event) => event.type === "draft")) {
    for (const job of input.jobs) items.push({ at: job.createdAt, type: "draft", detail: job.title });
  }
  if (!input.events.some((event) => event.type === "purchase")) {
    for (const order of input.orders) {
      if (order.status === "paid" || order.status === "refunded" || order.status === "partially_refunded") {
        items.push({ at: order.paidAt ?? order.createdAt, type: "purchase", detail: order.planId });
      }
    }
  }
  if (!input.events.some((event) => event.type === "render")) {
    for (const job of input.jobs.filter((job) => job.status === "done")) {
      items.push({ at: job.updatedAt, type: "render", detail: job.title });
    }
  }
  return items.sort((a, b) => a.at.getTime() - b.at.getTime());
}

function timelineKind(type: string): TimelineKind | null {
  switch (type) {
    case "signup":
    case "login":
    case "draft":
    case "purchase":
    case "render":
    case "download":
    case "refund":
      return type;
    default:
      return null;
  }
}

export function videoSteps(input: { created: boolean; charged: boolean; rendered: boolean; downloaded: boolean }) {
  return [
    { id: "draft" as const, done: input.created },
    { id: "purchased" as const, done: input.charged },
    { id: "rendered" as const, done: input.rendered },
    { id: "downloaded" as const, done: input.downloaded },
  ];
}

export function inDateRange(date: Date, from?: Date, to?: Date) {
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}
