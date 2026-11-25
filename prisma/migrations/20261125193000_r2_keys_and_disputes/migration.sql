-- Object keys for previews, partial refunds, and disputes.
-- Safe to re-run. `npm run db:push` applies the same columns from schema.prisma.

ALTER TABLE "Job" ADD COLUMN IF NOT EXISTS "previewJson" TEXT;

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "refundedAmount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "disputedAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "stripeDisputeId" TEXT;
