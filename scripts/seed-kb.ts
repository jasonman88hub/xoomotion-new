// Updates managed KB rows (customized rows are skipped) for whatever DATABASE_URL is set.
// Production reseed, only after owner approval:
//   npx tsx scripts/seed-kb.ts
import { loadEnv } from "@/scripts/load-env";
import { upsertManagedArticles } from "@/lib/support/store";

loadEnv();

async function main() {
  const result = await upsertManagedArticles();
  console.log(`kb articles written ${result.written} of ${result.total}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "seed failed";
  console.error(message);
  process.exit(1);
});
