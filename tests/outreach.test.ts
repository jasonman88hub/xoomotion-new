import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { leadsToCsv, parseLeadCsv } from "@/lib/outreach/csv";
import { buildTargets, firecrawlHits, pageSignals, parseSeedUrls } from "@/lib/outreach/discover";
import { extractEmails, isFreeWebmail, keepBusinessEmails } from "@/lib/outreach/emails";
import { ipBlocked } from "@/lib/outreach/http";
import {
  applyDemoUrl,
  campaignMaySend,
  canEmailLead,
  DEFAULT_LOCATION_LINE,
  DEFAULT_SUBJECT,
  defaultOutreachBody,
  hasPersonalization,
  homeDestination,
  listUnsubscribeHeaders,
  outgoingMessage,
  slotsLeft,
  startProblems,
  verifySvixSignature,
  wrapOutreachLinks,
} from "@/lib/outreach/message";
import { robotsAllows, robotsDelayMs } from "@/lib/outreach/robots";
import { suppressionFromResend } from "@/lib/outreach/webhook";

const demo = "https://videos.example/xooer";

test("published emails are extracted, deobfuscated, and free webmail can be dropped", () => {
  const html = `
    <a href="mailto:Hello@Acme.com">mail</a>
    <p>Sales [at] acme.com</p>
    <p>jobs (at) acme (dot) com</p>
    <p>owner [at] gmail [dot] com</p>
    <p>logo@2x.png</p>
    <p>noreply@acme.com</p>
    <script>noise@acme.com</script>
  `;
  const found = extractEmails(html);
  assert.deepEqual(found, ["hello@acme.com", "sales@acme.com", "jobs@acme.com", "owner@gmail.com"]);
  assert.equal(isFreeWebmail("owner@gmail.com"), true);
  assert.equal(isFreeWebmail("hello@acme.com"), false);
  assert.deepEqual(keepBusinessEmails(found, false), ["hello@acme.com", "sales@acme.com", "jobs@acme.com"]);
  assert.equal(keepBusinessEmails(found, true).includes("owner@gmail.com"), true);
});

test("a suppressed address is never sendable", () => {
  assert.equal(canEmailLead({ status: "new", personal: false, mxOk: true, suppressed: true }), false);
  assert.equal(canEmailLead({ status: "new", personal: true, mxOk: true, suppressed: false }), false);
  assert.equal(canEmailLead({ status: "new", personal: false, mxOk: false, suppressed: false }), false);
  assert.equal(canEmailLead({ status: "new", personal: false, mxOk: null, suppressed: false }), false);
  assert.equal(canEmailLead({ status: "sent", personal: false, mxOk: true, suppressed: false }), false);
  assert.equal(canEmailLead({ status: "new", personal: false, mxOk: true, suppressed: false }), true);
  for (const status of ["draft", "paused", "done"]) assert.equal(campaignMaySend(status), false);
  assert.equal(campaignMaySend("sending"), true);
});

test("the default message is fixed text with the company signature and no personalization", () => {
  const body = defaultOutreachBody(demo);
  assert.equal(DEFAULT_SUBJECT, "A quick idea for your homepage");
  assert.equal(hasPersonalization(DEFAULT_SUBJECT), false);
  assert.equal(hasPersonalization(body), false);
  assert.match(body, /Hi there,/);
  assert.match(body, /Watch the XOOER demo -> https:\/\/videos\.example\/xooer/);
  assert.match(body, /Start your own here: https:\/\/xoomotion\.com/);
  assert.match(body, /Cheers,\nThe XOOMOTION Team\nXOOMOTION, a XOOCITY member company\.$/);
  assert.equal(body.includes("{Company}"), false);
  assert.equal(body.includes("{one_line}"), false);
  assert.equal(body.includes("{product}"), false);
  const swapped = applyDemoUrl(body, demo, "https://cdn.example/demo.mp4");
  assert.match(swapped, /https:\/\/cdn\.example\/demo\.mp4/);
  assert.equal(swapped.includes(demo), false);
});

