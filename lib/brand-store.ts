import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isR2Configured, putCatalogObject, readCatalogObject, storageRoot } from "@/lib/storage";

export function brandKey(userId: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(userId)) throw new Error("Bad user id");
  return `brands/${userId}/logo`;
}

export async function writeBrandLogo(userId: string, bytes: Buffer, contentType: string) {
  const key = brandKey(userId);
  if (isR2Configured()) {
    await putCatalogObject(key, bytes, contentType);
    return key;
  }
  const dest = path.join(storageRoot(), key);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, bytes);
  return key;
}

export async function readBrandLogo(key: string) {
  if (!key.startsWith("brands/") || key.includes("..")) return null;
  if (isR2Configured()) {
    try {
      return await readCatalogObject(key);
    } catch {
      return null;
    }
  }
  try {
    return await readFile(path.join(storageRoot(), key));
  } catch {
    return null;
  }
}

export async function removeBrandLogo(key: string | null | undefined) {
  if (!key) return;
  if (!isR2Configured()) {
    const dest = path.join(storageRoot(), key);
    await writeFile(dest, Buffer.alloc(0)).catch(() => undefined);
  }
}
