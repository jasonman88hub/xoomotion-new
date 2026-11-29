export type SocialRuntime = {
  publishEnabled: boolean;
  sandbox: boolean;
};

export type PublishGate = { ok: true; mode: "sandbox" } | { ok: false; reason: "kill_switch" | "live_disabled" };

/**
 * Sandbox is the default. Publishing stays off unless SOCIAL_PUBLISH_ENABLED is
 * the exact string "true". SOCIAL_SANDBOX=false is the live switch, and this
 * build refuses it because no live transport exists.
 */
export function readSocialRuntime(env: Record<string, string | undefined> = process.env): SocialRuntime {
  return {
    publishEnabled: env.SOCIAL_PUBLISH_ENABLED === "true",
    sandbox: env.SOCIAL_SANDBOX !== "false",
  };
}

export function publishGate(runtime: SocialRuntime): PublishGate {
  if (!runtime.sandbox) return { ok: false, reason: "live_disabled" };
  if (!runtime.publishEnabled) return { ok: false, reason: "kill_switch" };
  return { ok: true, mode: "sandbox" };
}

export function parseApproverAllowlist(raw: string | undefined): string[] | null {
  if (!raw?.trim()) return null;
  const ids = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return ids.length > 0 ? ids : null;
}
