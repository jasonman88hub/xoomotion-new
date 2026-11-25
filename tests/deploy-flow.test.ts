import assert from "node:assert/strict";
import { test } from "node:test";
import { checkoutSessionParams, stripeCheckoutLocale } from "@/lib/checkout";
import { readPdfText } from "@/lib/script/outline";
import { proportionalCredits } from "@/lib/refunds";
import { siteUrlFrom } from "@/lib/site";

test("deployed site URLs never fall back to the local dev host", () => {
  assert.equal(siteUrlFrom({}), "http://127.0.0.1:43123");
  assert.equal(siteUrlFrom({ SITE_URL: "https://xoomotion.com/" }), "https://xoomotion.com");
  assert.equal(
    siteUrlFrom({ VERCEL_PROJECT_PRODUCTION_URL: "xoomotion.com", VERCEL_URL: "preview.vercel.app" }),
    "https://xoomotion.com",
  );
  assert.equal(siteUrlFrom({ VERCEL_URL: "https://preview.vercel.app/" }), "https://preview.vercel.app");
  assert.throws(() => siteUrlFrom({ VERCEL: "1" }), /VERCEL_URL/);
  assert.doesNotMatch(siteUrlFrom({ VERCEL_URL: "xoomotion.vercel.app", VERCEL: "1" }), /127\.0\.0\.1/);
});

test("checkout uses the site locale, a customer, and dynamic payment methods", () => {
  assert.equal(stripeCheckoutLocale("en"), "en");
  assert.equal(stripeCheckoutLocale("zh-CN"), "zh");
  assert.equal(stripeCheckoutLocale("zh-TW"), "zh-TW");
  const params = checkoutSessionParams({
    userId: "user_1",
    email: "a@example.com",
    planId: "pack3",
    locale: "zh-CN",
    priceId: "price_1",
    origin: "https://xoomotion.com",
  });
  assert.equal(params.locale, "zh");
  assert.equal(params.customer_creation, "always");
  assert.equal(params.invoice_creation?.enabled, true);
  assert.deepEqual(params.payment_intent_data?.metadata, { userId: "user_1", planId: "pack3" });
  assert.equal("payment_method_types" in params, false);
  const saved = checkoutSessionParams({
    userId: "user_1",
    email: "a@example.com",
    planId: "pack1",
    locale: "en",
    priceId: "price_1",
    customerId: "cus_1",
    origin: "https://xoomotion.com",
  });
  assert.equal(saved.customer, "cus_1");
  assert.equal(saved.customer_email, undefined);
});

test("partial refunds claw a proportional number of credits", () => {
  assert.equal(proportionalCredits(3, 830, 2490), 1);
  assert.equal(proportionalCredits(6, 3990, 3990), 6);
  assert.equal(proportionalCredits(3, 0, 2490), 0);
  assert.equal(proportionalCredits(1, 495, 990), 0);
});

test("pdf outline text does not need pdftotext", async () => {
  const text = await readPdfText(minimalPdf("Hello XOOMOTION"));
  assert.match(text, /Hello XOOMOTION/);
});

function minimalPdf(message: string) {
  const stream = `BT /F1 24 Tf 72 120 Td (${message}) Tj ET`;
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(body));
    body += object;
  }
  const xref = Buffer.byteLength(body);
  body += `xref\n0 ${objects.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let index = 1; index < offsets.length; index += 1) {
    body += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body);
}
