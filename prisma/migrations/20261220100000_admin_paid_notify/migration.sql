-- One administrator payment email per paid Checkout Session.
-- Additive column only. Safe to re-run.

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "adminPaidNotifiedAt" TIMESTAMP(3);
