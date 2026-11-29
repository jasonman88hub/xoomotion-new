import type { SocialApproval, SocialPost } from "@/lib/social/types";

export type PublishPack =
  | { locked: true; reason: "approval_required" }
  | { locked: false; caption: string; hashtags: string; downloads: { label: string; href: string }[] };

/** The pack is available only after an approval row exists. That row is written with fresh two-factor. */
export function buildPublishPack(post: SocialPost, approvals: Pick<SocialApproval, "contentHash">[]): PublishPack {
  const approved = approvals.some((row) => row.contentHash === post.contentHash) && post.contentHash !== null;
  if (!approved || post.status === "draft" || post.status === "pending_approval") {
    return { locked: true, reason: "approval_required" };
  }
  const tags = post.body.match(/#[^\s#]+/g) ?? [];
  const captionBody = post.body.replace(/#[^\s#]+/g, " ").replace(/\s+/g, " ").trim();
  const caption = [post.title.trim(), captionBody].filter((part) => part.length > 0).join("\n\n");
  return {
    locked: false,
    caption,
    hashtags: tags.join(" "),
    downloads: post.media.map((item) => mediaDownload(post.jobId, item.r2Key)),
  };
}

function mediaDownload(jobId: string | null, r2Key: string) {
  const name = r2Key.split("/").pop() ?? r2Key;
  const cover = /cover|thumb|poster/i.test(name);
  const label = cover ? `Cover · ${name}` : `Video · ${name}`;
  if (!jobId || !name || name.includes("..")) return { label, href: "" };
  return { label, href: `/api/jobs/${jobId}/download?file=${encodeURIComponent(name)}` };
}
