import { readEnv } from "@/lib/env";

/**
 * Showing the one-time sign-in link on screen hands the session to whoever typed the
 * email address, so anyone could sign in as any account (including an admin).
 * It is only allowed for local development: never on Vercel, never in a production
 * build, and only when MAGIC_LINK_ON_SCREEN=1 is set explicitly.
 */
export function allowOnScreenMagicLink(env: {
  VERCEL?: string;
  NODE_ENV?: string;
  MAGIC_LINK_ON_SCREEN?: string;
} = {
  VERCEL: readEnv("VERCEL"),
  NODE_ENV: process.env.NODE_ENV,
  MAGIC_LINK_ON_SCREEN: readEnv("MAGIC_LINK_ON_SCREEN"),
}) {
  if (env.VERCEL) return false;
  if (env.NODE_ENV === "production") return false;
  return env.MAGIC_LINK_ON_SCREEN === "1";
}
