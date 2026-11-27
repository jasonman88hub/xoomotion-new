/**
 * Dynamic env access. Next.js inlines literal `process.env.NAME` at build
 * time, which is how a missing DATABASE_URL becomes an empty string baked
 * into the server bundle. Bracket access stays runtime.
 */
export function readEnv(name: string): string | undefined {
  const value = process.env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function isDatabaseConfigured() {
  return Boolean(readEnv("DATABASE_URL"));
}

export function isStripeConfigured() {
  return Boolean(readEnv("STRIPE_SECRET_KEY"));
}

export function isStripePublishableConfigured() {
  return Boolean(readEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"));
}

export function isHeygenConfigured() {
  return Boolean(readEnv("HEYGEN_API_KEY"));
}

export function isLlmConfigured() {
  return Boolean(readEnv("OPENAI_API_KEY"));
}

/**
 * Showcase keeps the public site up with purchasing turned off.
 * NEXT_PUBLIC_SHOWCASE_MODE=1 forces it on. 0 forces it off.
 * When the flag is unset, showcase is on if Stripe or the database is missing.
 */
/**
 * The phone preview at /[locale]/preview/mobile is for local dev and Vercel
 * preview builds. Production, and a production Node process with no Vercel
 * env, must not serve it.
 */
export function hideMobilePreview() {
  const vercelEnv = readEnv("VERCEL_ENV");
  if (vercelEnv === "production") return true;
  return !vercelEnv && readEnv("NODE_ENV") === "production";
}

export function isShowcaseMode() {
  const flag = (readEnv("NEXT_PUBLIC_SHOWCASE_MODE") ?? "").toLowerCase();
  if (flag === "1" || flag === "true" || flag === "on") return true;
  if (flag === "0" || flag === "false" || flag === "off") return false;
  return !isDatabaseConfigured() || !isStripeConfigured();
}
