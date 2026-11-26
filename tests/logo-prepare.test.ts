import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { prepareLogo } from "@/worker/logo";

async function padded(kind: "white" | "clear", markWidth: number, markHeight: number) {
  const mark = await sharp({
    create: { width: markWidth, height: markHeight, channels: 4, background: { r: 15, g: 23, b: 42, alpha: 1 } },
  })
    .png()
    .toBuffer();
  const background = kind === "white" ? { r: 255, g: 255, b: 255, alpha: 1 } : { r: 0, g: 0, b: 0, alpha: 0 };
  return sharp({ create: { width: markWidth + 80, height: markHeight + 80, channels: 4, background } })
    .composite([{ input: mark, left: 40, top: 40 }])
    .png()
    .toBuffer();
}

test("prepareLogo trims white and transparent margins and keeps the mark's shape", async () => {
  for (const kind of ["white", "clear"] as const) {
    const wide = await prepareLogo(await padded(kind, 420, 70));
    const tall = await prepareLogo(await padded(kind, 70, 420));
    const wideMeta = await sharp(wide).metadata();
    const tallMeta = await sharp(tall).metadata();
    assert.ok((wideMeta.width ?? 0) > (wideMeta.height ?? 0) * 3);
    assert.ok((tallMeta.height ?? 0) > (tallMeta.width ?? 0) * 3);
    assert.ok((wideMeta.width ?? 0) < 420);
    assert.ok((tallMeta.height ?? 0) < 420);
  }
});
