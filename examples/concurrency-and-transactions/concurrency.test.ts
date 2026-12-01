import { describe, expect, it } from "vitest";
import { freshDb, type Db } from "../_shared/db.js";
import { schema } from "./shared.js";
import * as broken from "./broken.js";
import * as fixed from "./fixed.js";

async function ordersCount(db: Db) {
  const { rows } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM orders");
  return rows[0]!.n;
}

describe("concurrency-and-transactions: the last item in stock", () => {
  it("BROKEN: two simultaneous buyers both get the last sneaker", async () => {
    const db = await freshDb(schema);

    const results = await Promise.all([broken.buy(db, "sneaker_44", 1), broken.buy(db, "sneaker_44", 1)]);

    expect(results.every((r) => r.ok)).toBe(true);
    expect(await ordersCount(db)).toBe(2); // 🧨 sold 2, had 1: one angry customer and a refund
  });

  it("FIXED: exactly one buyer wins, the other is told it is sold out", async () => {
    const db = await freshDb(schema + fixed.constraints);

    const results = await Promise.all([fixed.buy(db, "sneaker_44", 1), fixed.buy(db, "sneaker_44", 1)]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, reason: "out_of_stock" }]);
    expect(await ordersCount(db)).toBe(1);
  });

  it("FIXED: holds under a burst of 20 concurrent buyers", async () => {
    const db = await freshDb(schema + fixed.constraints);
    await db.query("UPDATE products SET stock = 5 WHERE id = 'sneaker_44'");

    const results = await Promise.all(Array.from({ length: 20 }, () => fixed.buy(db, "sneaker_44", 1)));

    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect(await ordersCount(db)).toBe(5);
    const { rows } = await db.query<{ stock: number }>("SELECT stock FROM products");
    expect(rows[0]!.stock).toBe(0);
  });

  it("FIXED: the database rejects negative stock even if application code is wrong", async () => {
    const db = await freshDb(schema + fixed.constraints);

    await expect(db.query("UPDATE products SET stock = -1")).rejects.toThrow(/stock_not_negative/);
  });
});
