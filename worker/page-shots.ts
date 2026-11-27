import type { Browser } from "puppeteer-core";
import { assignSectionCrops, regionKind, type PageRegion, type ShotPlan } from "@/lib/script/section-shots";
import { assertPublicHttpUrl } from "@/lib/url-guard";
import { openWorkerPage } from "@/worker/browse-page";

export type SectionShot = {
  png: Buffer;
  zoom: boolean;
};

/**
 * One page load. Each narration line is scrolled to the section it matches,
 * not to a stored frame that happens to be the footer.
 */
export async function captureSectionShots(
  browser: Browser,
  url: string,
  lines: string[],
  size: { width: number; height: number },
): Promise<SectionShot[]> {
  await assertPublicHttpUrl(url);
  const page = await openWorkerPage(browser);
  try {
    await page.setViewport({ width: size.width, height: size.height, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 35_000 });
    await page.waitForNetworkIdle({ idleTime: 400, timeout: 8_000 }).catch(() => undefined);
    const raw = await page.evaluate(collectRegions);
    const regions = raw.map((region, index) => ({
      ...region,
      id: index,
      kind: regionKind(region),
    }));
    const plans = plansFor(lines, regions);
    const shots: SectionShot[] = [];
    for (const plan of plans) {
      const region = regions.find((item) => item.id === plan.regionId) ?? regions[0];
      if (region) {
        await page.evaluate(scrollToRegion, region.top, region.height, plan.scroll);
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
      shots.push({ png: Buffer.from(await page.screenshot({ type: "png" })), zoom: plan.zoom });
    }
    return shots;
  } finally {
    await page.close();
  }
}

function plansFor(lines: string[], regions: PageRegion[]): ShotPlan[] {
  const assigned = assignSectionCrops(lines, regions);
  if (assigned.length === lines.length && assigned.length > 0) return assigned;
  return lines.map((_, index) => ({
    regionId: -1,
    scroll: lines.length <= 1 ? 0 : (index / (lines.length - 1)) * 0.72,
    zoom: index % 2 === 1,
  }));
}

function scrollToRegion(top: number, height: number, scroll: number) {
  const viewport = window.innerHeight;
  const span = Math.max(0, height - viewport * 0.45);
  const y = top + span * scroll - viewport * 0.08;
  const limit = Math.max(0, document.documentElement.scrollHeight - viewport);
  window.scrollTo(0, Math.max(0, Math.min(limit, y)));
}

function collectRegions(): Array<Omit<PageRegion, "id" | "kind"> & { label: string; anchors: number; visual: "hero" | "card" | "section" }> {
  const clean = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
  const chrome = (element: Element) => Boolean(element.closest("footer, nav, [role='contentinfo'], [role='navigation']"));
  const headings = Array.from(document.querySelectorAll("h1, h2, h3")).filter((node) => !chrome(node));
  const regions: Array<{ text: string; top: number; height: number; label: string; anchors: number; visual: "hero" | "card" | "section" }> = [];
  headings.forEach((heading, index) => {
    const label = clean(heading.textContent);
    if (label.length < 2) return;
    const block = heading.parentElement ?? heading;
    const next = headings[index + 1];
    const top = heading.getBoundingClientRect().top + window.scrollY;
    const nextTop = next ? next.getBoundingClientRect().top + window.scrollY : top + window.innerHeight;
    const height = Math.max(360, Math.min(1600, nextTop - top));
    let body = "";
    let sibling = heading.nextElementSibling;
    while (sibling && !/^H[1-3]$/.test(sibling.tagName) && body.length < 500) {
      body += ` ${clean(sibling.textContent)}`;
      sibling = sibling.nextElementSibling;
    }
    const previous = regions[regions.length - 1];
    if (previous && Math.abs(previous.top - top) < 48) {
      previous.text = `${previous.text} ${label}`.slice(0, 700);
      return;
    }
    const text = `${label}. ${body}`.slice(0, 280);
    const placedTop = Math.max(0, top);
    regions.push({
      text,
      top: placedTop,
      height,
      label,
      anchors: block.querySelectorAll("a").length,
      visual: placedTop < 240 ? "hero" : "section",
    });
  });
  for (const image of Array.from(document.querySelectorAll("img"))) {
    if (chrome(image) || image.getBoundingClientRect().width < 96) continue;
    const card = image.closest("figure, li, article, section, div");
    if (!card || chrome(card)) continue;
    const text = clean(card.textContent).slice(0, 280);
    if (text.length < 24) continue;
    const top = Math.max(0, card.getBoundingClientRect().top + window.scrollY);
    if (regions.some((region) => Math.abs(region.top - top) < 80)) continue;
    regions.push({
      text,
      top,
      height: Math.max(420, card.getBoundingClientRect().height),
      label: text.slice(0, 80),
      anchors: card.querySelectorAll("a").length,
      visual: "card",
    });
  }
  const footer = document.querySelector("footer");
  if (footer) {
    const rect = footer.getBoundingClientRect();
    regions.push({
      text: clean(footer.textContent).slice(0, 400),
      top: Math.max(0, rect.top + window.scrollY),
      height: Math.max(240, rect.height),
      label: "footer",
      anchors: Math.max(6, footer.querySelectorAll("a").length),
      visual: "section",
    });
  }
  if (regions.length === 0) {
    regions.push({
      text: clean(document.body?.innerText).slice(0, 700),
      top: 0,
      height: Math.max(window.innerHeight, document.documentElement.scrollHeight),
      label: "page",
      anchors: 0,
      visual: "hero",
    });
  }
  return regions;
}
