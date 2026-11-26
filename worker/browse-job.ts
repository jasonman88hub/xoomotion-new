import { notifyJobFailed } from "@/lib/job-mail";
import { completeBrowsingJob } from "@/lib/jobs";
import { getPrisma } from "@/lib/prisma";
import { BlockedUrlError } from "@/lib/url-guard";
import { readPageWithChromium } from "@/worker/browse-page";

export async function browseJob(jobId: string): Promise<{ failed: boolean; message: string }> {
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set");
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job || job.status !== "reading" || !job.sourceUrl) return { failed: false, message: "" };
  try {
    const page = await readPageWithChromium(job.sourceUrl);
    await completeBrowsingJob(job.id, page.outline, page.screenshots);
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
