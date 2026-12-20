import { connection, NextResponse } from "next/server";
import { consumeRate } from "@/lib/account-access";
import { currentUser } from "@/lib/auth";
import { recordEvent } from "@/lib/events";
import { createBrowsingJob, createDraftJob } from "@/lib/jobs";
import { absolute, localeFromForm } from "@/lib/redirects";
import { getPlan } from "@/lib/pricing";
import { BrowserOutlineNeeded, extractOutline, extractUploadOutline, OutlineLimitError } from "@/lib/script/outline";
import { ScriptTooThinError } from "@/lib/script/pipeline";
import { sourceText } from "@/lib/script/copy-type";
import { sourceSufficiency } from "@/lib/script/sufficiency";
import { isNarrationStyle, isVideoLanguage, type VideoLanguage } from "@/lib/script/types";
import { getPrisma } from "@/lib/prisma";
import { decideTargetSeconds, requestedSecondsFromMinutes } from "@/lib/long-video";
import { accessFromBalances, creditBalances, highestTier, languageAllowed } from "@/lib/tiers";
import { normalizeAspect } from "@/lib/perks";
import { randomUUID } from "node:crypto";
import { resolveMusicRequest } from "@/lib/music";
import { draftAllowed } from "@/lib/draft-limit";
import { assertPublicHttpUrl, BlockedUrlError } from "@/lib/url-guard";
import { defaultVoice, isPack1Voice, isVoiceChoice, storedVoiceId } from "@/lib/voices";
import { uploadIssue } from "@/lib/sources/upload";
import type { SourceKind } from "@/lib/sources/kind";
import { assignedPasswordRedirect } from "@/lib/password-change";

