# Stripe live cutover

Prepared only. Do not follow this checklist until you intend to take live payments. Until the last step, `NEXT_PUBLIC_SHOWCASE_MODE` stays `1`. Signup and checkout keep returning 503 Coming soon.

This document names price ids and the Stripe account id. It does not contain secret keys. Never commit `STRIPE_SECRET_KEY` or `STRIPE_WEBHOOK_SECRET`.

## Approved live catalog

Stripe account `acct_1UfjB06tUw1hDmzM`, live mode. Currency USD. One-time prices. Tax is off. Do not enable Stripe Tax or `automatic_tax`.

The code id `pack6` is the legacy name. That pack grants **8** videos.

| Pack | Charge | Videos | Product | Price | Lookup key | Vercel env |
| --- | --- | --- | --- | --- | --- | --- |
| pack1 | $9.90 | 1 | `prod_ViFXpw5ofJg14F` | `price_1Ugp286tUw1hDmzMqhFCJM62` | `xoomotion_pack_1` | `STRIPE_PRICE_PACK1` |
| pack3 | $24.90 | 3 | `prod_ViFX9Ja8H3DAOp` | `price_1Ugp2B6tUw1hDmzMGpuPLUHs` | `xoomotion_pack_3` | `STRIPE_PRICE_PACK3` |
| pack6 | $59.90 | 8 | `prod_ViFXxO70fddr84` | `price_1Ugp2D6tUw1hDmzMTlDRPdKL` | `xoomotion_pack_6` | `STRIPE_PRICE_PACK6` |

Price and product metadata on those objects: `brand=xoomotion`, `planId`, `videos`.

`lib/pricing.ts` shows the same amounts: 990, 2490, and 5990 cents. English pages render `$9.90`, `$24.90`, and `$59.90`. Other locales format those same USD amounts.

## How a payment grants credits

Checkout (`lib/stripe.ts`) picks a price in this order:

1. `STRIPE_PRICE_PACK1`, `STRIPE_PRICE_PACK3`, or `STRIPE_PRICE_PACK6` when that variable is non-empty.
2. Otherwise `prices.list` for the lookup key above.

The Checkout Session is mode `payment` (one-time). The server writes `planId` onto the session. There is no `automatic_tax`.

After `checkout.session.completed` or `checkout.session.async_payment_succeeded`, and only when `payment_status` is `paid`, the webhook loads the paid line item. When the Price metadata has `brand=xoomotion`, a `planId` that matches the session, and an integer `videos` from 1 to 24, that `videos` value is the credit grant. Product metadata is used only when the Price has no metadata. If the metadata is missing or does not match, the grant falls back to `lib/pricing.ts`: pack1 = 1, pack3 = 3, pack6 = 8.

The same count is stored on `Order.videosGranted`, added to `User.credits` and `CreditLedger`, and sent in the purchase email. The dashboard pack name and the pricing card come from the locale dictionary (`8 videos` and the translated equivalents). The orders table "receipt" column is the order id. Stripe also creates an invoice because Checkout has `invoice_creation` enabled. `invoice.paid` does not add credits.

A second delivery of the same event does not grant again.

`/api/checkout` and `/api/stripe/webhook` are blocked with 503 while showcase mode is on. The webhook cannot grant anything until showcase is turned off.

## Production env vars

Set these on **Vercel → Production only**. Do not set them on Preview. Do not set them on Fly. The worker does not call Stripe.

| Name | Value |
| --- | --- |
| `STRIPE_PRICE_PACK1` | `price_1Ugp286tUw1hDmzMqhFCJM62` |
| `STRIPE_PRICE_PACK3` | `price_1Ugp2B6tUw1hDmzMGpuPLUHs` |
| `STRIPE_PRICE_PACK6` | `price_1Ugp2D6tUw1hDmzMTlDRPdKL` |
| `STRIPE_SECRET_KEY` | Live key for `acct_1UfjB06tUw1hDmzM`. Prefer a restricted key (`rk_live_...`) that can write Checkout Sessions and Refunds, and read Prices, Products, PaymentIntents, and Charges. Copy it from the Stripe Dashboard. Do not paste it into git, this file, or chat. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret (`whsec_...`) for the live endpoint below. Stripe shows it when the endpoint is created. Store it only in Vercel. |
| `NEXT_PUBLIC_SHOWCASE_MODE` | Leave `1` until the last step. Set `0` only in that step. |

