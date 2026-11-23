import { hashPassword } from "@/lib/auth";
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
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Demo",
      passwordHash: hashPassword("Xoomotion-demo-1"),
      credits: 3,
      tier: "pro",
      customBranding: true,
    },
  });
  console.log("Seeded demo@xoomotion.test (password Xoomotion-demo-1) with 3 credits if the user was new.");
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
