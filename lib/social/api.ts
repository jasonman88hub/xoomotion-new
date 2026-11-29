import { NextResponse } from "next/server";
import { readEnv } from "@/lib/env";
import { hashToken } from "@/lib/tokens";
import { absolute, localeFromForm } from "@/lib/redirects";
import { requireSuperAdminApi } from "@/lib/roles";
import { applySocialAction, type DraftFields, type SocialContext } from "@/lib/social/engine";
import { getPrisma } from "@/lib/prisma";
import { createPrismaSocialStore } from "@/lib/social/prisma-store";
import { parseApproverAllowlist, readSocialRuntime } from "@/lib/social/runtime";
import type { SocialStore } from "@/lib/social/store";
import { PILOT_BRAND_SLUG, type SocialActor, type SocialError, type SocialMedia, type SocialTarget } from "@/lib/social/types";
import { easternLocalToUtc } from "@/lib/social/time";
import { UnconfiguredTwoFactorVerifier, type TwoFactorVerifier } from "@/lib/social/two-factor";

export type BotDraftResult = { status: number; body: { error?: SocialError | "unauthorized" | "unavailable"; postId?: string; status?: string } };

export type AdminSocialResult = { status: 403 } | { status: 200; redirect: string } | { status: 503; redirect: string };

const REFUSED = new Set(["approve", "publish", "schedule", "request_approval", "record_published_url"]);

export function socialContext(input: { ip?: string; userAgent?: string; now?: Date; verifier?: TwoFactorVerifier } = {}): SocialContext & {
  verifier: TwoFactorVerifier;
} {
  return {
    now: input.now ?? new Date(),
    runtime: readSocialRuntime(),
    allowlist: parseApproverAllowlist(readEnv("SOCIAL_APPROVER_USER_IDS")),
    ip: input.ip ?? "",
    userAgent: input.userAgent ?? "",
    verifier: input.verifier ?? new UnconfiguredTwoFactorVerifier(),
  };
}

export function defaultSocialStore(): SocialStore | null {
  const prisma = getPrisma();
  if (!prisma) return null;
  return createPrismaSocialStore(prisma);
}

export async function handleBotDrafts(
  input: { authorization: string | null; payload: unknown; ip: string; userAgent: string },
  store: SocialStore,
  ctx: SocialContext,
): Promise<BotDraftResult> {
  const token = bearerToken(input.authorization);
  if (!token) return { status: 401, body: { error: "unauthorized" } };
  const row = await store.findBotByHash(hashToken(token));
  if (!row || row.revoked || row.scope !== "social:draft") return { status: 403, body: { error: "forbidden" } };
  const actor: SocialActor = { kind: "bot", id: row.id, name: row.name, scope: "social:draft" };
  const payload = asRecord(input.payload);
  const action = typeof payload.action === "string" ? payload.action : "";
  if (payload.status !== undefined && payload.status !== "draft") return { status: 403, body: { error: "forbidden" } };
  if (REFUSED.has(action)) {
    const postId = typeof payload.postId === "string" ? payload.postId : undefined;
    if (postId && (action === "approve" || action === "request_approval" || action === "record_published_url")) {
      const result = await applySocialAction(
        store,
        actor,
        action === "approve"
          ? { type: "approve", postId, proof: null }
          : action === "record_published_url"
            ? { type: "record_published_url", postId, channelId: String(payload.channelId ?? ""), publishedUrl: String(payload.publishedUrl ?? ""), proof: null }
            : { type: "request_approval", postId },
        ctx,
      );
      return { status: 403, body: { error: result.ok ? "forbidden" : result.error, postId } };
    }
    return { status: 403, body: { error: "forbidden", postId } };
  }
  const brand = await store.findBrand(PILOT_BRAND_SLUG);
  if (!brand) return { status: 503, body: { error: "unavailable" } };
  const fields = draftFields(payload);
  if (!fields) return { status: 400, body: { error: "invalid" } };
  if (action === "create") {
    const result = await applySocialAction(store, actor, { type: "create", brandId: brand.id, ...fields }, ctx);
    return result.ok ? { status: 201, body: { postId: result.postId, status: result.status } } : { status: 400, body: { error: result.error } };
  }
  if (action === "edit") {
    const postId = typeof payload.postId === "string" ? payload.postId : "";
    if (!postId) return { status: 400, body: { error: "invalid" } };
    const result = await applySocialAction(store, actor, { type: "edit", postId, ...fields }, ctx);
    if (!result.ok && result.error === "forbidden") return { status: 403, body: { error: "forbidden", postId } };
    return result.ok ? { status: 200, body: { postId: result.postId, status: result.status } } : { status: result.error === "not_found" ? 404 : 400, body: { error: result.error, postId } };
  }
  return { status: 403, body: { error: "forbidden" } };
}

