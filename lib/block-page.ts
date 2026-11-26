/** A hard Cloudflare (or similar) block. A challenge interstitial is handled separately. */
export function isBlockPage(text: string) {
  return /sorry,\s*you have been blocked|you are unable to access|cloudflare ray id|attention required|error 1020|access denied/i.test(
    text,
  );
}

/** A captcha or "are you human" wall. This text must not become a video frame. */
export function isCaptchaPage(text: string) {
  return /recaptcha|hcaptcha|cf-turnstile|verify you are human|are you a robot|\bcaptcha\b/i.test(text);
}

/** Challenge interstitial text, including the phrases Chromium sees after the HTML is gone. */
export function isBrowserChallengeText(text: string) {
  return /cf-browser-verification|challenge-platform|cf-mitigated|cdn-cgi\/challenge|Just a moment|Checking your browser|Enable JavaScript and cookies|Attention Required/i.test(
    text,
  );
}

/** True when a captured page is a block, a challenge, or a captcha. */
export function isBlockedCapture(text: string) {
  return isBlockPage(text) || isCaptchaPage(text) || isBrowserChallengeText(text);
}
