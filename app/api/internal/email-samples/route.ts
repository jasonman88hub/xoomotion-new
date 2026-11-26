import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import {
  renderMagicEmail,
  renderPurchaseEmail,
  renderResetEmail,
  renderVerifyEmail,
  renderVideoFailedEmail,
  renderVideoReadyEmail,
} from "@/lib/email-links";
import { readEnv } from "@/lib/env";

const SAMPLE_TO = "xoonation-jason@mail.grokbot.com";

/** Preview-only sender for the bilingual templates. Production returns 404. */
export async function POST(request: Request) {
  if (readEnv("VERCEL_ENV") !== "preview") return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (request.headers.get("x-email-sample") !== "preview") return NextResponse.json({ error: "not_found" }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { locales?: string[]; kinds?: string[] };
  const origin = `https://${readEnv("VERCEL_URL")}`;
  const files = [
    { name: "landscape-en.mp4", format: "16:9" },
    { name: "portrait-en.mp4", format: "9:16" },
    { name: "captions-en.srt", format: "srt" },
  ];
  const poster = "https://xoomotion.com/videos/xooer-demo-en-16x9-poster.jpg";
  const sent: { kind: string; locale: string; ok: boolean }[] = [];
  for (const locale of ["en", "zh-CN"] as const) {
    const messages = [
      renderVerifyEmail(locale, "sample-token", origin),
      renderResetEmail(locale, "sample-token", origin),
      renderMagicEmail(locale, "sample-token", `/${locale}/dashboard`, origin),
      renderPurchaseEmail(locale, 3, origin),
      renderVideoReadyEmail(locale, "Northline", "sample-job", origin, { files, thumbnailUrl: poster }),
      renderVideoFailedEmail(locale, "Northline", "sample-job", true, origin),
    ];
    for (const message of messages) {
      if (body.locales && !body.locales.includes(locale)) continue;
      if (body.kinds && !body.kinds.includes(message.kind)) continue;
      const result = await sendEmail({ to: SAMPLE_TO, subject: message.subject, text: message.text, html: message.html });
      sent.push({ kind: message.kind, locale, ok: result.sent });
    }
  }
  return NextResponse.json({ to: SAMPLE_TO, sent });
}
