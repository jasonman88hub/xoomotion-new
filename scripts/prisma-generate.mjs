import { spawnSync } from "node:child_process";

// prisma generate validates env("DATABASE_URL") even though it never connects.
// A missing variable is the Vercel P1012 failure. Inject a placeholder only in
// the child process so Next does not inline it into the server bundle.
const env = { ...process.env };
if (!env.DATABASE_URL) {
  env.DATABASE_URL =
    "postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder";
}

const result = spawnSync("npx", ["prisma", "generate"], {
  stdio: "inherit",
  env,
  shell: process.platform === "win32",
});

process.exit(result.status ?? 1);