test("only the demo and homepage links are wrapped, and the footer is added underneath", () => {
  const body = defaultOutreachBody(demo);
  const message = outgoingMessage({
    subject: DEFAULT_SUBJECT,
    body,
    demoUrl: demo,
    locationLine: DEFAULT_LOCATION_LINE,
    site: "https://xoomotion.com",
    leadId: "lead_1",
    sendId: "send_1",
    token: "token_1",
  });
  assert.equal(message.subject, DEFAULT_SUBJECT);
  assert.match(message.body, /I came across your website/);
  assert.equal(message.body.includes(demo), false);
  assert.match(message.body, /\/api\/outreach\/c\?lead=lead_1/);
  assert.match(message.body, /kind=demo/);
  assert.match(message.body, /kind=home/);
  assert.match(message.body, /reply "no"/);
  assert.match(
    message.body,
    /XOOMOTION, a XOOCITY member company\.\nHong Kong · Shanghai · New York\n\nUnsubscribe: https:\/\/xoomotion\.com\/api\/outreach\/u\?token=token_1/,
  );
  assert.equal(/\b(Road|Street|Avenue|Suite)\b/.test(message.body), false);
  assert.equal(homeDestination("lead_1"), "https://xoomotion.com/?lead=lead_1");
  const headers = listUnsubscribeHeaders(message.unsubscribeUrl);
  assert.match(headers["List-Unsubscribe"], /^<https:\/\/xoomotion\.com\/api\/outreach\/u/);
  assert.equal(headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  const wrapped = wrapOutreachLinks("Plain sentence. https://xoomotion.com", {
    site: "https://xoomotion.com",
    leadId: "lead_1",
    sendId: "send_1",
    token: "token_1",
    demoUrl: demo,
  });
  assert.match(wrapped, /^Plain sentence\. /);
});

test("robots.txt is respected and crawl-delay is capped", () => {
  const robots = ["User-agent: *", "Disallow: /", "Allow: /contact", "Crawl-delay: 30", "", "User-agent: xoomotionoutreach", "Disallow: /private"].join("\n");
  assert.equal(robotsAllows(robots, "/", "otherbot"), false);
  assert.equal(robotsAllows(robots, "/contact", "otherbot"), true);
  assert.equal(robotsAllows(robots, "/"), true);
  assert.equal(robotsAllows(robots, "/private"), false);
  assert.equal(robotsDelayMs(robots), 15_000);
  assert.equal(robotsAllows("", "/team"), true);
});

test("seed urls, search hits, and lead csv stay deduped", () => {
  assert.deepEqual(parseSeedUrls("acme.com\nhttps://acme.com/about, beta.io"), ["https://acme.com/", "https://acme.com/about", "https://beta.io/"]);
  const targets = buildTargets(["https://acme.com/pricing"], [{ url: "https://www.acme.com", title: "Acme", description: "Tools" }], 10);
  assert.equal(targets.length, 1);
  assert.equal(targets[0]?.title, "Acme");
  assert.equal(targets[0]?.homepage, "https://acme.com/");
  const rows = parseLeadCsv("email,company\nA@Acme.com,Acme\na@acme.com,Again\nowner@gmail.com,\n");
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.email, "a@acme.com");
  assert.equal(rows[1]?.personal, true);
  const csv = leadsToCsv([
    {
      company: "Acme",
      domain: "acme.com",
      email: "a@acme.com",
      sourceUrl: "https://acme.com",
      title: "=cmd",
      snippet: "hello, team",
      status: "new",
      personal: false,
      mxOk: true,
    },
  ]);
  assert.match(csv, /'=cmd/);
  assert.match(csv, /"hello, team"/);
  assert.deepEqual(firecrawlHits({ data: [{ url: "https://beta.io", title: "Beta", description: "Hi" }, { url: "not a url" }] }), [
    { url: "https://beta.io", title: "Beta", description: "Hi" },
  ]);
  const signals = pageSignals('<title>Acme | Home</title><meta name="description" content="We roast coffee.">', "acme.com");
  assert.equal(signals.company, "Acme");
  assert.equal(signals.snippet, "We roast coffee.");
});

test("daily cap slots and start checks block an incomplete campaign", () => {
  assert.equal(slotsLeft({ globalCap: 50, globalUsed: 40, campaignCap: 20, campaignUsed: 20 }), 0);
  assert.equal(slotsLeft({ globalCap: 50, globalUsed: 10, campaignCap: 20, campaignUsed: 4 }), 16);
  const problems = startProblems({
    subject: DEFAULT_SUBJECT,
    body: defaultOutreachBody(""),
    demoVideoUrl: "",
    locationLine: "",
    resendConfigured: false,
  });
  assert.equal(problems.includes("demo"), true);
  assert.equal(problems.includes("location"), true);
  assert.equal(problems.includes("resend"), true);
  assert.deepEqual(
    startProblems({
      subject: "Hi {Company}",
      body: defaultOutreachBody(demo),
      demoVideoUrl: demo,
      locationLine: DEFAULT_LOCATION_LINE,
      resendConfigured: true,
    }),
    ["plain"],
  );
});

test("resend bounce and complaint events become suppression, and the signature is checked", () => {
  assert.deepEqual(
    suppressionFromResend({ type: "email.bounced", data: { email_id: "em_1", to: ["A@Acme.com"] } }),
    { emailId: "em_1", emails: ["A@Acme.com"], reason: "bounced" },
  );
  assert.equal(suppressionFromResend({ type: "email.delivered", data: { email_id: "em_1", to: ["a@acme.com"] } }), null);
  assert.equal(
    suppressionFromResend({ type: "email.complained", data: { email_id: "em_2", to: "a@acme.com" } })?.reason,
    "complained",
  );
  const secret = Buffer.from("test-secret").toString("base64");
  const body = JSON.stringify({ type: "email.bounced" });
  const timestamp = "1700000000";
  const signature = createHmac("sha256", Buffer.from(secret, "base64")).update(`msg_1.${timestamp}.${body}`).digest("base64");
  assert.equal(
    verifySvixSignature({
      secret: `whsec_${secret}`,
      id: "msg_1",
      timestamp,
      body,
      signature: `v1,${signature}`,
      now: 1700000000 * 1000,
    }),
    true,
  );
  assert.equal(
    verifySvixSignature({
      secret: `whsec_${secret}`,
      id: "msg_1",
      timestamp,
      body,
      signature: "v1,bm8=",
      now: 1700000000 * 1000,
    }),
    false,
  );
});

test("private addresses are not crawl targets", () => {
  assert.equal(ipBlocked("127.0.0.1"), true);
  assert.equal(ipBlocked("10.1.1.1"), true);
  assert.equal(ipBlocked("192.168.0.8"), true);
  assert.equal(ipBlocked("169.254.169.254"), true);
  assert.equal(ipBlocked("8.8.8.8"), false);
});
