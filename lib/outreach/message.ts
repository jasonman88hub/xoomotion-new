import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const DEFAULT_SUBJECT = "A quick idea for your homepage";

export const DEFAULT_LOCATION_LINE = "Hong Kong · Shanghai · New York";

export const HOME_URL = "https://xoomotion.com";

const PERSONALIZATION = /\{(?:Company|Domain|one_line|product|sender_name|tracking_link|demo_link|DEMO_VIDEO_URL)\}/;

export function defaultOutreachBody(demoVideoUrl: string) {
  const demo = demoVideoUrl.trim();
  const demoLine = demo ? `Watch the XOOER demo -> ${demo}` : "Watch the XOOER demo ->";
  return [
    "Hi there,",
    "",
    "I came across your website and really liked what you're building.",
    "",
    "One small thought: there's no explainer video on your homepage yet. A friendly 60-second video can walk new visitors through what you do before they scroll away, and it often turns a quick visit into a real conversation.",
    "",
    "That's what we do at XOOMOTION. We turn your website into a polished explainer video, with the script, voiceover and animation all handled for you, in English, Traditional or Simplified Chinese. Packs start at just $9.90.",
    "",
    "Here's one we made for XOOER, an AI search visibility platform:",
    demoLine,
    "",
    "Start your own here: https://xoomotion.com",
    "",
    "Would you like one for your business? Happy to help.",
    "",
    "If it's not a fit right now, just reply \"no\" and we won't email again.",
    "",
    "Cheers,",
    "The XOOMOTION Team",
    "XOOMOTION, a XOOCITY member company.",
  ].join("\n");
}

export function hasPersonalization(value: string) {
  return PERSONALIZATION.test(value);
}

export function applyDemoUrl(body: string, previous: string, next: string) {
  const from = previous.trim();
  const to = next.trim();
  let updated = body;
  if (from && from !== to && updated.includes(from)) updated = updated.split(from).join(to);
  if (!to || updated.includes(to)) return updated;
  if (/Watch the XOOER demo ->[ \t]*$/m.test(updated)) {
    return updated.replace(/Watch the XOOER demo ->[ \t]*$/m, `Watch the XOOER demo -> ${to}`);
  }
  return updated;
}

export type ClickKind = "home" | "demo";

export function parseClickKind(value: string | null): ClickKind | null {
  if (value === "home" || value === "demo") return value;
  return null;
}

export function newOutreachToken() {
  return randomBytes(24).toString("hex");
}

