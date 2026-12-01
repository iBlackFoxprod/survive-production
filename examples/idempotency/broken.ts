import type { Db } from "../_shared/db.js";
import type { ChargeRequest, FakePaymentGateway } from "./shared.js";

/**
 * What agents usually write: charge, then record. It looks fine and passes the
 * happy-path test. But if the client times out and retries, or the user
 * double-clicks "Pay", every call charges the card again.
 */
export async function charge(db: Db, gateway: FakePaymentGateway, req: ChargeRequest) {
  const chargeId = await gateway.charge(req.orderId, req.amountCents);
  await db.query(
    "INSERT INTO payments (order_id, amount_cents, charge_id) VALUES ($1, $2, $3)",
    [req.orderId, req.amountCents, chargeId],
  );
  return { status: "charged" as const, chargeId };
}
