import { COMPANY, CONTACT_EMAIL } from "@/lib/site";

/** Public brand art. Mail clients load these from the production site, including preview mail. */
export const EMAIL_LOGO_MARK = "https://xoomotion.com/brand/logo.png";
export const EMAIL_LOGO_LOCKUP = "https://xoomotion.com/brand/lockup-light.png";
export const EMAIL_LOGO_LOCKUP_DARK = "https://xoomotion.com/brand/lockup-dark.png";

export type EmailBlock = {
  heading: string;
  body: string;
  button: string;
  linkLabel: string;
};

export function renderTransactionalEmail(input: {
  preheader: string;
  primary: EmailBlock;
  secondary: EmailBlock;
  secondaryLabel: string;
  href: string;
  why: { en: string; zh: string };
  thumbnailUrl?: string;
  thumbnailAlt?: string;
  downloads?: { href: string; label: string }[];
}) {
  const href = esc(input.href);
  const downloads = input.downloads ?? [];
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(input.primary.heading)}</title>
<style>
  .logo-dark { display: none !important; }
  @media (prefers-color-scheme: dark) {
    .logo-light { display: none !important; }
    .logo-dark { display: block !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#eef2f7;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(input.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef2f7;">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
        <tr>
          <td align="center" bgcolor="#ffffff" style="padding:28px 24px 8px;background:#ffffff;">
            <img src="${EMAIL_LOGO_MARK}" width="96" height="96" alt="XOOMOTION" style="display:block;width:96px;height:96px;border:0;outline:none;text-decoration:none;">
          </td>
        </tr>
        <tr>
          <td align="center" bgcolor="#ffffff" style="padding:8px 24px 20px;background:#ffffff;">
            <img class="logo-light" src="${EMAIL_LOGO_LOCKUP}" width="480" height="88" alt="XOOMOTION" style="display:block;width:480px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;">
            <img class="logo-dark" src="${EMAIL_LOGO_LOCKUP_DARK}" width="480" height="88" alt="XOOMOTION" style="display:none;width:480px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;">
          </td>
        </tr>
        <tr>
          <td style="padding:8px 32px 0;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
            <h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:700;color:#0f172a;">${esc(input.primary.heading)}</h1>
            <p style="margin:12px 0 0;font-size:16px;line-height:1.5;color:#334155;">${esc(input.primary.body)}</p>
          </td>
        </tr>
        ${thumbnailRow(input.thumbnailUrl, input.thumbnailAlt)}
        ${downloadRows(downloads)}
        <tr>
          <td align="center" style="padding:24px 32px 8px;">
            ${button(input.href, input.primary.button)}
          </td>
        </tr>
        <tr>
          <td style="padding:0 32px 8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#64748b;">
            ${esc(input.primary.linkLabel)}<br>
            <a href="${href}" style="color:#2563eb;word-break:break-all;">${href}</a>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 32px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr><td style="border-top:1px solid #e2e8f0;font-size:0;line-height:0;">&nbsp;</td></tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 32px 0;font-family:Arial,Helvetica,sans-serif;">
            <p style="margin:0;font-size:12px;letter-spacing:0.04em;color:#94a3b8;">${esc(input.secondaryLabel)}</p>
            <h2 style="margin:8px 0 0;font-size:20px;line-height:1.3;font-weight:700;color:#0f172a;">${esc(input.secondary.heading)}</h2>
            <p style="margin:12px 0 0;font-size:16px;line-height:1.5;color:#334155;">${esc(input.secondary.body)}</p>
            <p style="margin:12px 0 0;font-size:14px;line-height:1.5;">
              <a href="${href}" style="color:#2563eb;">${esc(input.secondary.button)}</a>
            </p>
          </td>
        </tr>
        <tr>
          <td bgcolor="#f8fafc" style="padding:20px 32px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td valign="middle" style="padding-right:10px;">
                  <img src="${EMAIL_LOGO_MARK}" width="32" height="32" alt="XOOMOTION" style="display:block;width:32px;height:32px;border:0;">
                </td>
                <td valign="middle" style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#475569;">
                  ${esc(COMPANY)}<br>
                  <a href="mailto:${CONTACT_EMAIL}" style="color:#2563eb;">${CONTACT_EMAIL}</a>
                </td>
              </tr>
            </table>
            <p style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#64748b;">${esc(input.why.en)}</p>
            <p style="margin:4px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#64748b;">${esc(input.why.zh)}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
  const downloadText = downloads.map((item) => `${item.label}: ${item.href}`).join("\n");
  const text = [
    "XOOMOTION",
    "",
    input.primary.heading,
    input.primary.body,
    downloadText,
    `${input.primary.button}: ${input.href}`,
    "",
    "——",
    "",
    input.secondary.heading,
    input.secondary.body,
    `${input.secondary.button}: ${input.href}`,
    "",
    COMPANY,
    CONTACT_EMAIL,
    input.why.en,
    input.why.zh,
  ]
    .filter((line) => line !== "")
    .join("\n");
  return { html, text };
}

function thumbnailRow(url: string | undefined, alt: string | undefined) {
  if (!url || (!url.startsWith("https://") && !url.startsWith("cid:"))) return "";
  return `<tr>
    <td style="padding:20px 32px 0;">
      <img src="${esc(url)}" width="536" alt="${esc(alt || "XOOMOTION")}" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:8px;">
    </td>
  </tr>`;
}

function downloadRows(items: { href: string; label: string }[]) {
  if (items.length === 0) return "";
  const cells = items
    .map(
      (item) =>
        `<a href="${esc(item.href)}" style="display:inline-block;margin:0 8px 8px 0;padding:8px 14px;border:1px solid #bfdbfe;border-radius:999px;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1d4ed8;text-decoration:none;">${esc(item.label)}</a>`,
    )
    .join("");
  return `<tr><td style="padding:16px 32px 0;">${cells}</td></tr>`;
}

function button(href: string, label: string) {
  const safeHref = esc(href);
  const safeLabel = esc(label);
  return `<!--[if mso]>
<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:office" href="${safeHref}" style="height:44px;v-text-anchor:middle;width:240px;" arcsize="18%" strokecolor="#2563eb" fillcolor="#2563eb">
<w:anchorlock/>
<center style="color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">${safeLabel}</center>
</v:roundrect>
<![endif]-->
<!--[if !mso]><!-->
<a href="${safeHref}" style="display:inline-block;padding:14px 28px;background:#2563eb;border-radius:8px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1;font-weight:bold;color:#ffffff;text-decoration:none;">${safeLabel}</a>
<!--<![endif]-->`;
}

function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
