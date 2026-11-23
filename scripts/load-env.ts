import { existsSync } from "node:fs";
import { resolve } from "node:path";

export function loadEnv() {
  for (const file of [".env", ".env.local"]) {
    const full = resolve(process.cwd(), file);
    if (existsSync(full)) {
      process.loadEnvFile(full);
    }
  }
}