export async function handleAdminSocial(
  user: { id: string; role: string } | null,
  form: FormData,
  store: SocialStore,
  ctx: SocialContext & { verifier: TwoFactorVerifier },
): Promise<AdminSocialResult> {
  if (requireSuperAdminApi(user)) return { status: 403 };
  if (!user) return { status: 403 };
  const locale = localeFromForm(form.get("locale"));
  const next = safeAdminPath(locale, String(form.get("next") ?? ""));
  const action = String(form.get("action") ?? "");
  if (action === "publish" || action === "schedule") return { status: 200, redirect: withNotice(next, "forbidden") };
  const actor: SocialActor = { kind: "human", id: user.id, role: user.role === "superadmin" ? "superadmin" : "admin" };
  const brand = await store.findBrand(PILOT_BRAND_SLUG);
  if (!brand) return { status: 503, redirect: withNotice(next, "unavailable") };
  if (action === "create") {
    const fields = fieldsFromForm(form);
    if (!fields) return { status: 200, redirect: withNotice(next, "invalid") };
    const result = await applySocialAction(store, actor, { type: "create", brandId: brand.id, ...fields }, ctx);
    if (!result.ok) return { status: 200, redirect: withNotice(next, result.error) };
    return { status: 200, redirect: absolute(`/${locale}/admin/social/posts/${result.postId}`).toString() };
  }
  const postId = String(form.get("postId") ?? "");
  if (!postId) return { status: 200, redirect: withNotice(next, "invalid") };
  if (action === "save" || action === "request_approval") {
    const fields = fieldsFromForm(form);
    if (!fields) return { status: 200, redirect: withNotice(next, "invalid") };
    const saved = await applySocialAction(store, actor, { type: "edit", postId, ...fields }, ctx);
    if (!saved.ok) return { status: 200, redirect: withNotice(next, saved.error) };
    if (action === "save") return { status: 200, redirect: withNotice(next, "saved") };
    const requested = await applySocialAction(store, actor, { type: "request_approval", postId }, ctx);
    return { status: 200, redirect: withNotice(requested.ok ? `/${locale}/admin/social/posts/${postId}/approval` : next, requested.ok ? "pending" : requested.error) };
  }
  if (action === "approve") {
    const proof = await ctx.verifier.freshProof(user.id, ctx.now);
    const result = await applySocialAction(store, actor, { type: "approve", postId, proof }, ctx);
    return { status: 200, redirect: withNotice(next, result.ok ? "scheduled" : result.error) };
  }
  if (action === "record_published_url") {
    const proof = await ctx.verifier.freshProof(user.id, ctx.now);
    const result = await applySocialAction(
      store,
      actor,
      {
        type: "record_published_url",
        postId,
        channelId: String(form.get("channelId") ?? ""),
        publishedUrl: String(form.get("publishedUrl") ?? ""),
        proof,
      },
      ctx,
    );
    return { status: 200, redirect: withNotice(next, result.ok ? "url_saved" : result.error) };
  }
  return { status: 200, redirect: withNotice(next, "invalid") };
}

export function botDraftResponse(result: BotDraftResult) {
  return NextResponse.json(result.body, { status: result.status });
}

export function adminSocialResponse(result: AdminSocialResult) {
  if (result.status === 403) return new Response("Forbidden", { status: 403 });
  return NextResponse.redirect(result.redirect, 303);
}

function bearerToken(header: string | null) {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function draftFields(payload: Record<string, unknown>): DraftFields | null {
  if (typeof payload.title !== "string" || typeof payload.body !== "string") return null;
  const when = payload.proposedScheduledAt;
  const proposedScheduledAt = when === null || when === undefined || when === "" ? null : typeof when === "string" ? when : null;
  if (when !== null && when !== undefined && when !== "" && proposedScheduledAt === null) return null;
  const media = parseMedia(payload.media ?? []);
  const targets = parseTargets(payload.targets ?? []);
  if (!media || !targets) return null;
  return { title: payload.title, body: payload.body, proposedScheduledAt, media, targets };
}

function fieldsFromForm(form: FormData): DraftFields | null {
  const title = String(form.get("title") ?? "");
  const body = String(form.get("body") ?? "");
  const local = String(form.get("proposedAt") ?? "").trim();
  const proposed = local ? easternLocalToUtc(local) : null;
  if (local && !proposed) return null;
  const mediaField = form.get("media");
  let rawMedia: unknown = [];
  if (typeof mediaField === "string" && mediaField.trim()) {
    try {
      rawMedia = JSON.parse(mediaField) as unknown;
    } catch {
      return null;
    }
  }
  const media = parseMedia(rawMedia);
  const targets = [...form.getAll("channelId")].filter((value): value is string => typeof value === "string").map((channelId) => ({
    channelId,
    options: {},
  }));
  if (!media) return null;
  return { title, body, proposedScheduledAt: proposed ? proposed.toISOString() : null, media, targets };
}

function parseMedia(value: unknown): SocialMedia[] | null {
  if (!Array.isArray(value)) return null;
  const media: SocialMedia[] = [];
  for (const item of value) {
    const row = asRecord(item);
    if (typeof row.r2Key !== "string" || typeof row.checksum !== "string") return null;
    const aspect = row.aspect === "landscape" || row.aspect === "portrait" || row.aspect === "unknown" ? row.aspect : null;
    if (!aspect || row.r2Key.includes("..")) return null;
    media.push({ r2Key: row.r2Key, checksum: row.checksum, aspect });
  }
  return media;
}

function parseTargets(value: unknown): SocialTarget[] | null {
  if (!Array.isArray(value)) return null;
  const targets: SocialTarget[] = [];
  for (const item of value) {
    const row = asRecord(item);
    if (typeof row.channelId !== "string" || !row.channelId) return null;
    targets.push({ channelId: row.channelId, options: {} });
  }
  return targets;
}

function safeAdminPath(locale: string, next: string) {
  const path = next.split("?")[0] ?? "";
  if (!path.startsWith(`/${locale}/admin/social`)) return `/${locale}/admin/social`;
  return path;
}

function withNotice(path: string, notice: string) {
  const url = absolute(path);
  url.searchParams.set("notice", notice);
  return url.toString();
}
