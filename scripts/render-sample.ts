import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "@/lib/auth";
import { createDraftJob } from "@/lib/jobs";
import { getPrisma } from "@/lib/prisma";
import { extractOutline } from "@/lib/script/outline";
import { loadEnv } from "@/scripts/load-env";
import { renderJob } from "@/worker/render-job";

loadEnv();

async function main() {
  const prisma = getPrisma();
  if (!prisma) {
    console.log("DATABASE_URL is not set. Skipping sample render.");
    return;
  }
  const base = (process.env.SITE_URL ?? "http://127.0.0.1:43123").replace(/\/$/, "");
  const url = `${base}/sample/lumen`;
  const outline = await extractOutline(url);
  const user = await prisma.user.upsert({
    where: { email: "demo@xoomotion.test" },
    update: { credits: { increment: 1 } },
    create: {
      email: "demo@xoomotion.test",
      name: "Demo",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      mustChangePassword: true,
      credits: 2,
      tier: "starter",
    },
  });
  const job = await createDraftJob({
    userId: user.id,
    sourceType: "url",
    sourceUrl: url,
    languages: ["en"],
    outline,
  });
  await prisma.job.update({
    where: { id: job.id },
    data: { status: "queued", creditCharged: true },
  });
  await prisma.user.update({ where: { id: user.id }, data: { credits: { decrement: 1 } } });
  const result = await renderJob(job.id);
  const artifactDir = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
  await mkdir(artifactDir, { recursive: true });
  for (const file of result.files) {
    const source = path.join(result.dir, file.name);
    const target = path.join(artifactDir, `xoomotion-sample-${file.name}`);
    await copyFile(source, target);
    console.log(target);
  }
  const frame = path.join(result.dir, "en-16x9-0.png");
  await copyFile(frame, path.join(artifactDir, "xoomotion-sample-frame.png")).catch(() => undefined);
  console.log(`Sample job ${job.id} rendered with ${result.ttsProvider}`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
