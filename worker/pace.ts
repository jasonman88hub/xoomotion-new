/** One worker process runs one render or one browse, then this gap, before it claims another. */
export const HEAVY_JOB_COOLDOWN_MS = 15_000;

export function isNavigationTimeout(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /timeout/i.test(message);
}

/** Wait after a failed heavy job so the next Chromium launch is not competing with a reclaim. */
export function heavyJobCooldownMs(message: string) {
  if (/out of memory|exited null|timeout/i.test(message)) return HEAVY_JOB_COOLDOWN_MS;
  if (message.trim()) return 2_000;
  return 0;
}
