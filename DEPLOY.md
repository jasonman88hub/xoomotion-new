# Deploy XOOMOTION

The web app runs on Vercel. The render worker runs on Fly.io (or any host that can run Chromium and ffmpeg). They share one Postgres database and one Cloudflare R2 bucket. Stripe stays in test mode until you deliberately swap in live keys.

Do not put secrets in git. Set them in Vercel and Fly.

## 1. Database

Create a Postgres database (Neon is the intended host). From a machine that can reach it:

```bash
npm run db:push
```

That applies `prisma/schema.prisma`, including account disable, refunds, preview keys, disputes, and outreach.

To apply only the SQL added for launch, in order:

```bash
psql "$DATABASE_URL" -f prisma/migrations/20261125180000_refunds_and_account_disable/migration.sql
psql "$DATABASE_URL" -f prisma/migrations/20261125193000_r2_keys_and_disputes/migration.sql
psql "$DATABASE_URL" -f prisma/migrations/20261125210000_outreach/migration.sql
psql "$DATABASE_URL" -f prisma/migrations/20261125220000_outreach_location_line/migration.sql
```

Both files are safe to re-run.

## 2. Cloudflare R2

Create a bucket and an API token with object read and write.

Set these on **both** Vercel and the worker:

| Variable | Required |
| --- | --- |
| `R2_ACCOUNT_ID` | yes |
| `R2_ACCESS_KEY_ID` | yes |
| `R2_SECRET_ACCESS_KEY` | yes |
| `R2_BUCKET` | yes |
| `R2_PUBLIC_BASE_URL` | no |

`R2_PUBLIC_BASE_URL` is a public origin with no trailing slash. Leave it empty to serve private objects with a one-hour signed URL. Set it only when the bucket allows public reads.

The web app writes style-preview PNGs and uploaded decks to keys such as `jobs/<job id>/preview-professional.png` and stores those keys on the job. The preview route reads the object back. The worker downloads the deck from the same key, renders on its own disk, and uploads the finished MP4s.

Vercel’s filesystem is read-only except `/tmp`. Without R2, previews and decks fall back to `/tmp` and disappear. Production needs R2. Local dev can leave the R2 variables empty and use `STORAGE_DIR` (default `./storage`).

## 3. Vercel

Import the repo. Framework preset Next.js. Build command `npm run build`. Do not run `prisma db push` in the build.

Environment for Production and Preview:

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Same database as the worker. |
| `SITE_URL` | Production origin, no trailing slash. Preferred. |
| `STRIPE_SECRET_KEY` | `sk_test_...` until you go live. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for this endpoint. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Test publishable key. |
| `RESEND_API_KEY` | Optional. Purchase receipt and “video ready” email. Magic links too. Required before an outreach campaign can start. |
| `RESEND_FROM` | Optional verified from-address. |
| `OUTREACH_FROM` | Recommended for cold email, separate from receipts. |
| `RESEND_WEBHOOK_SECRET` | Svix secret for `POST /api/outreach/resend`. |
| `CRON_SECRET` | Bearer token for `/api/cron/outreach`. Vercel Cron sends this as `Authorization: Bearer`. |
| `FIRECRAWL_API_KEY` | Optional. Without it, outreach search is skipped and only pasted URLs are crawled. |
| `OUTREACH_LOCATION` | Cities line under the signature. Default `Hong Kong · Shanghai · New York`. The admin can edit it. Sending is blocked while it is empty. |
| R2 variables | Above. |

If `SITE_URL` is empty, checkout and email links use `https://$VERCEL_PROJECT_PRODUCTION_URL`, then `https://$VERCEL_URL`. They do not use `127.0.0.1`.

`HEYGEN_API_KEY` belongs on the worker. The web app does not render video.

PDF text for an uploaded deck is extracted in the web app with `unpdf` (PDF.js). It does not call `pdftotext`. Page images are still rasterized by `pdftoppm` on the worker.

### Stripe webhook

Endpoint: `https://YOUR_DOMAIN/api/stripe/webhook`

Events:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `checkout.session.expired`
- `charge.refunded`
- `refund.created`
- `charge.dispute.created`

Credits are added only when `payment_status` is `paid`. A full refund or a dispute removes the credits that order added, never below zero. A partial refund removes a proportional share and flags the order. The success page grants only when the signed-in user is the `userId` on the Checkout Session.

Preview deployments with Vercel Deployment Protection reject Stripe unless the endpoint URL includes the automation bypass:

```text
https://YOUR_PREVIEW.vercel.app/api/stripe/webhook?x-vercel-protection-bypass=YOUR_BYPASS_SECRET
```

Create the bypass secret under Deployment Protection → Protection Bypass for Automation. The route still verifies `Stripe-Signature` on the raw body. The query is only how Vercel lets Stripe reach the preview.

This Next.js version rejects `export const runtime` and `export const dynamic` while `cacheComponents` is enabled. Webhook, checkout, and download call `connection()` instead, so they run on the Node.js request path and are not prerendered. App routes are Node.js by default.

Packs are one-time payments. The app does not open the Stripe billing portal.

## 4. Fly.io worker

Build from the repo root:

```bash
fly launch --no-deploy --name xoomotion-worker
fly secrets set \
  DATABASE_URL="..." \
  SITE_URL="https://your.domain" \
  R2_ACCOUNT_ID="..." \
  R2_ACCESS_KEY_ID="..." \
  R2_SECRET_ACCESS_KEY="..." \
  R2_BUCKET="..." \
  RESEND_API_KEY="..." \
  HEYGEN_API_KEY="..."
fly deploy --dockerfile worker/Dockerfile
```

`CHROME_PATH` in the image is `/usr/bin/chromium`. `SITE_URL` is the link in the “video ready” email. With `RESEND_API_KEY` unset, that email is skipped and the render still completes.

The worker does not need a shared disk with Vercel when R2 is set. Intermediate frames stay on the worker and can use the container disk.

Give the worker the same `RESEND_API_KEY` and `OUTREACH_FROM` when it should send outreach. It only sends after an admin presses Start sending, and it stops at the daily cap. `vercel.json` also schedules `/api/cron/outreach` hourly. Set `CRON_SECRET` on Vercel so that request is accepted. Point a Resend webhook at `https://YOUR_DOMAIN/api/outreach/resend` for `email.bounced` and `email.complained`, and set `RESEND_WEBHOOK_SECRET` to the endpoint's signing secret. Preview deployments behind Deployment Protection need the automation bypass query on that URL, the same way the Stripe webhook does. The signature is still checked.

Scale to one machine unless you are comfortable with the row lock. Two workers will not render the same job, but they will both use Chrome memory.

## 5. Go live later

1. Confirm prices in `lib/pricing.ts`.
2. Replace the three Stripe variables with live keys.
3. Run `npm run stripe:setup` so the lookup keys exist in live mode.
4. Point the live webhook at the production URL and set its signing secret.
5. Set `SITE_URL` to the production origin and redeploy the web app and the worker.

Test-mode prices are not visible to live keys.
