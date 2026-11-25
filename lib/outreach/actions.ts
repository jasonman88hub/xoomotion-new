import { outreachConfig, resendConfigured } from "@/lib/outreach/config";
import { parseLeadCsv } from "@/lib/outreach/csv";
import { applyDemoUrl, clampCap, defaultOutreachBody, DEFAULT_SUBJECT, startProblems } from "@/lib/outreach/message";
import { suppressAddress } from "@/lib/outreach/process";
import { getPrisma } from "@/lib/prisma";

function clean(value: FormDataEntryValue | null, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

export async function ensureOutreachSettings() {
  const prisma = getPrisma();
  if (!prisma) return null;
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

export async function saveOutreachSettings(form: FormData) {
  const prisma = getPrisma();
  if (!prisma) return "config" as const;
  await ensureOutreachSettings();
  const dailyCap = clampCap(Number(clean(form.get("dailyCap"), 6)));
  await prisma.outreachSetting.update({
    where: { id: "default" },
    data: {
      physicalAddress: clean(form.get("physicalAddress"), 500),
      demoVideoUrl: clean(form.get("demoVideoUrl"), 500),
      dailyCap,
    },
  });
  return "saved" as const;
}

export async function importOutreachLeads(form: FormData) {
  const prisma = getPrisma();
  if (!prisma) return { error: "config" as const, added: 0 };
  const flagPersonal = String(form.get("flagPersonal") ?? "") === "yes";
  const rows = parseLeadCsv(String(form.get("csv") ?? "")).slice(0, 500);
  if (rows.length === 0) return { error: "importEmpty" as const, added: 0 };
  const suppressed = new Set(
    (
      await prisma.outreachSuppression.findMany({
        where: { email: { in: rows.map((row) => row.email) } },
        select: { email: true },
      })
    ).map((row) => row.email),
  );
  const data = rows
    .filter((row) => flagPersonal || !row.personal)
    .map((row) => ({
      company: row.company,
      domain: row.domain,
      email: row.email,
      sourceUrl: row.sourceUrl,
      title: row.title,
      snippet: row.snippet,
      personal: row.personal,
      status: suppressed.has(row.email) ? "suppressed" : row.personal ? "personal" : "new",
    }));
  const result = await prisma.outreachLead.createMany({ data, skipDuplicates: true });
  return { error: null, added: result.count };
}

export async function markLead(form: FormData) {
  const prisma = getPrisma();
  if (!prisma) return "config" as const;
  const leadId = clean(form.get("leadId"), 80);
  const action = clean(form.get("leadAction"), 20);
  const lead = await prisma.outreachLead.findUnique({ where: { id: leadId } });
  if (!lead) return "missing" as const;
  if (action === "allow" && lead.personal) {
    await prisma.outreachLead.update({
      where: { id: lead.id },
      data: { personal: false, status: lead.mxOk === false ? "no_mx" : "new" },
    });
    return "saved" as const;
  }
  if (action !== "no" && action !== "replied") return "missing" as const;
  await suppressAddress(prisma, lead.email, action);
  return "saved" as const;
}

export async function queueCrawl(form: FormData) {
  const prisma = getPrisma();
  if (!prisma) return "config" as const;
  const seeds = clean(form.get("seeds"), 20_000);
  const query = clean(form.get("query"), 200);
  if (!seeds && !query) return "empty" as const;
  await prisma.outreachCrawlJob.create({
    data: {
      seeds,
      query,
      flagPersonal: String(form.get("flagPersonal") ?? "") === "yes",
      status: "queued",
    },
  });
  return "queued" as const;
}

export async function createCampaign(form: FormData) {
  const prisma = getPrisma();
  if (!prisma) return { error: "config" as const, id: "" };
  const settings = await ensureOutreachSettings();
  const name = clean(form.get("name"), 120) || "Outreach";
  const demoVideoUrl = settings?.demoVideoUrl ?? outreachConfig().demoVideoUrl;
  const campaign = await prisma.outreachCampaign.create({
    data: {
      name,
      subject: DEFAULT_SUBJECT,
      body: defaultOutreachBody(demoVideoUrl),
      demoVideoUrl: demoVideoUrl.slice(0, 500),
      dailyCap: settings?.dailyCap ?? outreachConfig().dailyCap,
      status: "draft",
    },
  });
  return { error: null, id: campaign.id };
}

export async function saveCampaign(form: FormData) {
  const prisma = getPrisma();
  if (!prisma) return "config" as const;
  const id = clean(form.get("campaignId"), 80);
  const current = await prisma.outreachCampaign.findUnique({ where: { id } });
  if (!current) return "missing" as const;
  const demoVideoUrl = clean(form.get("demoVideoUrl"), 500);
  const body = applyDemoUrl(String(form.get("body") ?? "").slice(0, 8000), current.demoVideoUrl, demoVideoUrl);
  await prisma.outreachCampaign.update({
    where: { id },
    data: {
      name: clean(form.get("name"), 120) || current.name,
      subject: clean(form.get("subject"), 200),
      body,
      demoVideoUrl,
      dailyCap: clampCap(Number(clean(form.get("dailyCap"), 6))),
    },
  });
  return "saved" as const;
}

export async function setCampaignSending(form: FormData, sending: boolean) {
  const prisma = getPrisma();
  if (!prisma) return "config" as const;
  const id = clean(form.get("campaignId"), 80);
  const current = await prisma.outreachCampaign.findUnique({ where: { id } });
  if (!current) return "missing" as const;
  if (!sending) {
    if (current.status === "sending") {
      await prisma.outreachCampaign.update({ where: { id }, data: { status: "paused" } });
    }
    return "paused" as const;
  }
  if (String(form.get("confirm") ?? "") !== "yes") return "confirm" as const;
  const settings = await ensureOutreachSettings();
  const problems = startProblems({
    subject: current.subject,
    body: current.body,
    demoVideoUrl: current.demoVideoUrl,
    physicalAddress: settings?.physicalAddress ?? "",
    resendConfigured: resendConfigured(),
  });
  const problem = problems[0];
  if (problem) return problem;
  if (current.status === "sending") return "started" as const;
  await prisma.outreachCampaign.update({
    where: { id },
    data: { status: "sending", startedAt: current.startedAt ?? new Date() },
  });
  return "started" as const;
}
