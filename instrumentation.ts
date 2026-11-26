import { assertEspeakFallbackDisabledInProduction } from "@/lib/voice-policy";

/** Refuse to boot a deployed server when the local machine-voice flag is on. */
export function register() {
  assertEspeakFallbackDisabledInProduction();
}
