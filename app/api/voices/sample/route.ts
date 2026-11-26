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
  const keys = [`voices/${safeKey(voiceId)}/${language}.mp3`, `voices/${safeKey(voice)}/${language}.mp3`];
  for (const key of keys) {
    try {
      const bytes = await readCatalogObject(key);
      return new Response(new Uint8Array(bytes), {
        headers: { "content-type": "audio/mpeg", "cache-control": "public, max-age=86400" },
      });
    } catch {
      // Try the logical voice id when the HeyGen id is not cached.
    }
  }
  return new Response("Voice sample is not cached yet", { status: 404 });
}

function safeKey(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_");
}
