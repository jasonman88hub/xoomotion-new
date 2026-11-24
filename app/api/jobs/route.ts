import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { createDraftJob } from "@/lib/jobs";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPlan } from "@/lib/pricing";
import { extractOutline, extractUploadOutline } from "@/lib/script/outline";
import { isVideoLanguage, type VideoLanguage } from "@/lib/script/types";
import { storageRoot } from "@/lib/storage";
import { getPrisma } from "@/lib/prisma";
import { creditBalances, accessFromBalances } from "@/lib/tiers";
import { DEFAULT_MUSIC, isMusicId } from "@/lib/music";
import { defaultVoice, isVoiceId } from "@/lib/voices";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/start`), 303);
  const sourceType = String(form.get("sourceType") ?? "url");
  const languages = normalizeLanguages(form.getAll("languages").map(String), user.tier);
  const requestedVoice = String(form.get("voice") ?? "");
  const voice = isVoiceId(requestedVoice) ? requestedVoice : defaultVoice(languages[0] ?? "en");
  const requestedMusic = String(form.get("music") ?? "");
  const requested = isMusicId(requestedMusic) ? requestedMusic : DEFAULT_MUSIC;
  const balances = await creditBalances(getPrisma()!, user.id, user.credits);
  const musicId = accessFromBalances(balances).music ? requested : DEFAULT_MUSIC;
  try {
    if (sourceType === "upload") {
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.redirect(absolute(`/${locale}/start?mode=upload&error=file`), 303);
      }
      if (file.size > 25 * 1024 * 1024) {
        return NextResponse.redirect(absolute(`/${locale}/start?mode=upload&error=size`), 303);
      }
      const filename = file.name || "upload.bin";
      if (!/\.(pdf|pptx?)$/i.test(filename)) {
        return NextResponse.redirect(absolute(`/${locale}/start?mode=upload&error=type`), 303);
      }
      const bytes = Buffer.from(await file.arrayBuffer());
      const incoming = path.join(storageRoot(), "incoming");
      await mkdir(incoming, { recursive: true });
      const temp = path.join(incoming, `${randomUUID()}-${path.basename(filename)}`);
      await writeFile(temp, bytes);
      try {
        const outline = await extractUploadOutline(temp, filename);
        const job = await createDraftJob({
          userId: user.id,
          sourceType: "upload",
          filename,
          fileBytes: bytes,
          languages,
          voice,
          musicId,
          outline,
          slideCount: outline.slideCount,
        });
        return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${job.id}`), 303);
      } finally {
        await rm(temp, { force: true });
      }
    }

    const url = String(form.get("url") ?? "").trim();
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return NextResponse.redirect(absolute(`/${locale}/start?error=url`), 303);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return NextResponse.redirect(absolute(`/${locale}/start?error=url`), 303);
    }
    const outline = await extractOutline(parsed.toString());
    const job = await createDraftJob({
      userId: user.id,
      sourceType: "url",
      sourceUrl: parsed.toString(),
      languages,
      voice,
      musicId,
      outline,
    });
    return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${job.id}`), 303);
  } catch (error) {
    const message = error instanceof Error ? error.message : "draft failed";
    return NextResponse.redirect(
      absolute(`/${locale}/start?error=${encodeURIComponent(message.slice(0, 180))}`),
      303,
    );
  }
}

function normalizeLanguages(values: string[], tier: string): VideoLanguage[] {
  const unique = values.filter(isVideoLanguage).filter((value, index, all) => all.indexOf(value) === index);
  const limit = getPlan(tier)?.languages ?? 1;
  const chosen = unique.length > 0 ? unique : (["en"] as VideoLanguage[]);
  return chosen.slice(0, limit);
}
