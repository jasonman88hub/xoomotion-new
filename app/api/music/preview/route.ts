import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { musicCatalog } from "@/lib/music";
import { readCatalogObject } from "@/lib/storage";

export async function GET(request: Request) {
  await connection();
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const track = musicCatalog.find((item) => item.id === id);
  if (!track) return new Response("Unknown track", { status: 404 });
  try {
    const bytes = await readCatalogObject(track.fileKey);
    return audio(bytes);
  } catch {
    try {
      const file = path.join(process.cwd(), "public", track.previewPath);
      return audio(await readFile(file));
    } catch {
      return new Response("Music preview is not cached yet", { status: 404 });
    }
  }
}

function audio(bytes: Buffer) {
  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": "audio/mpeg", "cache-control": "public, max-age=86400" },
  });
}
