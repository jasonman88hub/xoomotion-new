import { notifyJobFailed } from "@/lib/job-mail";
import { completeBrowsingJob } from "@/lib/jobs";
import { storedScriptMax } from "@/lib/long-video";
import { maxVideoSeconds } from "@/lib/pricing";
import { getPrisma } from "@/lib/prisma";
import { creditBalances, highestTier, primaryJobLanguage } from "@/lib/tiers";
import { BlockedUrlError } from "@/lib/url-guard";
import { readPageWithChromium } from "@/worker/browse-page";

export async function browseJob(jobId: string): Promise<{ failed: boolean; message: string }> {
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set");
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job || job.status !== "reading" || !job.sourceUrl) return { failed: false, message: "" };
  try {
    const owner = await prisma.user.findUnique({ where: { id: job.userId } });
    const balances = owner ? await creditBalances(prisma, owner.id, owner.credits) : null;
    const tierMax = maxVideoSeconds(highestTier(balances ?? { pack1: 0, pack3: 0, pack6: 0 }) ?? "pack1");
    const length = storedScriptMax({
      role: owner?.role ?? "customer",
      grantMinutes: owner?.longVideoMinutes,
      tierMaxSeconds: tierMax,
      targetSeconds: job.targetSeconds,
    });
    const maxSeconds = length.ok ? length.maxSeconds : tierMax;
    const page = await readPageWithChromium(job.sourceUrl, undefined, {
      maxSeconds,
      language: primaryJobLanguage(job.languages),
    });
    console.log(`Read ${page.visited.join(" -> ")}`);
    await completeBrowsingJob(job.id, page.outline, page.screenshots, page.brand);
    return { failed: false, message: "" };
  } catch (error) {
    const message =
      error instanceof BlockedUrlError
        ? error.message
        : error instanceof Error
          ? error.message
          : "Could not read that page";
    const failed = await prisma.job.updateMany({
      where: { id: job.id, status: "reading" },
      data: { status: "failed", error: message.slice(0, 500), progress: 0 },
    });
    if (failed.count === 1) await notifyJobFailed(job.id, false);
    console.error(`Browse ${job.id} failed`, message);
    return { failed: true, message };
  }
}
