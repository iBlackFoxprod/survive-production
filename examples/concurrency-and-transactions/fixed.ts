import { sleep, type Db } from "../_shared/db.js";
import type { BuyResult } from "./shared.js";

/** Defence in depth: the database itself refuses negative stock. */
export const constraints = /* sql */ `
  ALTER TABLE products ADD CONSTRAINT stock_not_negative CHECK (stock >= 0);
`;

/**
 * Let the database do the check and the write as ONE atomic statement:
 * "decrement only if enough stock remains". If no row comes back, someone
 * else got there first. The order is created in the same transaction, so a
 * crash can never leave stock taken without an order (or the reverse).
 */
export async function buy(db: Db, productId: string, quantity: number): Promise<BuyResult> {
  await sleep(10); // the same slow work as the broken version: now harmless

  return db.transaction(async (tx) => {
    const reserved = await tx.query<{ stock: number }>(
      `UPDATE products SET stock = stock - $1
       WHERE id = $2 AND stock >= $1
       RETURNING stock`,
      [quantity, productId],
    );
    if (reserved.rows.length === 0) return { ok: false, reason: "out_of_stock" } as const;

    const order = await tx.query<{ id: number }>(
      "INSERT INTO orders (product_id, quantity) VALUES ($1, $2) RETURNING id",
      [productId, quantity],
    );
    return { ok: true, orderId: order.rows[0]!.id } as const;
  });
}
