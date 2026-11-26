import { readEnv } from "@/lib/env";

/**
 * espeak-ng is a local stand-in for tests. A deployed web app or the Fly worker
 * must never speak with it. Production refuses to boot if the flag is turned on.
 */
export const ESPEAK_FALLBACK_FLAG = "ALLOW_ESPEAK_FALLBACK";

export type VoicePolicyEnv = {
  NODE_ENV?: string;
  VERCEL_ENV?: string;
  FLY_APP_NAME?: string;
  ALLOW_ESPEAK_FALLBACK?: string;
};

export function voicePolicyEnv(source: NodeJS.ProcessEnv = process.env): VoicePolicyEnv {
  return {
    NODE_ENV: source.NODE_ENV,
    VERCEL_ENV: readTrimmed(source.VERCEL_ENV),
    FLY_APP_NAME: readTrimmed(source.FLY_APP_NAME),
    ALLOW_ESPEAK_FALLBACK: readTrimmed(source.ALLOW_ESPEAK_FALLBACK),
  };
}

/** Deployed runtime: production build, Vercel production, or any Fly worker. */
export function isProductionVoiceRuntime(env: VoicePolicyEnv = voicePolicyEnv()) {
  if (env.NODE_ENV === "production") return true;
  if (env.VERCEL_ENV === "production") return true;
  return Boolean(env.FLY_APP_NAME);
}

export function espeakFallbackRequested(env: VoicePolicyEnv = voicePolicyEnv()) {
  return env.ALLOW_ESPEAK_FALLBACK === "1";
}

/** Machine voice is available only when the flag is explicit and this process is not deployed. */
export function espeakFallbackAllowed(env: VoicePolicyEnv = voicePolicyEnv()) {
  return espeakFallbackRequested(env) && !isProductionVoiceRuntime(env);
}

export function assertEspeakFallbackDisabledInProduction(env: VoicePolicyEnv = voicePolicyEnv()) {
  if (espeakFallbackRequested(env) && isProductionVoiceRuntime(env)) {
    throw new Error(
      `${ESPEAK_FALLBACK_FLAG} is set. The machine-voice fallback cannot run in production.`,
    );
  }
}

export function currentVoicePolicyEnv() {
  return voicePolicyEnv({
    NODE_ENV: process.env.NODE_ENV,
    VERCEL_ENV: readEnv("VERCEL_ENV"),
    FLY_APP_NAME: readEnv("FLY_APP_NAME"),
    ALLOW_ESPEAK_FALLBACK: readEnv(ESPEAK_FALLBACK_FLAG),
  });
}

function readTrimmed(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}
