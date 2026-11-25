import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";
import { brand } from "../lib/brand";

const files = [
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
  assert.equal(brand.appleTouchIcon, "/brand/favicon-180.png");
  assert.equal(brand.manifestIcon, "/brand/favicon-512.png");
  const og = await sharp("public/brand/og.png").metadata();
  assert.equal(og.width, 1200);
  assert.equal(og.height, 630);
  const apple = await sharp("public/brand/favicon-180.png").metadata();
  assert.equal(apple.width, 180);
  assert.equal(apple.height, 180);
  const icon = await sharp("public/brand/favicon-512.png").metadata();
  assert.equal(icon.width, 512);
  assert.equal(icon.height, 512);
});
