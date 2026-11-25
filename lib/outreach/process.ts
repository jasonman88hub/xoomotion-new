import type { PrismaClient } from "@prisma/client";
import { outreachConfig, outreachFrom, resendConfigured } from "@/lib/outreach/config";
import { crawlSite } from "@/lib/outreach/crawl";
import { buildTargets, parseSeedUrls, type CrawlTarget } from "@/lib/outreach/discover";
import { emailDomain } from "@/lib/outreach/emails";
import {
  campaignMaySend,
  canEmailLead,
  listUnsubscribeHeaders,
  newOutreachToken,
  outgoingMessage,
  slotsLeft,
  startProblems,
  unsubscribeUrl,
  utcDayStart,
} from "@/lib/outreach/message";
import { domainHasMx } from "@/lib/outreach/mx";
import { searchSeeds } from "@/lib/outreach/search";
import { readEnv } from "@/lib/env";
import { getPrisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/site";

const SENT_STATUSES = ["sent", "pending", "bounced", "complained"];

function readTargets(raw: string): CrawlTarget[] {
  try {
    const parsed = JSON.parse(raw) as CrawlTarget[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.domain === "string" && typeof item.homepage === "string");
  } catch {
    return [];
  }
}

function appendLog(existing: string, line: string) {
  const next = [existing, line].filter(Boolean).join("\n");
  return next.length > 12_000 ? next.slice(next.length - 12_000) : next;
}

async function ensureSettings(prisma: PrismaClient) {
  const current = await prisma.outreachSetting.findUnique({ where: { id: "default" } });
  if (current) return current;
  const config = outreachConfig();
  return prisma.outreachSetting.create({
    data: {
      id: "default",
      physicalAddress: config.physicalAddress.slice(0, 500),
      dailyCap: config.dailyCap,
      demoVideoUrl: config.demoVideoUrl.slice(0, 500),
    },
  });
}

async function advanceCrawl(prisma: PrismaClient) {
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000);
  const candidate = await prisma.outreachCrawlJob.findFirst({
    where: { OR: [{ status: "queued" }, { status: "running", updatedAt: { lt: staleBefore } }] },
    orderBy: { createdAt: "asc" },
  });
  if (!candidate) return 0;
  const claimed = await prisma.outreachCrawlJob.updateMany({
    where: { id: candidate.id, updatedAt: candidate.updatedAt },
    data: { status: "running", startedAt: candidate.startedAt ?? new Date() },
  });
  if (claimed.count !== 1) return 0;
  const job = await prisma.outreachCrawlJob.findUnique({ where: { id: candidate.id } });
  if (!job) return 0;

  let targets = readTargets(job.targets);
  let log = job.log;
  if (targets.length === 0 && job.cursor === 0) {
    const config = outreachConfig();
    const searched = job.query.trim() ? await searchSeeds(job.query) : { hits: [], note: "" };
    if (searched.note) log = appendLog(log, searched.note);
    targets = buildTargets(parseSeedUrls(job.seeds), searched.hits, config.maxDomains);
    if (targets.length === 0) {
      await prisma.outreachCrawlJob.update({
        where: { id: job.id },
        data: { status: "failed", error: "No websites to crawl.", log, finishedAt: new Date() },
      });
      return 0;
    }
    log = appendLog(log, `Queued ${targets.length} domain(s).`);
  }

  const target = targets[job.cursor];
  if (!target) {
    await prisma.outreachCrawlJob.update({
      where: { id: job.id },
      data: { status: "done", targets: JSON.stringify(targets), log, finishedAt: new Date() },
    });
    return 0;
  }

  const config = outreachConfig();
  let pages = 0;
  let found = 0;
  try {
    const result = await crawlSite({
      homepage: target.homepage,
      maxPages: config.maxPages,
      timeoutMs: config.timeoutMs,
      delayMs: config.delayMs,
      flagPersonal: job.flagPersonal,
    });
    pages = result.pages;
    log = appendLog(log, `${target.domain}: ${result.log}`);
    const company = result.signals?.company || target.title || target.domain;
    const snippet = result.signals?.snippet || target.description || "";
    const title = result.signals?.title || target.title || "";
    const mxByDomain = new Map<string, boolean>();
    for (const item of result.emails) {
      const host = emailDomain(item.email);
      let mxOk = mxByDomain.get(host);
      if (mxOk == null) {
        mxOk = await domainHasMx(host);
        mxByDomain.set(host, mxOk);
      }
      const suppressed = await prisma.outreachSuppression.findUnique({ where: { email: item.email } });
      const status = suppressed ? "suppressed" : item.personal ? "personal" : mxOk ? "new" : "no_mx";
      const existing = await prisma.outreachLead.findUnique({ where: { email: item.email } });
      if (existing) continue;
      await prisma.outreachLead.create({
        data: {
          company: company.slice(0, 160),
          domain: target.domain.slice(0, 253),
          email: item.email,
          sourceUrl: item.sourceUrl.slice(0, 500),
          title: title.slice(0, 200),
          snippet: snippet.slice(0, 400),
          status,
          personal: item.personal,
          mxOk,
          crawlJobId: job.id,
        },
      });
      found += 1;
    }
  } catch (error) {
    log = appendLog(log, `${target.domain}: ${error instanceof Error ? error.message : "Crawl failed."}`);
  }

  const cursor = job.cursor + 1;
  const done = cursor >= targets.length;
  await prisma.outreachCrawlJob.update({
    where: { id: job.id },
    data: {
      status: done ? "done" : "queued",
      targets: JSON.stringify(targets),
      cursor,
      log,
      pagesFetched: { increment: pages },
      leadsFound: { increment: found },
      finishedAt: done ? new Date() : null,
      error: null,
    },
  });
  return 1;
}

