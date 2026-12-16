# XOOMOTION

XOOMOTION turns a public website URL, or a PPT/PDF deck, into a narrated explainer. Each paid video includes landscape 16:9 and vertical 9:16. The video language is chosen per job and does not follow the site language. One video uses one language.

It is a product of XOOCITY Meta Technology Ltd., Hong Kong. Jason Wan is the owner.

The site UI is available in 12 languages: English, Simplified Chinese, Traditional Chinese, Japanese, Korean, Thai, Vietnamese, Spanish, Portuguese, Arabic, Russian, and Swedish (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `th`, `vi`, `es`, `pt`, `ar`, `ru`, `sv`).

The app is Next.js (App Router, TypeScript) and is meant to deploy on Vercel. Postgres (Neon is the intended host) stores users, orders, and render jobs through Prisma. Stripe Checkout sells one-time credit packs. A separate Node worker, not a Vercel function, runs Chromium and ffmpeg.

## Run it locally

```bash
npm install
cp .env.example .env.local
# set DATABASE_URL at minimum
npm run db:push
npm run db:seed
npm run dev
```

The dev server listens on [http://127.0.0.1:43123](http://127.0.0.1:43123).

`npm run db:push` applies `schema.prisma`, including account disable, refunds, and outreach. The same SQL is in `prisma/migrations/` if you apply it with `psql` instead.

`npm run db:seed` resets the fixture accounts `demo@xoomotion.test` / `Xoomotion-demo-1` (5 credits, plus a style-picker draft) and `admin@xoomotion.test` / `Xoomotion-admin-1`. Those addresses are fixtures, not customers. `paused@xoomotion.test` is a disabled account with the same password.

`npm test` checks pricing, the dictionaries, locale detection, and the template script.

`npm run build` must succeed with `DATABASE_URL` and the API keys unset. Prisma generate is given a placeholder connection string only inside its own process, and the build does not push or seed. Pages that need the database render a not-configured state instead of throwing.

## Environment

| Variable | Required for | Notes |
| --- | --- | --- |
| `DATABASE_URL` | accounts, checkout, jobs, worker | Neon pooled URL is fine. Absent: build still passes. |
| `SITE_URL` | canonical, sitemap, Stripe return URLs | No trailing slash. On Vercel, if this is unset, canonical URLs use `https://$VERCEL_PROJECT_PRODUCTION_URL`, then `https://$VERCEL_URL`. Email links use `emailOrigin()` in `lib/email-links.ts`: a preview deployment uses that deployment's host; production and the Fly worker use `https://xoomotion.com` when `SITE_URL` is missing or is not a public https origin. |
| `STRIPE_SECRET_KEY` | Checkout and webhooks | `sk_test_...` until you go live. |
| `STRIPE_WEBHOOK_SECRET` | `POST /api/stripe/webhook` | From the Stripe CLI or the Dashboard endpoint. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Checkout client | Stored for the live switch. The server creates the Checkout Session. |
| `HEYGEN_API_KEY` | spoken voice | Required for a video that can be delivered. Absent: the render fails, the credit is returned, and the customer is emailed. |
| `HEYGEN_TTS_MODEL` | voice model | Default `heygen-voice-1-turbo-free`. |
| `HEYGEN_VOICE_EN` | English voice id | Unset: first public HeyGen voice for `en` / `en-US`. |
| `HEYGEN_VOICE_ZH` | Chinese voice id | Fallback for both `zh-CN` and `zh-TW` when the locale-specific variable is unset. |
| `HEYGEN_VOICE_ZH_CN` | Simplified Chinese voice id | Unset: public list filtered by `zh` and `zh-CN`. |
| `HEYGEN_VOICE_ZH_TW` | Traditional Chinese voice id | Unset: `HEYGEN_VOICE_ZH`, then the public Mandarin list. |
| `HEYGEN_VOICE_JA` | Japanese voice id | Unset: public list filtered by `ja` / `ja-JP`. |
| `HEYGEN_VOICE_KO` | Korean voice id | Unset: public list filtered by `ko`. An empty list fails the render. |
| `HEYGEN_VOICE_TH` | Thai voice id | Unset: public list filtered by `th` / `th-TH`. |
| `HEYGEN_VOICE_VI` | Vietnamese voice id | Unset: public list filtered by `vi`. An empty list fails the render. |
| `HEYGEN_VOICE_ES` | Spanish voice id | Unset: public list filtered by `es` / `es-ES`. |
| `HEYGEN_VOICE_PT` | Portuguese voice id | Unset: public list filtered by `pt`. |
| `HEYGEN_VOICE_AR` | Arabic voice id | Unset: public list filtered by `ar` / `ar-001`. |
| `HEYGEN_VOICE_RU` | Russian voice id | Unset: public list filtered by `ru` / `ru-RU`. |
| `HEYGEN_VOICE_SV` | Swedish voice id | Unset: public list filtered by `sv`. An empty list fails the render. |
| `LLM_PROVIDER` | script drafts | `openai` or `template`. Unset uses OpenAI when `OPENAI_API_KEY` is present, otherwise the template. |
| `OPENAI_API_KEY` | OpenAI drafts | Optional. |
| `OPENAI_MODEL` | OpenAI drafts | Default `gpt-4o-mini`. |
| `RESEND_API_KEY` | email | Confirm-email, sign-in, password reset, credit receipt, video-ready, video-failed, admin render alerts, and outreach mail. Absent: magic-link sign-in fails closed. The link is shown on screen only when `MAGIC_LINK_ON_SCREEN=1` and the process is not production and not running on Vercel. Other product mail is skipped, and a campaign cannot be started. |
| `ADMIN_ALERT_EMAIL` | render failures | Optional comma-separated addresses. Admin and superadmin accounts are emailed as well. |
| `RESEND_FROM` | email from address | Optional. Default `XOOMOTION <hello@xoomotion.com>`. |
| `OUTREACH_FROM` | outreach from address | Optional. Recommended so cold email is not the same address as receipts. Falls back to `RESEND_FROM`. |
| `RESEND_WEBHOOK_SECRET` | outreach bounces | Svix signing secret for `POST /api/outreach/resend`. Required before bounce and complaint events can suppress an address. |
| `CRON_SECRET` | outreach cron | Bearer token for `GET` or `POST /api/cron/outreach`. |
| `FIRECRAWL_API_KEY` | lead search | Optional. When set, a crawl can add websites from a search query. When unset, only pasted URLs are crawled. |
| `OUTREACH_DAILY_CAP` | outreach | Default 50. The admin setting overrides this after it is saved. Hard maximum 2000. |
| `OUTREACH_MAX_PAGES` | crawler | Pages per domain, including the homepage. Default 6. |
| `OUTREACH_FETCH_TIMEOUT_MS` | crawler | Default 8000. |
| `OUTREACH_CRAWL_DELAY_MS` | crawler | Pause between pages. Default 1000. `Crawl-delay` in robots.txt can raise it, up to 15 seconds. |
| `OUTREACH_MAX_DOMAINS` | crawler | Domains per crawl job. Default 30. |
| `OUTREACH_SEARCH_LIMIT` | lead search | Firecrawl result limit. Default 10. |
| `OUTREACH_DEMO_VIDEO_URL` | new campaigns | Optional starting value for a campaign's `DEMO_VIDEO_URL`. |
| `OUTREACH_LOCATION` | outreach footer | Cities under the signature. Default `Hong Kong · Shanghai · New York`. Sending stays blocked until this line is non-empty. |
| `CHROME_PATH` | worker | Default searches Chrome and Chromium. |
| `STORAGE_DIR` | local files | Dev fallback when R2 is unset. Default `./storage`. On Vercel the fallback is `/tmp`, which does not survive the request. Production needs R2. |
| `WORKER_POLL_MS` | worker | Default 4000. |
| `R2_ACCOUNT_ID` | finished MP4s | With the three variables below, the worker uploads to Cloudflare R2. |
| `R2_ACCESS_KEY_ID` | R2 upload and signed download | S3-compatible access key. Not a secret in git. |
| `R2_SECRET_ACCESS_KEY` | R2 upload and signed download | S3-compatible secret. Keep it out of git. |
| `R2_BUCKET` | R2 upload and signed download | Bucket name. |
| `R2_PUBLIC_BASE_URL` | optional public downloads | No trailing slash. When set, download links use this base instead of a signed URL. The bucket must allow public reads. |

Copy `.env.example` for the full list.

## Stripe

Prices live in `lib/pricing.ts`: 1 video $9.90, 3 videos $24.90, 8 videos $59.90. The code id for the 8-video pack stays `pack6`. All are one-time Checkout payments. $9.90 and $24.90 videos are at most 60 seconds. $59.90 videos are at most 90 seconds. After you change them, recreate the Stripe prices:

```bash
npm run stripe:setup
```

The script creates a product and a price per plan in whatever mode `STRIPE_SECRET_KEY` is (`sk_test_` or `sk_live_`). Prices use lookup keys:

- `xoomotion_pack_1`
- `xoomotion_pack_3`
- `xoomotion_pack_6`

Checkout looks up those keys, so you do not have to paste price ids. Optional overrides: `STRIPE_PRICE_PACK1`, `STRIPE_PRICE_PACK3`, `STRIPE_PRICE_PACK6`.

### Webhook

Local forwarding:

```bash
stripe listen --forward-to localhost:43123/api/stripe/webhook
```

Put the printed signing secret in `STRIPE_WEBHOOK_SECRET`. `npx tsx scripts/verify-webhook.ts` posts a locally signed `checkout.session.completed` event at the running app and checks that a paid order and a credit land on `demo@xoomotion.test`. It does not call Stripe's API.

Production endpoint: `https://YOUR_DOMAIN/api/stripe/webhook`. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `refund.created`, and `charge.dispute.created`. `invoice.paid` is accepted and ignored. Credits are granted only when `payment_status` is `paid`. A preview deployment behind Vercel protection needs `?x-vercel-protection-bypass=SECRET` on that endpoint URL. See `DEPLOY.md`.

### Go live

1. In `lib/pricing.ts`, confirm the amounts.
2. Swap `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` for the live values.
3. Run `npm run stripe:setup` again so the lookup keys exist in live mode. Test-mode prices are not visible to live keys.
4. Create the live webhook endpoint and set its signing secret.
5. Set `SITE_URL` to the production origin and rebuild the web app.
6. Redeploy the worker with the same `DATABASE_URL`. No code change is required.

Packs are one-time payments, so the app does not open the Stripe customer billing portal.

## What a customer does

1. Create an account (email and password, or a magic link).
2. Buy a credit pack. Credits land on the user.
3. Paste a URL or upload a PPT, PPTX, or PDF.
4. Edit the scene-by-scene script.
5. Queue the render. One credit is spent here. A failed render puts the credit back. The worker sends one failure email for that job, with a link to the job page, and says the credit was returned only when it actually was.
6. Download the 1920×1080 and 1080×1920 MP4s from the job page. When the video is ready, the worker emails the same job link.

Each video uses one language and includes both formats. A delivered $9.90 or $24.90 video is 60–70 seconds. A delivered $59.90 video is 90–120 seconds.

## Worker

Vercel functions cannot hold a multi-minute Chromium and ffmpeg render. `worker/` is a separate Node process. It polls `Job` rows with `status = queued`, claims one with `FOR UPDATE SKIP LOCKED`, screenshots the URL (or rasterizes the deck), speaks the narration, composites captions, a highlight, a slow zoom, and an end card, then encodes both aspect ratios. When the render queue is empty it also runs one outreach crawl step or one outreach send. Render jobs stay first in line.

```bash
npm run worker
npm run worker:once
npm run sample:render
```

`sample:render` drafts a job against `{SITE_URL}/sample/lumen` and renders it in this process. The dev server has to be up so Chrome can open that page.

HeyGen speech is `POST https://api.heygen.com/v3/models/audio/tts`. The voice id comes from `HEYGEN_VOICE_<LANG>` (`HEYGEN_VOICE_EN`, `HEYGEN_VOICE_ZH_CN`, `HEYGEN_VOICE_ZH_TW`, `HEYGEN_VOICE_JA`, `HEYGEN_VOICE_KO`, `HEYGEN_VOICE_TH`, `HEYGEN_VOICE_VI`, `HEYGEN_VOICE_ES`, `HEYGEN_VOICE_PT`, `HEYGEN_VOICE_AR`, `HEYGEN_VOICE_RU`, `HEYGEN_VOICE_SV`). `HEYGEN_VOICE_ZH` still covers both Chinese locales when the specific variable is unset. With a key and no id, the worker calls `GET https://api.heygen.com/v3/models/audio/voices?type=public&language=<code>` and uses the first active voice, preferring the locale when HeyGen publishes one. If the key is missing, the voice list is empty, or HeyGen returns an error, the job fails. The credit is returned, the customer gets the failure email, and admins are alerted. No video is uploaded.

`ALLOW_ESPEAK_FALLBACK=1` is the only way to speak with `espeak-ng`. It works for local tests when `NODE_ENV` is not `production`, `VERCEL_ENV` is not `production`, and `FLY_APP_NAME` is unset. The worker and the Next.js server exit on startup if that flag is set in any of those deployed environments. A file spoken with espeak still fails the delivery check, because the voice engine must be HeyGen.

Before a job is marked done, the worker measures every MP4. Delivery is refused when the voice is not HeyGen, the duration is outside 60–70 seconds ($9.90 and $24.90) or 90–120 seconds ($59.90), loudness is more than 1 LU from -14 LUFS, a frame is a block or captcha page, or a chosen music bed is missing. A customer who picked no music (`none`) is not failed for a missing bed. The draft still aims at the older 60s and 90s ceilings and does not pad a short script up to the floor, so a short render fails here and returns the credit.

### Deploy the worker

Build from the repo root so the image can see the Prisma schema:

```bash
docker build -f worker/Dockerfile -t xoomotion-worker .
docker run --env-file .env.local -e CHROME_PATH=/usr/bin/chromium xoomotion-worker
```

The image is Debian with Chromium, ffmpeg, espeak-ng, poppler, and Noto fonts: Noto Sans (Latin, Vietnamese, Cyrillic), Noto Sans Thai, Noto Sans CJK, and Noto Sans Arabic / Noto Naskh Arabic. Arabic captions are laid out right to left. Thai and CJK captions break on words, not on spaces.

On Fly.io, Render, or Railway:

- Use `worker/Dockerfile` as the Docker build file and the repo root as the context.
- Set `DATABASE_URL` to the same Neon database as the web app.
- Set `HEYGEN_API_KEY` and any `HEYGEN_VOICE_<LANG>` ids you want to pin. Unset languages use the public HeyGen voice list. Do not set `ALLOW_ESPEAK_FALLBACK` on Fly or Vercel. The process exits if it is set.
- Set `CHROME_PATH=/usr/bin/chromium`.
- Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET` on both the web app and the worker. The web app stores style previews and uploaded decks there. The worker downloads the deck, renders, and uploads the MP4s. Downloads use a signed URL, or `R2_PUBLIC_BASE_URL` when that is set.
- Without R2, local dev uses `STORAGE_DIR` (default `./storage`). Vercel’s disk is read-only aside from `/tmp`, so a deployed web app needs R2. See `DEPLOY.md`.
- Scale to one worker unless you are comfortable with the row lock. The claim query skips locked rows, so two workers are safe, but they will fight over Chrome memory.

Fly.io sketch:

```bash
fly launch --no-deploy --name xoomotion-worker
fly secrets set DATABASE_URL=... HEYGEN_API_KEY=... SITE_URL=https://your.domain
fly deploy --dockerfile worker/Dockerfile
```

Render and Railway: new Web Service, Docker, Dockerfile path `worker/Dockerfile`, the same environment variables, and a disk mounted at `/data` with `STORAGE_DIR=/data`.

## Deploy the web app

The hosted layout is Vercel for the site and Fly.io for the worker. Steps, R2, and the Stripe webhook bypass are in [DEPLOY.md](DEPLOY.md).

Vercel:

1. Import the repo. Framework preset Next.js. Build command stays `npm run build`. Do not add `prisma db push` to the build.
2. Set `DATABASE_URL`, `SITE_URL`, and the Stripe variables for Production and Preview. `SITE_URL` has to be available at build time so canonical URLs are right.
3. Leave `HEYGEN_API_KEY` on the worker, not only on Vercel. The web app does not render video.
4. Add the Stripe webhook to the production URL.

`DATABASE_URL` can be a Neon connection string from the Vercel Neon integration. The schema is ordinary Postgres.

## Layout

- `app/[locale]` marketing page, auth, checkout result, dashboard, and job editor
- `app/api/checkout` and `app/api/stripe/webhook`
- `lib/pricing.ts` the only price list
- `lib/script` template drafts, with an OpenAI provider behind `LLM_PROVIDER`
- `worker/` Chromium, HeyGen, ffmpeg
- `prisma/schema.prisma` users, sessions, orders, jobs, outreach
- `app/[locale]/admin/outreach` leads, crawl jobs, campaigns, and stats

## Outreach

Admin → Outreach is cold email for companies. An admin pastes website URLs, and can add an industry and region search when `FIRECRAWL_API_KEY` is set. The crawl runs in the worker, or from `GET /api/cron/outreach` with `Authorization: Bearer $CRON_SECRET`. It does not run inside the form request. The crawler reads robots.txt, waits between pages, and stores published business emails. Free webmail is dropped unless the admin asks to flag it. Each email domain is MX-checked.

Campaigns open as drafts. The default subject and body are the same for every lead. There are no `{Company}` placeholders. `DEMO_VIDEO_URL` is a campaign field. When a message is sent, that URL and `https://xoomotion.com` are rewritten to click redirects that record the lead id. Under the signature the footer adds the cities line (default `Hong Kong · Shanghai · New York`) and an unsubscribe link. List-Unsubscribe is set for one-click unsubscribe. A reply of “no” is still the opt-out line in the message, and that address is suppressed.

Nothing is sent until an admin checks the confirm box and presses Start sending. The daily cap defaults to 50 across campaigns, and a campaign can set a lower cap. Suppressed addresses (unsubscribed, bounced, complained, replied, or “no”) are never mailed. `POST /api/outreach/resend` turns Resend bounce and complaint events into suppressions after the Svix signature matches `RESEND_WEBHOOK_SECRET`.

## Mounted sub-apps

### XOOGEO Verifier (`/xoogeo-verifier`)

`https://xoomotion.com/xoogeo-verifier` reverse-proxies the standalone Vercel deployment at `https://xoogeo-verifier.vercel.app/` via `redirects()` and `rewrites()` in `next.config.ts`:

- `/xoogeo-verifier` redirects to `/xoogeo-verifier/index.html` so relative static paths (`assets/*`, `*.html`) resolve inside the `/xoogeo-verifier/` prefix.
- `/xoogeo-verifier/index.html` rewrites to `https://xoogeo-verifier.vercel.app/`.
- `/xoogeo-verifier/:page.html` and `/xoogeo-verifier/:dir/:page.html` rewrite to the upstream clean URLs (`/:page`, `/:dir/:page`) so upstream Vercel `cleanUrls` 308 redirects do not escape the `/xoogeo-verifier` prefix.
- `/xoogeo-verifier/:path*` rewrites all remaining assets and clean paths directly to `https://xoogeo-verifier.vercel.app/:path*`.
