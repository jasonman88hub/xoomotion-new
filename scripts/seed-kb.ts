// Point DATABASE_URL at a Neon preview branch. Do not run this against production.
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
