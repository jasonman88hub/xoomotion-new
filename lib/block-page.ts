/** A hard Cloudflare (or similar) block. A challenge interstitial is handled separately. */
export function isBlockPage(text: string) {
  return /sorry,\s*you have been blocked|you are unable to access|cloudflare ray id|attention required|error 1020|access denied/i.test(
    text,
  );
}
