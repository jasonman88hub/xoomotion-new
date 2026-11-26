/**
 * Upload public/audio/music/*.mp3 to the catalogue R2 keys.
 * Re-running overwrites the same key, so it is safe to repeat.
 * Do not point this at production until the music change is approved.
 * The script prints keys and byte counts only. It never prints credentials.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { musicCatalog } from "@/lib/music";
import { putCatalogObject, readR2Config } from "@/lib/storage";

async function main() {
  if (!readR2Config()) {
    console.error("R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET.");
    process.exit(1);
  }
  const dir = path.join(process.cwd(), "public/audio/music");
  for (const track of musicCatalog) {
    const file = path.join(dir, `${track.id}.mp3`);
    const body = await readFile(file);
    await putCatalogObject(track.fileKey, body, "audio/mpeg");
    console.log(`uploaded ${track.fileKey} (${body.length} bytes)`);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "upload failed";
  console.error(message);
  process.exit(1);
});
