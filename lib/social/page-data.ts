import { getPrisma } from "@/lib/prisma";
import { createPrismaSocialStore } from "@/lib/social/prisma-store";
import { readSocialRuntime } from "@/lib/social/runtime";
import { easternDayKey, easternMonthKey } from "@/lib/social/time";
import { PILOT_BRAND_SLUG, type SocialAudit, type SocialChannel, type SocialPost } from "@/lib/social/types";
import { XOOER_NOT_ATTACHED } from "@/lib/social/xooer";

export type SocialPage =
  | { state: "unconfigured" }
  | { state: "missing_table" }
  | { state: "empty" }
  | {
      state: "ready";
      brandName: string;
      channels: SocialChannel[];
      posts: SocialPost[];
      audits: SocialAudit[];
      runtime: ReturnType<typeof readSocialRuntime>;
      absent: typeof XOOER_NOT_ATTACHED;
    };

export async function loadSocialPage(): Promise<SocialPage> {
  const prisma = getPrisma();
  if (!prisma) return { state: "unconfigured" };
  try {
    const store = createPrismaSocialStore(prisma);
    const brand = await store.findBrand(PILOT_BRAND_SLUG);
    if (!brand) return { state: "empty" };
    const [channels, posts, auditRows] = await Promise.all([
      store.listChannels(brand.id),
      store.listPosts(brand.id),
      store.listAudits(50),
    ]);
    const postIds = new Set(posts.map((post) => post.id));
    const audits = auditRows.filter((row) => row.postId !== null && postIds.has(row.postId));
    return {
      state: "ready",
      brandName: brand.name,
      channels,
      posts,
      audits,
      runtime: readSocialRuntime(),
      absent: XOOER_NOT_ATTACHED,
    };
  } catch (error) {
    if (missingTable(error)) return { state: "missing_table" };
    throw error;
  }
}

export async function loadSocialPost(id: string) {
  const page = await loadSocialPage();
  if (page.state !== "ready") return { page, post: null, approvals: 0 };
  const post = page.posts.find((item) => item.id === id) ?? null;
  if (!post) return { page, post: null, approvals: 0 };
  const prisma = getPrisma();
  if (!prisma) return { page, post, approvals: 0 };
  const approvals = await createPrismaSocialStore(prisma).listApprovals(post.id);
  return { page, post, approvals: approvals.length };
}

export function postWhen(post: SocialPost) {
  return post.scheduledAt ?? post.proposedScheduledAt ?? post.createdAt;
}

export function postsOnDay(posts: SocialPost[], dayKey: string) {
  return posts.filter((post) => easternDayKey(postWhen(post)) === dayKey);
}

export function currentMonth(now = new Date()) {
  return easternMonthKey(now);
}

function missingTable(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error.code === "P2021" || error.code === "P2022");
}
