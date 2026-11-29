import { processOutreachTick } from "@/lib/outreach/process";
import { getPrisma } from "@/lib/prisma";
import { processSocialPublishTick } from "@/worker/social-publisher";
import { assertEspeakFallbackDisabledInProduction } from "@/lib/voice-policy";
import { loadEnv } from "@/scripts/load-env";
import { browseJob } from "@/worker/browse-job";
import { heavyJobCooldownMs } from "@/worker/pace";
import { renderJob } from "@/worker/render-job";

loadEnv();
try {
  assertEspeakFallbackDisabledInProduction();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const once = process.argv.includes("--once");
const pollMs = Number(process.env.WORKER_POLL_MS ?? 4000);

async function claimJob() {
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set. The worker has nothing to poll.");
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Job"
      WHERE status = 'queued'
         OR (status = 'rendering' AND "targetSeconds" > 120 AND "updatedAt" < NOW() - INTERVAL '20 minutes')
      ORDER BY "createdAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    `;
    const id = rows[0]?.id;
    if (!id) return null;
    await tx.job.update({ where: { id }, data: { status: "rendering", progress: 5 } });
    return id;
  });
}

async function claimBrowsingJob() {
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set. The worker has nothing to poll.");
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Job"
      WHERE status = 'browsing'
         OR (status = 'reading' AND "updatedAt" < NOW() - INTERVAL '3 minutes')
      ORDER BY "createdAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    `;
    const id = rows[0]?.id;
    if (!id) return null;
    await tx.job.update({ where: { id }, data: { status: "reading", progress: 10, error: null } });
    return id;
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSocialTick() {
  try {
    const social = await processSocialPublishTick();
    if (social.outcome === "published") console.log(`Social sandbox published ${social.postId}`);
    if (social.outcome === "failed") console.log(`Social sandbox refused ${social.postId}: ${social.reason}`);
  } catch (error) {
    console.error("Social publish tick failed", error instanceof Error ? error.message : error);
  }
}

async function loop() {
  const prisma = getPrisma();
  if (!prisma) {
    console.log("DATABASE_URL is not set. Worker idle.");
    return;
  }
  // One heavy job at a time. A failure waits before the next claim so Chromium
  // does not start while the machine is still reclaiming memory.
  for (;;) {
    const id = await claimJob();
    if (!id) {
      const browsing = await claimBrowsingJob();
      if (browsing) {
        console.log(`Reading ${browsing}`);
        const result = await browseJob(browsing);
        if (result.failed) await sleep(heavyJobCooldownMs(result.message));
        if (once) return;
        continue;
      }
      try {
        const tick = await processOutreachTick();
        if (tick.domains > 0) console.log(`Outreach crawled ${tick.domains} domain`);
        if (tick.sent > 0) console.log(`Outreach sent ${tick.sent}`);
        await runSocialTick();
        if (once) return;
        if (tick.sent > 0 || tick.domains === 0) await new Promise((resolve) => setTimeout(resolve, pollMs));
      } catch (error) {
        console.error("Outreach tick failed", error instanceof Error ? error.message : error);
        await runSocialTick();
        if (once) return;
        await new Promise((resolve) => setTimeout(resolve, pollMs));
      }
      continue;
    }
    console.log(`Rendering ${id}`);
    try {
      const result = await renderJob(id);
      console.log(`Finished ${id} via ${result.ttsProvider}: ${result.files.map((file) => file.name).join(", ")}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Render failed";
      console.error(`Job ${id} failed`, message);
      await sleep(heavyJobCooldownMs(message));
    }
    if (once) return;
  }
}

loop().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
