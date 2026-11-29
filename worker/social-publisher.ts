import { publishDue } from "@/lib/social/engine";
import { getPrisma } from "@/lib/prisma";
import { createPrismaSocialStore } from "@/lib/social/prisma-store";
import { readSocialRuntime } from "@/lib/social/runtime";
import { wechatDraftsEnabled } from "@/lib/social/wechat-oa";

/** One sandbox publish attempt. Live transport is not constructed. */
export async function processSocialPublishTick() {
  const prisma = getPrisma();
  if (!prisma) return { outcome: "idle" as const };
  const runtime = readSocialRuntime();
  return publishDue(createPrismaSocialStore(prisma), {
    now: new Date(),
    runtime,
    allowlist: null,
    ip: "",
    userAgent: "fly-worker",
    wechatDrafts: wechatDraftsEnabled(process.env),
  });
}
