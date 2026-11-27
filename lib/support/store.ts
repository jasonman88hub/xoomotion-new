import type { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { getPrisma } from "@/lib/prisma";
import { isLocale, type Locale } from "@/lib/locales";
import { allKbArticles } from "@/lib/support/articles";
import { referenceFromBytes, type InquiryStatus, type InquiryTopic } from "@/lib/support/inquiry";
import { isLeadStatus, type LeadStatus } from "@/lib/support/lead";
import { citationHref, rankArticles, type RankedArticle } from "@/lib/support/text";

type Db = PrismaClient;

export async function upsertManagedArticles(prisma: Db = required()) {
  const drafts = allKbArticles();
  let written = 0;
  for (const draft of drafts) {
    const existing = await prisma.kbArticle.findUnique({
      where: { slug_locale: { slug: draft.slug, locale: draft.locale } },
      select: { customized: true },
    });
    if (existing?.customized) continue;
    await prisma.kbArticle.upsert({
      where: { slug_locale: { slug: draft.slug, locale: draft.locale } },
      create: {
        slug: draft.slug,
        locale: draft.locale,
        title: draft.title,
        body: draft.body,
        tags: draft.tags,
        sourcePath: draft.sourcePath,
        searchText: draft.searchText,
        published: true,
        managed: true,
        customized: false,
      },
      update: {
        title: draft.title,
        body: draft.body,
        tags: draft.tags,
        sourcePath: draft.sourcePath,
        searchText: draft.searchText,
        published: true,
        managed: true,
      },
    });
    written += 1;
  }
  return { written, total: drafts.length };
}

export async function retrieveArticles(locale: Locale, query: string, limit = 5) {
  const prisma = getPrisma();
  if (!prisma) return [];
  const locales = locale === "en" ? ["en"] : [locale, "en"];
  const rows = await prisma.kbArticle.findMany({
    where: { published: true, locale: { in: locales } },
    select: { locale: true, slug: true, title: true, body: true, tags: true, sourcePath: true, searchText: true },
  });
  const preferred = rankArticles(rows, query, limit, locale);
  if (preferred.length > 0) return preferred;
  return rankArticles(rows.filter((row) => row.locale === "en"), query, limit, "en");
}

export function excerptsFor(locale: Locale, articles: RankedArticle[]) {
  return articles
    .map((article) => {
      const href = citationHref(locale, article.sourcePath);
      const body = article.body.length > 1800 ? `${article.body.slice(0, 1800)}…` : article.body;
      return `## ${article.title}\nSource: ${href}\n\n${body}`;
    })
    .join("\n\n");
}

export function citationsFor(locale: Locale, articles: RankedArticle[]) {
  const seen = new Set<string>();
  return articles.flatMap((article) => {
    const href = citationHref(locale, article.sourcePath);
    if (seen.has(href)) return [];
    seen.add(href);
    return [{ title: article.title, href }];
  });
}

export async function ensureConversation(input: { id?: string; locale: Locale; page: string }) {
  const prisma = required();
  if (input.id) {
    const existing = await prisma.supportConversation.findUnique({ where: { id: input.id } });
    if (existing) {
      await prisma.supportConversation.update({
        where: { id: existing.id },
        data: { page: input.page || existing.page, locale: input.locale },
      });
      return existing.id;
    }
  }
  const created = await prisma.supportConversation.create({
    data: { locale: input.locale, page: input.page },
  });
  return created.id;
}

export async function recentMessages(conversationId: string, take = 8) {
  const rows = await required().supportMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take,
    select: { role: true, content: true },
  });
  const history: { role: "user" | "assistant"; content: string }[] = [];
  for (const row of rows.reverse()) {
    if (row.role === "user" || row.role === "assistant") history.push({ role: row.role, content: row.content });
  }
  return history;
}

export async function saveMessage(input: {
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  citations?: { title: string; href: string }[];
  promptTokens?: number;
  completionTokens?: number;
}) {
  return required().supportMessage.create({
    data: {
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      citations: JSON.stringify(input.citations ?? []),
      promptTokens: input.promptTokens ?? 0,
      completionTokens: input.completionTokens ?? 0,
    },
  });
}

export async function createLead(input: {
  name: string;
  email: string;
  company: string;
  phone: string;
  cooperation: string[];
  topic: InquiryTopic;
  message: string;
  consent: boolean;
  locale: string;
  page: string;
  userAgent: string;
  ipHash: string;
}) {
  const prisma = required();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = referenceFromBytes(randomBytes(8));
    try {
      return await prisma.supportLead.create({
        data: {
          name: input.name,
          email: input.email,
          company: input.company,
          phone: input.phone,
          cooperation: JSON.stringify(input.cooperation),
          topic: input.topic,
          message: input.message,
          consent: input.consent,
          locale: input.locale,
          page: input.page,
          userAgent: input.userAgent,
          ipHash: input.ipHash,
          reference,
          status: "new",
        },
      });
    } catch (error) {
      if (attempt === 4 || !isUniqueError(error)) throw error;
    }
  }
  throw new Error("Could not store the message");
}

export async function findLead(email: string, reference: string) {
  const prisma = getPrisma();
  if (!prisma) return null;
  return prisma.supportLead.findFirst({
    where: { email, reference },
    select: { reference: true, status: true, message: true, createdAt: true, locale: true },
  });
}

export async function updateLead(id: string, data: { status: LeadStatus; internalNote: string }) {
  if (!isLeadStatus(data.status)) throw new Error("invalid status");
  return required().supportLead.update({ where: { id }, data });
}

export async function markLeadMail(id: string, flags: { confirmSent: boolean; notifySent: boolean }) {
  return required().supportLead.update({
    where: { id },
    data: flags,
  });
}

export async function createInquiry(input: {
  name: string;
  email: string;
  company: string;
  topic: InquiryTopic;
  message: string;
  locale: Locale;
  page: string;
  conversationId?: string;
}) {
  const prisma = required();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = referenceFromBytes(randomBytes(8));
    try {
      return await prisma.supportInquiry.create({
        data: {
          reference,
          name: input.name,
          email: input.email,
          company: input.company,
          topic: input.topic,
          message: input.message,
          locale: input.locale,
          page: input.page,
          conversationId: input.conversationId || null,
        },
      });
    } catch (error) {
      if (attempt === 4 || !isUniqueError(error)) throw error;
    }
  }
  throw new Error("Could not store the inquiry");
}

export async function findInquiry(email: string, reference: string) {
  const prisma = getPrisma();
  if (!prisma) return null;
  return prisma.supportInquiry.findFirst({
    where: { email, reference },
    select: { reference: true, status: true, topic: true, message: true, createdAt: true, locale: true },
  });
}

export function parseLocale(value: string): Locale {
  return isLocale(value) ? value : "en";
}

export function isStatus(value: string): value is InquiryStatus {
  return value === "new" || value === "replied" || value === "closed";
}

function required() {
  const prisma = getPrisma();
  if (!prisma) throw new Error("Database is not configured");
  return prisma;
}

function isUniqueError(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}
