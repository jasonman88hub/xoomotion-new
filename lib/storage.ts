import path from "node:path";
import { readEnv } from "@/lib/env";

export function storageRoot() {
  return readEnv("STORAGE_DIR") ?? path.join(process.cwd(), "storage");
}

export function jobDir(jobId: string) {
  return path.join(storageRoot(), "jobs", jobId);
}
