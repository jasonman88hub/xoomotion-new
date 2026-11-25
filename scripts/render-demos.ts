import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "@/lib/auth";
import { createDraftJob, readStoredScript } from "@/lib/jobs";
import { getPrisma } from "@/lib/prisma";
import { extractOutline } from "@/lib/script/outline";
import { loadEnv } from "@/scripts/load-env";
import { run } from "@/worker/exec";
import { renderJob } from "@/worker/render-job";

loadEnv();

const jobs = [
  {
    path: "/sample/northline",
    file: "northline-16x9",
    aspect: "landscape-en.mp4",
  },
  {
    path: "/sample/kin",
    file: "kin-9x16",
    aspect: "portrait-en.mp4",
  },
] as const;

async function main() {
  const prisma = getPrisma();
  if (!prisma) {
    console.log("DATABASE_URL is not set. Skipping demo render.");
    return;
  }
  const base = (process.env.SITE_URL ?? "http://127.0.0.1:43123").replace(/\/$/, "");
  const user = await prisma.user.upsert({
    where: { email: "demo@xoomotion.test" },
    update: { credits: { increment: jobs.length } },
    create: {
      email: "demo@xoomotion.test",
      name: "Demo",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      mustChangePassword: true,
      credits: jobs.length,
      tier: "pack3",
    },
  });
  const publicDir = path.join(process.cwd(), "public", "demos");
  const artifactDir = process.env.ARTIFACT_DIR ?? "/opt/cursor/artifacts";
  await mkdir(publicDir, { recursive: true });
  await mkdir(artifactDir, { recursive: true });

  for (const item of jobs) {
    const url = `${base}${item.path}`;
    const outline = await extractOutline(url);
    const job = await createDraftJob({
      userId: user.id,
      sourceType: "url",
      sourceUrl: url,
      languages: ["en"],
      outline,
    });
    const stored = readStoredScript(job.scriptJson ?? null);
    if (stored) {
      const selectors = item.path.endsWith("northline") ? ["#hero", "#follow"] : ["#hero", "#week"];
      stored.versions.forEach((version) => {
        version.scenes.forEach((scene, index) => {
          const selector = selectors[Math.min(index, selectors.length - 1)];
          scene.highlightSelector = selector;
          scene.focusText = undefined;
        });
      });
      await prisma.job.update({
        where: { id: job.id },
        data: { scriptJson: JSON.stringify(stored), status: "queued", creditCharged: true },
      });
    } else {
      await prisma.job.update({
        where: { id: job.id },
        data: { status: "queued", creditCharged: true },
      });
    }
    await prisma.user.update({ where: { id: user.id }, data: { credits: { decrement: 1 } } });
    const result = await renderJob(job.id);
    const source = path.join(result.dir, item.aspect);
    const mp4 = path.join(publicDir, `${item.file}.mp4`);
    const poster = path.join(publicDir, `${item.file}.jpg`);
    await run("ffmpeg", [
      "-y",
      "-i",
      source,
      "-c:v",
      "libx264",
      "-crf",
      "30",
      "-preset",
      "medium",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      "-movflags",
      "+faststart",
      mp4,
    ]);
    await run("ffmpeg", ["-y", "-ss", "1.2", "-i", mp4, "-frames:v", "1", "-q:v", "4", poster]);
    await copyFile(mp4, path.join(artifactDir, `xoomotion-demo-${item.file}.mp4`));
    await copyFile(poster, path.join(artifactDir, `xoomotion-demo-${item.file}.jpg`));
    console.log(mp4);
  }
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
