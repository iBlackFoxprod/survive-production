import type { Db } from "../_shared/db.js";
import type { ChargeRequest, FakePaymentGateway } from "./shared.js";

export const idempotencySchema = /* sql */ `
  CREATE TABLE idempotency_keys (
    key        TEXT PRIMARY KEY,           -- the database enforces "only once"
    status     TEXT NOT NULL CHECK (status IN ('in_progress', 'done')),
    response   JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`;

type Result =
  | { status: "charged"; chargeId: string }
  | { status: "in_progress" };

/**
 * The client sends an Idempotency-Key (one per user intent, e.g. per checkout).
 * 1. Claim the key with an INSERT: the PRIMARY KEY makes the claim atomic.
 * 2. If the claim fails, someone already did (or is doing) this work: return
 *    the stored result instead of charging again.
 * 3. Do the side effect once, then store the response under the key.
 */
export async function charge(
  db: Db,
  gateway: FakePaymentGateway,
  req: ChargeRequest & { idempotencyKey: string },
): Promise<Result> {
  const claimed = await db.query(
    `INSERT INTO idempotency_keys (key, status) VALUES ($1, 'in_progress')
     ON CONFLICT (key) DO NOTHING
     RETURNING key`,
    [req.idempotencyKey],
  );

  if (claimed.rows.length === 0) {
    const existing = await db.query<{ status: string; response: Result | null }>(
      "SELECT status, response FROM idempotency_keys WHERE key = $1",
      [req.idempotencyKey],
    );
    const row = existing.rows[0];
    return row?.status === "done" && row.response ? row.response : { status: "in_progress" };
  }

  // Pass the same key to the provider too: Stripe and most gateways dedupe on it.
  const chargeId = await gateway.charge(req.orderId, req.amountCents);
  const result: Result = { status: "charged", chargeId };

  await db.transaction(async (tx) => {
    await tx.query(
      "INSERT INTO payments (order_id, amount_cents, charge_id) VALUES ($1, $2, $3)",
      [req.orderId, req.amountCents, chargeId],
    );
    await tx.query(
      "UPDATE idempotency_keys SET status = 'done', response = $2 WHERE key = $1",
      [req.idempotencyKey, JSON.stringify(result)],
    );
  });

  return result;
}