export function tokenMatches(stored: string, given: string) {
  const left = Buffer.from(stored);
  const right = Buffer.from(given);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function trackingUrl(input: { site: string; leadId: string; sendId: string; token: string; kind: ClickKind }) {
  const url = new URL("/api/outreach/c", input.site);
  url.searchParams.set("lead", input.leadId);
  url.searchParams.set("send", input.sendId);
  url.searchParams.set("token", input.token);
  url.searchParams.set("kind", input.kind);
  return url.toString();
}

export function unsubscribeUrl(site: string, token: string) {
  const url = new URL("/api/outreach/u", site);
  url.searchParams.set("token", token);
  return url.toString();
}

export function homeDestination(leadId: string) {
  const url = new URL(HOME_URL);
  url.searchParams.set("lead", leadId);
  return url.toString();
}

export function demoDestination(demoUrl: string, leadId: string) {
  const url = new URL(demoUrl);
  url.searchParams.set("lead", leadId);
  return url.toString();
}

export function wrapOutreachLinks(
  body: string,
  input: { site: string; leadId: string; sendId: string; token: string; demoUrl: string },
) {
  const demo = input.demoUrl.trim();
  const demoToken = "\u0000DEMO\u0000";
  const homeToken = "\u0000HOME\u0000";
  let next = body;
  const demoIsHome = demo === HOME_URL || demo === `${HOME_URL}/`;
  if (demo && !demoIsHome && next.includes(demo)) next = next.split(demo).join(demoToken);
  next = next.replace(/https?:\/\/(?:www\.)?xoomotion\.com\/?(?=[\s)>"']|$)/gi, homeToken);
  const home = trackingUrl({ ...input, kind: "home" });
  const trackedDemo = trackingUrl({ ...input, kind: "demo" });
  return next.split(homeToken).join(home).split(demoToken).join(trackedDemo);
}

export function appendCompliance(body: string, input: { locationLine: string; unsubscribeUrl: string }) {
  const location = input.locationLine.trim();
  const trimmed = body.replace(/\s+$/, "");
  const withLocation = location ? `${trimmed}\n${location}` : trimmed;
  return `${withLocation}\n\nUnsubscribe: ${input.unsubscribeUrl}`;
}

export function outgoingMessage(input: {
  subject: string;
  body: string;
  demoUrl: string;
  locationLine: string;
  site: string;
  leadId: string;
  sendId: string;
  token: string;
}) {
  const wrapped = wrapOutreachLinks(input.body, input);
  return {
    subject: input.subject.trim(),
    body: appendCompliance(wrapped, {
      locationLine: input.locationLine,
      unsubscribeUrl: unsubscribeUrl(input.site, input.token),
    }),
    unsubscribeUrl: unsubscribeUrl(input.site, input.token),
  };
}

export function listUnsubscribeHeaders(unsubscribe: string) {
  return {
    "List-Unsubscribe": `<${unsubscribe}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

export const SUPPRESSION_REASONS = ["unsubscribed", "bounced", "complained", "replied", "no"] as const;
export type SuppressionReason = (typeof SUPPRESSION_REASONS)[number];

export function isSuppressionReason(value: string): value is SuppressionReason {
  return (SUPPRESSION_REASONS as readonly string[]).includes(value);
}

export function canEmailLead(input: { status: string; personal: boolean; mxOk: boolean | null; suppressed: boolean }) {
  if (input.suppressed || input.personal || input.mxOk !== true || input.status !== "new") return false;
  return true;
}

export function campaignMaySend(status: string) {
  return status === "sending";
}

export function clampCap(value: number) {
  if (!Number.isInteger(value) || value < 1) return 50;
  return Math.min(value, 2000);
}

export function effectiveCap(globalCap: number, campaignCap: number) {
  return Math.min(clampCap(globalCap), clampCap(campaignCap));
}

export function remainingDaily(cap: number, used: number) {
  if (!Number.isFinite(used) || used < 0) return clampCap(cap);
  return Math.max(0, clampCap(cap) - Math.floor(used));
}

export function slotsLeft(input: { globalCap: number; globalUsed: number; campaignCap: number; campaignUsed: number }) {
  return Math.min(remainingDaily(input.globalCap, input.globalUsed), remainingDaily(input.campaignCap, input.campaignUsed));
}

export function utcDayStart(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export type StartProblem = "location" | "demo" | "resend" | "plain" | "empty" | "body";

export function startProblems(input: {
  subject: string;
  body: string;
  demoVideoUrl: string;
  locationLine: string;
  resendConfigured: boolean;
}) {
  const problems: StartProblem[] = [];
  if (!input.subject.trim() || !input.body.trim()) problems.push("empty");
  if (hasPersonalization(input.subject) || hasPersonalization(input.body)) problems.push("plain");
  if (!isPublicHttpUrl(input.demoVideoUrl) || !input.body.includes(input.demoVideoUrl.trim())) problems.push("demo");
  if (!input.locationLine.trim()) problems.push("location");
  if (!input.resendConfigured) problems.push("resend");
  return problems;
}

export function isPublicHttpUrl(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    if (!url.hostname || url.username || url.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function verifySvixSignature(input: {
  secret: string;
  id: string;
  timestamp: string;
  body: string;
  signature: string;
  now?: number;
}) {
  const stamped = Number(input.timestamp);
  const now = input.now ?? Date.now();
  if (!Number.isFinite(stamped) || Math.abs(now - stamped * 1000) > 5 * 60 * 1000) return false;
  const raw = input.secret.startsWith("whsec_") ? input.secret.slice("whsec_".length) : input.secret;
  const key = Buffer.from(raw, "base64");
  if (key.length === 0) return false;
  const expected = createHmac("sha256", key).update(`${input.id}.${input.timestamp}.${input.body}`).digest("base64");
  return input.signature.split(" ").some((part) => {
    if (!part.startsWith("v1,")) return false;
    const given = Buffer.from(part.slice(3));
    const want = Buffer.from(expected);
    return given.length === want.length && timingSafeEqual(given, want);
  });
}
