import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { en } from "@/lib/i18n/en";
import { zhCN } from "@/lib/i18n/zh-CN";
import { zhTW } from "@/lib/i18n/zh-TW";
import { formatJobLanguages } from "@/lib/office";
import { pricing } from "@/lib/pricing";
import { scriptSystemPrompt } from "@/lib/script/openai";
import { draftWithTemplate } from "@/lib/script/template";
import { narrationStyles, videoLanguages, type VideoLanguage } from "@/lib/script/types";
import {
  captionFontFamily,
  espeakVoice,
  heygenLanguage,
  heygenVoiceEnvName,
  pickHeygenVoice,
  textDirection,
  voiceFromEnv,
} from "@/lib/video-language";
import { resolveHeygenVoiceId } from "@/worker/tts";
import { wrapCaption } from "@/worker/line-break";

const outline = {
  url: "https://example.com",
  title: "Lumen",
  description: "A kettle that holds heat.",
  headings: ["Lumen", "Hold the heat", "Order the kettle"],
};

test("video languages are the xooer.com set plus Thai and Vietnamese", () => {
  assert.deepEqual([...videoLanguages], [
    "en",
    "zh-CN",
    "zh-TW",
    "ja",
    "ko",
    "th",
    "vi",
    "es",
    "pt",
    "ar",
    "ru",
    "sv",
  ]);
});

test("pricing is unchanged and still one language per video", () => {
  assert.deepEqual(
    pricing.plans.map((plan) => [plan.id, plan.unitAmount, plan.languages]),
    [
      ["pack1", 990, 1],
      ["pack3", 2490, 1],
      ["pack6", 3990, 1],
    ],
  );
});

test("template fallback is written in each video language", () => {
  const headlines = new Set<string>();
  for (const language of videoLanguages) {
    const script = draftWithTemplate({ sourceType: "url", language, outline, style: "professional" });
    const friendly = draftWithTemplate({ sourceType: "url", language, outline, style: "friendly" });
    assert.equal(script.language, language);
    assert.equal(script.endCard.headline.length > 0, true);
    assert.notEqual(script.scenes[0]?.narration, friendly.scenes[0]?.narration);
    headlines.add(script.endCard.headline);
    assert.match(script.scenes[0]?.narration ?? "", /Lumen/);
    if (language !== "en") {
      assert.equal((script.scenes[0]?.narration ?? "").includes("Here is the brief"), false);
      assert.notEqual(script.endCard.headline, "See it for yourself");
    }
  }
  assert.equal(headlines.size, videoLanguages.length);
  const thai = draftWithTemplate({ sourceType: "url", language: "th", outline });
  assert.match(thai.scenes[0]?.narration ?? "", /[\u0e01-\u0e7f]/);
  const vietnamese = draftWithTemplate({ sourceType: "url", language: "vi", outline });
  assert.match(vietnamese.scenes[0]?.narration ?? "", /Đây/);
  const arabic = draftWithTemplate({ sourceType: "url", language: "ar", outline });
  assert.match(arabic.scenes[0]?.narration ?? "", /\u0627/);
  const japanese = draftWithTemplate({ sourceType: "url", language: "ja", outline });
  assert.match(japanese.scenes[0]?.narration ?? "", /短い/);
  assert.equal(narrationStyles.length, 3);
});

test("OpenAI prompt asks for native writing in the target language", () => {
  const prompt = scriptSystemPrompt({
    sourceType: "url",
    language: "th",
    outline,
    style: "storytelling",
  });
  assert.match(prompt, /Thai \(th\)/);
  assert.match(prompt, /natively/);
  assert.match(prompt, /Do not translate an English script word by word/);
  assert.match(prompt, /focusText must be copied/);
});

