import type { Page } from "puppeteer-core";
import { rankLogoHints, type LogoHint } from "@/lib/cover";
import { normalizeLogo } from "@/lib/cover-png";

/** Download the best logo already named on this page. The page stays where it is. */
export async function fetchBestLogo(page: Page, hints: LogoHint[]) {
  for (const hint of rankLogoHints(hints).slice(0, 4)) {
    const bytes = await fetchImage(page, hint.href);
    if (!bytes) continue;
    const png = await normalizeLogo(bytes);
    if (png && png.length > 32) return png;
  }
  return null;
}

async function fetchImage(page: Page, url: string) {
  try {
    const encoded = await page.evaluate(async (target) => {
      try {
        const response = await fetch(target, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) return null;
        const type = response.headers.get("content-type") ?? "";
        const path = target.split("?")[0] ?? target;
        const image = type.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg|ico)$/i.test(path);
        if (!image) return null;
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength < 32 || buffer.byteLength > 2_000_000) return null;
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (const byte of bytes) binary += String.fromCharCode(byte);
        return btoa(binary);
      } catch {
        return null;
      }
    }, url);
    return encoded ? Buffer.from(encoded, "base64") : null;
  } catch {
    return null;
  }
}
