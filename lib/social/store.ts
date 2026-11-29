import {
  targetNeedsTick,
  type SocialApproval,
  type SocialAudit,
  type SocialBotToken,
  type SocialBrand,
  type SocialChannel,
  type SocialPost,
  type SocialStatus,
} from "@/lib/social/types";

export type SocialCommit = {
  post?: { op: "insert" | "update"; value: SocialPost };
  approval?: SocialApproval;
  audit?: SocialAudit;
};

const LOCKED: readonly SocialStatus[] = ["scheduled", "publishing", "published"];

export type SocialStore = {
  findBrand(slug: string): Promise<SocialBrand | null>;
  listChannels(brandId: string): Promise<SocialChannel[]>;
  listPosts(brandId: string): Promise<SocialPost[]>;
  findPost(id: string): Promise<SocialPost | null>;
  findPostByJob(jobId: string): Promise<SocialPost | null>;
  listApprovals(postId: string): Promise<SocialApproval[]>;
  listAudits(limit: number): Promise<SocialAudit[]>;
  findBotByHash(tokenHash: string): Promise<SocialBotToken | null>;
  dueScheduledIds(now: Date): Promise<string[]>;
  saveBrand(brand: SocialBrand): Promise<void>;
  saveChannel(channel: SocialChannel): Promise<void>;
  saveBot(token: SocialBotToken): Promise<void>;
  commit(change: SocialCommit): Promise<void>;
  claimScheduled(id: string, contentHash: string): Promise<boolean>;
};

function approvalCovers(approvals: SocialApproval[], post: SocialPost) {
  return Boolean(post.contentHash) && approvals.some((row) => row.postId === post.id && row.contentHash === post.contentHash);
}

export function createMemorySocialStore(): SocialStore {
  const brands = new Map<string, SocialBrand>();
  const channels = new Map<string, SocialChannel>();
  const posts = new Map<string, SocialPost>();
  const approvals: SocialApproval[] = [];
  const audits: SocialAudit[] = [];
  const bots = new Map<string, SocialBotToken>();

  return {
    async findBrand(slug) {
      return [...brands.values()].find((brand) => brand.slug === slug) ?? null;
    },
    async listChannels(brandId) {
      return [...channels.values()].filter((channel) => channel.brandId === brandId);
    },
    async listPosts(brandId) {
      return [...posts.values()]
        .filter((post) => post.brandId === brandId)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    },
    async findPost(id) {
      const post = posts.get(id);
      return post ? structuredClone(post) : null;
    },
    async findPostByJob(jobId) {
      const post = [...posts.values()].find((item) => item.jobId === jobId);
      return post ? structuredClone(post) : null;
    },
    async listApprovals(postId) {
      return approvals.filter((row) => row.postId === postId).map((row) => ({ ...row }));
    },
    async listAudits(limit) {
      return [...audits].reverse().slice(0, limit).map((row) => ({ ...row }));
    },
    async findBotByHash(tokenHash) {
      const token = bots.get(tokenHash);
      return token ? { ...token } : null;
    },
    async dueScheduledIds(now) {
      const cutoff = now.toISOString();
      return [...posts.values()]
        .filter(
          (post) =>
            post.status === "scheduled" &&
            post.scheduledAt !== null &&
            post.scheduledAt <= cutoff &&
            post.targets.some((target) => targetNeedsTick(target)),
        )
        .sort((left, right) => (left.scheduledAt ?? "").localeCompare(right.scheduledAt ?? ""))
        .map((post) => post.id);
    },
    async saveBrand(brand) {
      brands.set(brand.id, { ...brand });
    },
    async saveChannel(channel) {
      channels.set(channel.id, { ...channel });
    },
    async saveBot(token) {
      bots.set(token.tokenHash, { ...token });
    },
    async commit(change) {
      if (change.approval && approvals.some((row) => row.id === change.approval?.id)) {
        throw new Error("SocialApproval is append-only");
      }
      if (change.audit && audits.some((row) => row.id === change.audit?.id)) {
        throw new Error("SocialAuditLog is append-only");
      }
      const next = change.post?.value;
      if (next && LOCKED.includes(next.status)) {
        const covering = approvals.filter((row) => row.postId === next.id);
        if (change.approval?.postId === next.id) covering.push(change.approval);
        if (!approvalCovers(covering, next)) throw new Error("social post cannot enter that status without a matching approval record");
      }
      if (change.approval) approvals.push({ ...change.approval });
      if (change.audit) audits.push({ ...change.audit });
      if (next && change.post) posts.set(next.id, structuredClone(next));
    },
    async claimScheduled(id, contentHash) {
      const post = posts.get(id);
      if (!post || post.status !== "scheduled" || post.contentHash !== contentHash) return false;
      if (!approvalCovers(approvals, post)) return false;
      post.status = "publishing";
      return true;
    },
  };
}