export async function POST(request: Request) {
  await connection();
  const form = await request.formData();
  const locale = localeFromForm(form.get("locale"));
  const user = await currentUser();
  const blocked = assignedPasswordRedirect(user, locale);
  if (blocked) return blocked;
  if (!user) return NextResponse.redirect(absolute(`/${locale}/login?next=/${locale}/dashboard/new`, request), 303);
  const tab = tabFrom(String(form.get("sourceType") ?? "url"));
  const languages = normalizeLanguages(form.getAll("languages").map(String), user.tier);
  const requestedVoice = String(form.get("voice") ?? "");
  const quota = await draftAllowed(getPrisma()!, user);
  if (!quota.ok) return NextResponse.redirect(absolute(`/${locale}/dashboard/new?tab=${tab}&error=quota`, request), 303);
  const balances = await creditBalances(getPrisma()!, user.id, user.credits);
  const access = accessFromBalances(balances);
  if (languages.some((language) => !languageAllowed(language, access.languages))) {
    return NextResponse.redirect(absolute(`/${locale}/dashboard/new?tab=${tab}&error=language`, request), 303);
  }
  let voiceChoice = isVoiceChoice(requestedVoice) ? requestedVoice : defaultVoice();
  if (!access.extendedVoices && !isPack1Voice(voiceChoice)) voiceChoice = defaultVoice();
  const voice = storedVoiceId(languages[0] ?? "en", voiceChoice);
  const aspect = normalizeAspect(highestTier(balances), String(form.get("aspect") ?? ""));
  const requestedStyle = String(form.get("style") ?? "");
  const style = isNarrationStyle(requestedStyle) && (access.styles || requestedStyle === "professional") ? requestedStyle : "professional";
  const back = (code: string) => NextResponse.redirect(absolute(`/${locale}/dashboard/new?tab=${tab}&error=${code}`, request), 303);
  const length = decideTargetSeconds({
    role: user.role,
    grantMinutes: user.longVideoMinutes,
    tierMaxSeconds: access.maxSeconds,
    requestedSeconds: requestedSecondsFromMinutes(String(form.get("targetMinutes") ?? "")),
  });
  if (!length.ok) return back("length");
  const music = resolveMusicRequest({
    requested: String(form.get("music") ?? ""),
    tier: highestTier(balances) ?? "pack1",
    seed: `${user.id}:${randomUUID()}`,
  });
  if (!music.ok) return back("music");
  const musicId = music.musicId;
  try {
    if (tab !== "website") {
      const allowed = await consumeRate(`upload:user:${user.id}`, 20);
      if (!allowed) return back("rate");
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) return back("file");
      const filename = file.name || "upload.bin";
      const bytes = Buffer.from(await file.arrayBuffer());
      const issue = uploadIssue(tab, bytes, filename);
      if (issue === "size") return back("size");
      if (issue) return back("type");
      let outline;
      try {
        outline = await extractUploadOutline(bytes, filename);
      } catch (error) {
        const code = error instanceof OutlineLimitError ? error.code : "file";
        return back(code);
      }
      const docx = filename.toLowerCase().endsWith(".docx");
      const check = sourceSufficiency(sourceText(outline), length.maxSeconds);
      if (!check.enough) return thinBack(locale, tab, check.seconds, check.floor, undefined, request);
      const job = await createDraftJob({
        userId: user.id,
        sourceType: "upload",
        filename,
        fileBytes: bytes,
        languages,
        voice,
        musicId,
        uiLocale: locale,
        outline,
        slideCount: outline.slideCount,
        slides: outline.slides,
        scriptSource: docx ? "url" : "upload",
        maxSeconds: length.maxSeconds,
        targetSeconds: length.targetSeconds,
        internal: length.internal,
        aspect,
        style,
      });
      await recordEvent({ type: "draft", userId: user.id, jobId: job.id, meta: { source: docx ? "doc" : "ppt" } });
      return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${job.id}`, request), 303);
    }

    const url = String(form.get("url") ?? "").trim();
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return back("url");
    }
    try {
      await assertPublicHttpUrl(parsed.toString());
    } catch (error) {
      if (error instanceof BlockedUrlError) return back("url");
      throw error;
    }
    let outline;
    try {
      outline = await extractOutline(parsed.toString());
    } catch (error) {
      if (error instanceof BlockedUrlError) return back("url");
      if (!(error instanceof BrowserOutlineNeeded)) throw error;
      const job = await createBrowsingJob({
        userId: user.id,
        sourceUrl: parsed.toString(),
        languages,
        voice,
        musicId,
        uiLocale: locale,
        aspect,
        style,
        targetSeconds: length.targetSeconds,
        internal: length.internal,
      });
      await recordEvent({ type: "draft", userId: user.id, jobId: job.id, meta: { source: parsed.hostname, browser: true } });
      return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${job.id}`, request), 303);
    }
    const check = sourceSufficiency(sourceText(outline), length.maxSeconds);
    if (!check.enough) return thinBack(locale, tab, check.seconds, check.floor, parsed.toString(), request);
    const job = await createDraftJob({
      userId: user.id,
      sourceType: "url",
      sourceUrl: parsed.toString(),
      languages,
      voice,
      musicId,
      uiLocale: locale,
      outline,
      maxSeconds: length.maxSeconds,
      targetSeconds: length.targetSeconds,
      internal: length.internal,
      aspect,
      style,
    });
    await recordEvent({ type: "draft", userId: user.id, jobId: job.id, meta: { source: parsed.hostname } });
    return NextResponse.redirect(absolute(`/${locale}/dashboard/jobs/${job.id}`, request), 303);
  } catch (error) {
    if (error instanceof ScriptTooThinError) {
      const need = length.maxSeconds > 120 ? length.maxSeconds : length.maxSeconds >= 90 ? 90 : 60;
      const pageUrl = tab === "website" ? String(form.get("url") ?? "") : undefined;
      return thinBack(locale, tab, Math.max(0, Math.round(error.seconds)), need, pageUrl, request);
    }
    return back("draft");
  }
}

function thinBack(locale: string, tab: string, have: number, need: number, url?: string, request?: Request) {
  const params = new URLSearchParams({ tab, error: "thin", have: String(have), need: String(need) });
  if (url) params.set("url", url);
  return NextResponse.redirect(absolute(`/${locale}/dashboard/new?${params}`, request), 303);
}

function tabFrom(value: string): SourceKind {
  if (value === "ppt" || value === "upload") return "ppt";
  if (value === "doc") return "doc";
  return "website";
}

function normalizeLanguages(values: string[], tier: string): VideoLanguage[] {
  const unique = values.filter(isVideoLanguage).filter((value, index, all) => all.indexOf(value) === index);
  const limit = getPlan(tier)?.languages ?? 1;
  const chosen = unique.length > 0 ? unique : (["en"] as VideoLanguage[]);
  return chosen.slice(0, limit);
}
