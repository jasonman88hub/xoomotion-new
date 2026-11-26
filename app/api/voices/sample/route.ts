import { connection } from "next/server";
import { isVideoLanguage } from "@/lib/script/types";
import { readCatalogObject } from "@/lib/storage";
import { isVoiceChoice, storedVoiceId } from "@/lib/voices";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const voice = url.searchParams.get("voice") ?? "";
  const language = url.searchParams.get("language") ?? "en";
  if (!isVoiceChoice(voice) || !isVideoLanguage(language)) {
    return new Response("Unknown voice", { status: 404 });
  }
  const voiceId = storedVoiceId(language, voice);
  const key = `voices/${voiceId.replace(/[^a-zA-Z0-9_-]/g, "_")}/${language}.mp3`;
  try {
    const bytes = await readCatalogObject(key);
    return new Response(new Uint8Array(bytes), {
      headers: { "content-type": "audio/mpeg", "cache-control": "public, max-age=86400" },
    });
  } catch {
    return new Response("Voice sample is not cached yet", { status: 404 });
  }
}
