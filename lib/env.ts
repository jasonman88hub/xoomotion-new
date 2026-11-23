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
