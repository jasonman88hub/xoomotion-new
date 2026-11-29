import type { SocialChannel, SocialError, SocialPlatform, SocialPost } from "@/lib/social/types";
import { publishGate, type SocialRuntime } from "@/lib/social/runtime";

/**
 * Original sandbox adapters. Public platform docs inform the checks.
 * This file does not copy Postiz source, schema, or interface text.
 * deliver() never calls the network.
 */

export type PublishCommand = {
  platform: SocialPlatform;
  postId: string;
  title: string;
  body: string;
  handle: string;
  mode: "standard" | "inbox";
  destination: "member" | "page" | "inbox" | "channel";
  mediaKeys: string[];
};

export type SandboxReceipt = {
  mode: "sandbox";
  platform: SocialPlatform;
  externalId: string;
  authState: SocialChannel["authState"];
  detail: string;
};

export type SocialTransport = {
  readonly mode: "sandbox";
  deliver(command: PublishCommand): Promise<SandboxReceipt>;
};

export function createSandboxTransport(): SocialTransport {
  return {
    mode: "sandbox",
    async deliver(command) {
      return {
        mode: "sandbox",
        platform: command.platform,
        externalId: `sandbox:${command.platform}:${command.postId}`,
        authState: "not_authorized",
        detail: "Sandbox validated the post and stopped. No platform request was made.",
      };
    },
  };
}

/** The only transport this build can construct. Live mode throws before any socket opens. */
export function createTransport(runtime: SocialRuntime): SocialTransport {
  const gate = publishGate(runtime);
  if (!gate.ok) throw new Error(gate.reason);
  return createSandboxTransport();
}

export function buildCommand(
  post: Pick<SocialPost, "id" | "title" | "body" | "media">,
  channel: SocialChannel,
): { ok: true; command: PublishCommand } | { ok: false; error: SocialError } {
  const mediaKeys = post.media.map((item) => item.r2Key);
  const command: PublishCommand = {
    platform: channel.platform,
    postId: post.id,
    title: post.title,
    body: post.body,
    handle: channel.handle,
    mode: channel.publishMode,
    destination: "channel",
    mediaKeys,
  };
  switch (channel.platform) {
    case "youtube":
      if (mediaKeys.length === 0) return { ok: false, error: "missing_media" };
      return { ok: true, command };
    case "tiktok":
      if (channel.publishMode !== "inbox") return { ok: false, error: "tiktok_inbox_only" };
      if (mediaKeys.length === 0) return { ok: false, error: "missing_media" };
      return { ok: true, command: { ...command, mode: "inbox", destination: "inbox" } };
    case "instagram":
      if (channel.accountStatus === "needs_fb_page") return { ok: false, error: "needs_fb_page" };
      if (mediaKeys.length === 0) return { ok: false, error: "missing_media" };
      return { ok: true, command };
    case "x":
      return { ok: false, error: "x_disabled" };
    case "linkedin":
      if (!post.body.trim()) return { ok: false, error: "missing_body" };
      return { ok: true, command: { ...command, destination: "member" } };
    case "facebook":
      if (!post.body.trim() && mediaKeys.length === 0) return { ok: false, error: "missing_body" };
      return { ok: true, command: { ...command, destination: "page" } };
    case "wordpress":
      if (!post.title.trim()) return { ok: false, error: "missing_title" };
      return { ok: true, command };
    case "xooer_news":
      return { ok: false, error: "reserved" };
    case "xiaohongshu":
    case "douyin":
    case "wechat_channels":
    case "bilibili":
    case "weibo":
    case "zhihu":
    case "toutiao":
    case "kuaishou":
    case "wechat_oa":
      return { ok: false, error: "manual_channel" };
    default: {
      const exhaustive: never = channel.platform;
      return exhaustive;
    }
  }
}
