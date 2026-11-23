import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

for (const file of [".env", ".env.local"]) {
  const full = resolve(process.cwd(), file);
  if (existsSync(full)) process.loadEnvFile(full);
}

if (!process.env.DATABASE_URL) {
  console.log("DATABASE_URL is not set. Skipping prisma db push.");
  process.exit(0);
}

const result = spawnSync("npx", ["prisma", "db", "push"], {
  stdio: "inherit",
  env: process.env,
  shell: process.platform === "win32",
});

process.exit(result.status ?? 1);
