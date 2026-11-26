import type { Dictionary } from "@/lib/i18n/types";

export function signupError(code: string | undefined, auth: Dictionary["auth"]) {
  if (!code) return null;
  switch (code) {
    case "exists":
      return auth.errorExists;
    case "config":
      return auth.errorConfig;
    case "terms":
      return auth.errorTerms;
    case "mismatch":
      return auth.errorMismatch;
    case "rate":
      return auth.errorRate;
    case "invalid":
      return auth.errorInvalid;
    default:
      return auth.errorInvalid;
  }
}

export function draftError(code: string | undefined, start: Dictionary["start"], studio?: Dictionary["studio"]) {
  if (!code) return null;
  switch (code) {
    case "url":
      return start.errorUrl;
    case "file":
      return start.errorFile;
    case "size":
      return start.errorSize;
    case "type":
      return start.errorType;
    case "slides":
      return studio?.errorSlides ?? start.errorGeneric;
    case "pages":
      return studio?.errorPages ?? start.errorGeneric;
    case "rate":
      return studio?.errorRate ?? start.errorGeneric;
    case "quota":
      return studio?.errorQuota ?? start.errorGeneric;
    case "music":
      return studio?.errorMusic ?? start.errorGeneric;
    case "empty":
      return studio?.errorEmpty ?? start.errorGeneric;
    default:
      return start.errorGeneric;
  }
}
