export type RenderLedgerRow = {
  delta: number;
  reason: string;
  tier: string | null;
};

export type RenderRefundPlan =
  | { action: "none" }
  | { action: "clear-regen" }
  | { action: "clear-uncharged" }
  | { action: "refund"; tier: string };

/**
 * A failed render returns one credit only when this job has a render debit that
 * does not already have a matching refund. Setting creditCharged without a debit
 * does not create a credit. Ledger rows are in createdAt order.
 */
export function planRenderRefund(input: {
  creditCharged: boolean;
  regenPending: boolean;
  ledger: RenderLedgerRow[];
}): RenderRefundPlan {
  if (!input.creditCharged) return { action: "none" };
  if (input.regenPending) return { action: "clear-regen" };
  const debits = input.ledger.filter((row) => row.reason === "render" && row.delta < 0);
  const refunds = input.ledger.filter((row) => row.reason === "render_failed" && row.delta > 0);
  if (debits.length <= refunds.length) return { action: "clear-uncharged" };
  const debit = debits[refunds.length];
  return { action: "refund", tier: debit?.tier?.trim() || "pack1" };
}
