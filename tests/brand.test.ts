import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";
import { brand, LOGO_ALT, ogImage } from "../lib/brand";

const files = [
  "public/brand/xoomotion-logo-horizontal.svg",
  "public/brand/xoomotion-logo-horizontal-dark.svg",
  "public/brand/xoomotion-logo-horizontal.png",
  "public/brand/xoomotion-logo-horizontal-dark.png",
  "public/brand/xoomotion-logo-square.svg",
  "public/brand/xoomotion-logo-square-dark.svg",
  "public/brand/xoomotion-logo-square-512.png",
  "public/brand/xoomotion-logo-square-1024.png",
  "public/brand/xoomotion-logo-square-dark-512.png",
  "public/brand/xoomotion-logo-square-dark-1024.png",
  "public/brand/lockup-light.svg",
  "public/brand/lockup-dark.svg",
  "public/brand/lockup-light.png",
  "public/brand/icon-light-512.png",
  "public/brand/favicon.svg",
  "public/brand/favicon.ico",
  "public/brand/favicon-180.png",
  "public/brand/favicon-512.png",
  "public/brand/og.png",
  "app/favicon.ico",
  "app/icon.svg",
  "app/apple-icon.png",
  "app/opengraph-image.png",
];

test("brand files are in place and the OG image is 1200 by 630", async () => {
  for (const file of files) {
    await access(file);
  }
  assert.equal(brand.lockupLight, "/brand/xoomotion-logo-horizontal.svg");
  assert.equal(brand.lockupDark, "/brand/xoomotion-logo-horizontal-dark.svg");
  assert.equal(brand.appleTouchIcon, "/brand/favicon-180.png");
  assert.equal(brand.manifestIcon, "/brand/favicon-512.png");
  assert.equal(ogImage.alt, LOGO_ALT);
  assert.equal(LOGO_ALT, "XOOMOTION 数字魔动");
  const og = await sharp("public/brand/og.png").metadata();
  assert.equal(og.width, 1200);
  assert.equal(og.height, 630);
  const horizontal = await sharp("public/brand/xoomotion-logo-horizontal.png").metadata();
  assert.equal(horizontal.width, 1600);
  const square = await sharp("public/brand/xoomotion-logo-square-1024.png").metadata();
  assert.equal(square.width, 1024);
  assert.equal(square.height, 1024);
  const apple = await sharp("public/brand/favicon-180.png").metadata();
  assert.equal(apple.width, 180);
  assert.equal(apple.height, 180);
  const icon = await sharp("public/brand/favicon-512.png").metadata();
  assert.equal(icon.width, 512);
  assert.equal(icon.height, 512);
});
