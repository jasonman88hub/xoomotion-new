import { hashPassword } from "@/lib/auth";
import { createDraftJob } from "@/lib/jobs";
import { getPrisma } from "@/lib/prisma";
import { loadEnv } from "@/scripts/load-env";

loadEnv();

async function main() {
  const prisma = getPrisma();
  if (!prisma) {
    console.log("DATABASE_URL is not set. Skipping seed.");
    return;
  }
  const email = "demo@xoomotion.test";
  const demo = await prisma.user.upsert({
    where: { email },
    update: {
      name: "Mina Chen",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 5,
      role: "customer",
    },
    create: {
      email,
      name: "Mina Chen",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 5,
      role: "customer",
      tier: "pro",
      customBranding: true,
    },
  });
  await prisma.user.upsert({
    where: { email: "admin@xoomotion.test" },
    update: { role: "admin", name: "Jason Wan", passwordHash: hashPassword("Xoomotion-admin-1") },
    create: {
      email: "admin@xoomotion.test",
      name: "Jason Wan",
      passwordHash: hashPassword("Xoomotion-admin-1"),
      credits: 0,
      role: "admin",
    },
  });
  await prisma.job.deleteMany({ where: { userId: demo.id, status: "choosing" } });
  const draft = await createDraftJob({
    userId: demo.id,
    sourceType: "url",
    sourceUrl: "https://northline.example",
    languages: ["en"],
    voice: "avery",
    outline: {
      url: "https://northline.example",
      title: "Northline",
      description: "A light that follows your work.",
      headings: ["Northline", "Locked beam", "No glare"],
    },
  });
  console.log(`Seeded demo@xoomotion.test (password Xoomotion-demo-1) with 5 credits. Style picker job ${draft.id}.`);
  console.log("Seeded admin@xoomotion.test (password Xoomotion-admin-1).");
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