async function usedSince(prisma: PrismaClient, start: Date, campaignId?: string) {
  return prisma.outreachSend.count({
    where: {
      createdAt: { gte: start },
      status: { in: SENT_STATUSES },
      ...(campaignId ? { campaignId } : {}),
    },
  });
}

async function deliver(prisma: PrismaClient, send: { id: string; email: string; subject: string; body: string; token: string; leadId: string }) {
  const key = readEnv("RESEND_API_KEY");
  if (!key) return "retry" as const;
  if (!send.subject.trim() || !send.body.trim()) {
    await prisma.outreachSend.update({ where: { id: send.id }, data: { status: "failed", error: "Empty message" } });
    return "failed" as const;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      "Idempotency-Key": send.id,
    },
    body: JSON.stringify({
      from: outreachFrom(),
      to: [send.email],
      subject: send.subject,
      text: send.body,
      headers: listUnsubscribeHeaders(unsubscribeUrl(siteUrl(), send.token)),
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (response.ok) {
    const payload = (await response.json()) as { id?: string };
    await prisma.outreachSend.update({
      where: { id: send.id },
      data: { status: "sent", providerId: payload.id ?? null, sentAt: new Date(), error: null },
    });
    await prisma.outreachLead.updateMany({ where: { id: send.leadId, status: "new" }, data: { status: "sent" } });
    return "sent" as const;
  }
  const error = (await response.text()).slice(0, 300);
  if (response.status === 429 || response.status >= 500) {
    await prisma.outreachSend.update({ where: { id: send.id }, data: { error } });
    return "retry" as const;
  }
  await prisma.outreachSend.update({ where: { id: send.id }, data: { status: "failed", error } });
  return "failed" as const;
}

async function advanceSend(prisma: PrismaClient) {
  const settings = await ensureSettings(prisma);
  const campaign = await prisma.outreachCampaign.findFirst({
    where: { status: "sending" },
    orderBy: { startedAt: "asc" },
  });
  if (!campaign || !campaignMaySend(campaign.status)) return 0;
  const problems = startProblems({
    subject: campaign.subject,
    body: campaign.body,
    demoVideoUrl: campaign.demoVideoUrl,
    physicalAddress: settings.physicalAddress,
    resendConfigured: resendConfigured(),
  });
  if (problems.length > 0) return 0;

  const pending = await prisma.outreachSend.findFirst({
    where: { campaignId: campaign.id, status: "pending", createdAt: { lt: new Date(Date.now() - 30_000) } },
    orderBy: { createdAt: "asc" },
  });
  if (pending) {
    const outcome = await deliver(prisma, pending);
    return outcome === "sent" ? 1 : 0;
  }

  const start = utcDayStart();
  const [globalUsed, campaignUsed] = await Promise.all([
    usedSince(prisma, start),
    usedSince(prisma, start, campaign.id),
  ]);
  if (
    slotsLeft({
      globalCap: settings.dailyCap,
      globalUsed,
      campaignCap: campaign.dailyCap,
      campaignUsed,
    }) <= 0
  ) {
    return 0;
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const lead = await prisma.outreachLead.findFirst({
      where: {
        status: "new",
        personal: false,
        OR: [{ mxOk: true }, { mxOk: null }],
        sends: { none: { campaignId: campaign.id } },
      },
      orderBy: { createdAt: "asc" },
    });
    if (!lead) return 0;
    const suppressed = await prisma.outreachSuppression.findUnique({ where: { email: lead.email } });
    if (suppressed) {
      await prisma.outreachLead.update({ where: { id: lead.id }, data: { status: "suppressed" } });
      continue;
    }
    let mxOk = lead.mxOk;
    if (mxOk == null) {
      mxOk = await domainHasMx(emailDomain(lead.email));
      await prisma.outreachLead.update({
        where: { id: lead.id },
        data: { mxOk, status: mxOk ? "new" : "no_mx" },
      });
    }
    if (!canEmailLead({ status: "new", personal: lead.personal, mxOk, suppressed: false })) continue;
    const token = newOutreachToken();
    try {
      const created = await prisma.outreachSend.create({
        data: {
          campaignId: campaign.id,
          leadId: lead.id,
          email: lead.email,
          status: "pending",
          subject: campaign.subject.trim(),
          body: "",
          token,
        },
      });
      const message = outgoingMessage({
        subject: campaign.subject,
        body: campaign.body,
        demoUrl: campaign.demoVideoUrl,
        physicalAddress: settings.physicalAddress,
        site: siteUrl(),
        leadId: lead.id,
        sendId: created.id,
        token,
      });
      const ready = await prisma.outreachSend.update({
        where: { id: created.id },
        data: { subject: message.subject, body: message.body },
      });
      const outcome = await deliver(prisma, ready);
      return outcome === "sent" ? 1 : 0;
    } catch {
      continue;
    }
  }
  return 0;
}

export async function processOutreachTick(prisma = getPrisma(), limits: { domains?: number; sends?: number } = {}) {
  if (!prisma) return { domains: 0, sent: 0 };
  const domainLimit = limits.domains ?? 1;
  const sendLimit = limits.sends ?? 1;
  let domains = 0;
  let sent = 0;
  for (let index = 0; index < domainLimit; index += 1) {
    const worked = await advanceCrawl(prisma);
    domains += worked;
    if (worked === 0) break;
  }
  for (let index = 0; index < sendLimit; index += 1) {
    const worked = await advanceSend(prisma);
    sent += worked;
    if (worked === 0) break;
  }
  return { domains, sent };
}

export async function suppressAddress(prisma: PrismaClient, email: string, reason: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) return;
  await prisma.outreachSuppression.upsert({
    where: { email: normalized },
    update: {},
    create: { email: normalized, reason },
  });
  await prisma.outreachLead.updateMany({ where: { email: normalized }, data: { status: "suppressed" } });
  await prisma.outreachSend.updateMany({
    where: { email: normalized, status: "pending" },
    data: { status: "skipped", error: reason },
  });
}
