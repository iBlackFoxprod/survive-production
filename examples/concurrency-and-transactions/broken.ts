import { sleep, type Db } from "../_shared/db.js";
import type { BuyResult } from "./shared.js";

/**
 * Read, check in application code, then write. Correct for one user.
 * With two users at once, both read stock = 1, both pass the check,
 * both write. Two orders for one sneaker.
 */
export async function buy(db: Db, productId: string, quantity: number): Promise<BuyResult> {
  const { rows } = await db.query<{ stock: number }>("SELECT stock FROM products WHERE id = $1", [productId]);
  const stock = rows[0]?.stock ?? 0;

  if (stock < quantity) return { ok: false, reason: "out_of_stock" };

  await sleep(10); // any await here (pricing, fraud check, payment) widens the race window

  await db.query("UPDATE products SET stock = $1 WHERE id = $2", [stock - quantity, productId]);
  const order = await db.query<{ id: number }>(
    "INSERT INTO orders (product_id, quantity) VALUES ($1, $2) RETURNING id",
    [productId, quantity],
  );
  return { ok: true, orderId: order.rows[0]!.id };
}