`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is not read by hosted Checkout. If Production already has a test publishable key, replace it with the live publishable key for this same account so a later client change cannot charge test mode.

Do not run `npm run stripe:setup` with the live key. The script exits before any Stripe call when the key starts with `sk_live_` or `rk_live_`. These products and prices already exist. A test-mode run still creates a product when a lookup key is missing.

## Webhook endpoint

Stripe Dashboard → live mode → Developers → Webhooks → Add endpoint.

URL: `https://xoomotion.com/api/stripe/webhook`

`SITE_URL` on Production must be `https://xoomotion.com` with no trailing slash. Checkout return URLs use that origin.

Events:

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `checkout.session.expired`
- `charge.refunded`
- `refund.created`
- `charge.dispute.created`

Do not rely on `invoice.paid`. The handler accepts it and does not grant credits.

While showcase mode is on, this URL returns `503` and `{ "error": "coming_soon" }`. Stripe will retry and can disable an endpoint that keeps failing. Add the endpoint in the same window as the showcase-off step, or leave the endpoint disabled until that step.

## Order of steps

1. Merge and deploy this change to Vercel production **with showcase still on**. Confirm the site still says Coming soon, and that `POST /api/auth/signup` and `POST /api/checkout` return 503. Do not deploy the Fly worker for Stripe.
2. Set the three `STRIPE_PRICE_PACK*` variables and the live `STRIPE_SECRET_KEY` on Vercel Production. Leave `NEXT_PUBLIC_SHOWCASE_MODE=1`.
3. Create the live webhook endpoint and put its signing secret in `STRIPE_WEBHOOK_SECRET`. Keep the endpoint disabled until step 5 if you are not flipping showcase immediately.
4. Redeploy Vercel production so the new env is loaded. Confirm signup and checkout still return 503. Do not change Fly secrets. Do not write to the production database by hand. Do not call `npm run stripe:setup`.
5. Turn showcase off: set `NEXT_PUBLIC_SHOWCASE_MODE` to `0` and redeploy. Enable the webhook endpoint. `1`, `true`, and `on` force showcase on. `0`, `false`, and `off` force it off. When the variable is unset, showcase turns on if `STRIPE_SECRET_KEY` or `DATABASE_URL` is empty.
6. Confirm `POST /api/auth/signup` and `POST /api/checkout` are no longer 503. Confirm the pricing page shows `$9.90`, `$24.90`, and `$59.90`, and that the $59.90 card says 8 videos.
7. Place one live payment you can refund. The $9.90 pack must add 1 credit. To prove the 8-video price end to end, also buy the $59.90 pack once: dashboard balance, `videosGranted`, and the purchase email must say 8. Refund each test order from Admin so the credits are removed.

## Rollback

1. Set `NEXT_PUBLIC_SHOWCASE_MODE=1` and redeploy Vercel production. Signup, checkout, and the webhook return 503 Coming soon. No new purchase can start.
2. Disable the live webhook endpoint in the Stripe Dashboard so Stripe stops retrying those 503s.
3. Leave the live products and prices in place. Do not delete them.
4. Credits already granted stay on those accounts. Refund the PaymentIntent from Admin → order, or from the Stripe Dashboard. A full refund removes the credits that order added.
5. Restoring test keys is a later step, and only after showcase is back on. Replace `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` with the test values, and clear or replace `STRIPE_PRICE_PACK1`, `STRIPE_PRICE_PACK3`, and `STRIPE_PRICE_PACK6` so production cannot keep charging the live prices. Redeploy after that swap.
