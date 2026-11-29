import { getPrisma } from "@/lib/prisma";
import { createPrismaSocialStore } from "@/lib/social/prisma-store";
import { assertLocalDatabase, seedXooerPilot } from "@/lib/social/seed-pilot";
import { loadEnv } from "@/scripts/load-env";

loadEnv();

async function main() {
  const url = process.env.DATABASE_URL;
  assertLocalDatabase(url);
  const prisma = getPrisma();
  if (!prisma) throw new Error("DATABASE_URL is not set");
  await seedXooerPilot(createPrismaSocialStore(prisma));
  console.log("Seeded the XOOER social pilot on localhost.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Seed failed");
    process.exit(1);
  })
  .finally(async () => {
    const prisma = getPrisma();
    await prisma?.$disconnect();
  });