test("HeyGen voice env names and espeak codes cover every language", () => {
  const expectedEspeak: Record<VideoLanguage, string> = {
    en: "en-us",
    "zh-CN": "cmn",
    "zh-TW": "cmn",
    ja: "ja",
    ko: "ko",
    th: "th",
    vi: "vi",
    es: "es",
    pt: "pt",
    ar: "ar",
    ru: "ru",
    sv: "sv",
  };
  for (const language of videoLanguages) {
    assert.equal(espeakVoice(language), expectedEspeak[language]);
    assert.equal(heygenVoiceEnvName(language), `HEYGEN_VOICE_${language.replace(/-/g, "_").toUpperCase()}`);
  }
  assert.equal(heygenLanguage("zh-CN"), "zh");
  assert.equal(heygenLanguage("zh-TW"), "zh");
  assert.equal(heygenLanguage("vi"), "vi");
  assert.equal(textDirection("ar"), "rtl");
  assert.equal(textDirection("th"), "ltr");
  assert.equal(
    voiceFromEnv("zh-TW", (name) => (name === "HEYGEN_VOICE_ZH" ? "shared-zh" : undefined)),
    "shared-zh",
  );
  assert.equal(
    voiceFromEnv("zh-CN", (name) => (name === "HEYGEN_VOICE_ZH_CN" ? "specific" : "shared")),
    "specific",
  );
  assert.equal(
    voiceFromEnv("ja", () => undefined),
    undefined,
  );
  assert.equal(
    pickHeygenVoice(
      [
        { voice_id: "es-mx", locale: "es-MX", status: "ACTIVE" },
        { voice_id: "es-es", locale: "es-ES", status: "ACTIVE" },
      ],
      "es",
    ),
    "es-es",
  );
  assert.equal(pickHeygenVoice([{ voice_id: "pending", status: "PENDING" }], "ko"), null);
});

test("missing HeyGen voice falls through to the caller", async () => {
  const key = "HEYGEN_VOICE_KO";
  const previous = process.env[key];
  delete process.env[key];
  try {
    const voiceId = await resolveHeygenVoiceId("ko", async () => []);
    assert.equal(voiceId, null);
  } finally {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  }
});

test("Thai and CJK captions break without spaces, Vietnamese keeps diacritics", () => {
  const thai = "สวัสดีครับนี่คือวิดีโออธิบายสินค้าของเราอย่างสั้น";
  const thaiLines = wrapCaption(thai, 10, "th");
  assert.ok(thaiLines.length > 1);
  assert.equal(thaiLines.join(""), thai);
  assert.ok(thaiLines.every((line) => [...line].length <= 10));

  const chinese = "这是一段没有空格的中文说明用来测试换行";
  const chineseLines = wrapCaption(chinese, 8, "zh-CN");
  assert.ok(chineseLines.length > 1);
  assert.equal(chineseLines.join(""), chinese);
  assert.ok(chineseLines.every((line) => [...line].length <= 8));

  const japanese = "これは短い説明動画です";
  assert.equal(wrapCaption(japanese, 4, "ja").join(""), japanese);

  const vietnamese = "Đây là phiên bản ngắn";
  const vietnameseLines = wrapCaption(vietnamese, 10, "vi");
  assert.equal(vietnameseLines.join(" "), vietnamese);
  assert.match(vietnameseLines.join(" "), /Đây/);
  assert.match(vietnameseLines.join(" "), /ngắn/);
});

test("caption fonts include Thai, CJK, Arabic, and Noto Sans", () => {
  assert.match(captionFontFamily, /Noto Sans Thai/);
  assert.match(captionFontFamily, /Noto Sans CJK SC/);
  assert.match(captionFontFamily, /Noto Sans Arabic/);
  assert.match(captionFontFamily, /Noto Naskh Arabic/);
  assert.match(captionFontFamily, /Noto Sans,/);
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const docker = readFileSync(join(root, "worker/Dockerfile"), "utf8");
  assert.match(docker, /fonts-noto-core/);
  assert.match(docker, /fonts-noto-cjk/);
  assert.match(docker, /espeak-ng/);
});

test("site locales translate every video-language label", () => {
  for (const language of videoLanguages) {
    assert.equal(en.start.videoLanguageNames[language].length > 0, true);
    assert.equal(zhCN.start.videoLanguageNames[language].length > 0, true);
    assert.equal(zhTW.start.videoLanguageNames[language].length > 0, true);
  }
  assert.equal(en.start.videoLanguageNames.ja, "Japanese");
  assert.equal(zhCN.start.videoLanguageNames.ja, "日语");
  assert.equal(zhTW.start.videoLanguageNames.ja, "日語");
  assert.notEqual(en.start.videoLanguageNames.th, zhCN.start.videoLanguageNames.th);
  assert.equal(formatJobLanguages(JSON.stringify(["vi", "ar"]), en.start.videoLanguageNames), "Vietnamese, Arabic");
});

test("job form lists every video language and offers a male or female voice", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const source = readFileSync(join(root, "app/[locale]/dashboard/new/page.tsx"), "utf8");
  assert.match(source, /videoLanguages\.map/);
  assert.match(source, /name="languages"/);
  assert.match(source, /name="voice"/);
  assert.match(source, /pack1Language/);
});
