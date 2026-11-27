import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createCopy } from "@/lib/create-notes";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { LOCALES } from "@/lib/locales";
import { mobileCopy } from "@/lib/mobile-copy";
import { durationBand } from "@/lib/duration";
import { redirectOrigin } from "@/lib/redirects";

test("preview login stays on the host the phone opened", () => {
  const previous = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = "preview";
  const origin = redirectOrigin(
    new Request("https://alias.vercel.app/api/auth/login", {
      headers: { host: "alias.vercel.app", "x-forwarded-proto": "https" },
    }),
  );
  process.env.VERCEL_ENV = previous;
  assert.equal(origin, "https://alias.vercel.app");
  const localeRoute = readFileSync(new URL("../app/api/locale/route.ts", import.meta.url), "utf8");
  assert.match(localeRoute, /absolute\(destination, request\)/);
});

test("duration bands stay 60-70 and 90-120", () => {
  assert.deepEqual(durationBand(60), { tierSeconds: 60, targetMin: 60, targetMax: 70, allowedMax: 70 });
  assert.deepEqual(durationBand(90), { tierSeconds: 90, targetMin: 90, targetMax: 120, allowedMax: 120 });
});

test("mobile copy exists in every locale and Traditional Chinese is not English", () => {
  const english = mobileCopy("en");
  for (const locale of LOCALES) {
    const copy = mobileCopy(locale);
    for (const value of Object.values(copy)) assert.equal(value.trim().length > 0, true, locale);
    if (locale !== "en") assert.notEqual(copy.home, english.home, locale);
  }
  assert.match(mobileCopy("zh-CN").style, /风格/);
  assert.match(mobileCopy("zh-TW").home, /首頁/);
  assert.match(mobileCopy("zh-CN").lengthBand, /60/);
  assert.match(mobileCopy("zh-CN").lengthBand, /70/);
  assert.match(mobileCopy("en").lengthBandLong, /90/);
  assert.match(mobileCopy("en").lengthBandLong, /120/);
});

test("Chinese style names are 专业 / 亲和 / 讲故事 on desktop copy too", () => {
  const cn = getDictionary("zh-CN").office;
  const tw = getDictionary("zh-TW").office;
  assert.equal(cn.styleProfessional, "专业");
  assert.equal(cn.styleFriendly, "亲和");
  assert.equal(cn.styleStorytelling, "讲故事");
  assert.equal(tw.styleProfessional, "專業");
  assert.equal(tw.styleFriendly, "親和");
  assert.equal(tw.styleStorytelling, "講故事");
  const simplified = createCopy("zh-CN", "pack3");
  const traditional = createCopy("zh-TW", "pack3");
  const english = createCopy("en", "pack3");
  assert.deepEqual(simplified.notes.style, ["专业", "亲和", "讲故事"]);
  assert.deepEqual(traditional.notes.style, ["專業", "親和", "講故事"]);
  assert.notDeepEqual(traditional.notes.source, english.notes.source);
  assert.match(traditional.notes.source.join(" "), /60–70/);
  assert.match(createCopy("zh-TW", "pack6").notes.source.join(" "), /90–120/);
  assert.match(english.notes.source.join(" "), /60–70/);
});

test("the phone wizard reuses the thin-source prompt and sends PDF to the PowerPoint card", () => {
  const wizard = readFileSync(new URL("../components/studio/mobile-wizard.tsx", import.meta.url), "utf8");
  assert.match(wizard, /item === "ppt"[\s\S]{0,220}\.pdf/);
  const wordAccept = wizard.slice(wizard.indexOf(".docx"), wizard.indexOf(".docx") + 90);
  assert.match(wordAccept, /wordprocessingml/);
  assert.doesNotMatch(wordAccept, /pdf/);
  const page = readFileSync(new URL("../app/[locale]/dashboard/new/page.tsx", import.meta.url), "utf8");
  assert.match(page, /ThinSourcePrompt/);
  assert.match(page, /MobileWizard/);
  const route = readFileSync(new URL("../app/api/jobs/route.ts", import.meta.url), "utf8");
  assert.match(route, /sourceSufficiency/);
  assert.match(route, /thinBack/);
  assert.match(route, /return back\("draft"\)/);
  assert.doesNotMatch(route, /encodeURIComponent\(message/);
  const shell = readFileSync(new URL("../components/app/shell.tsx", import.meta.url), "utf8");
  assert.match(shell, /BottomTabs/);
  assert.match(shell, /md:hidden/);
});
