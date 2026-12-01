import { describe, expect, it } from "vitest";
import { freshDb } from "../_shared/db.js";
import * as broken from "./broken.js";
import * as fixed from "./fixed.js";

/** Bad data that real systems receive: imports, scripts, admin panels, bugs. */
const badWrites = {
  duplicateEmail: [
    "INSERT INTO customers (email, name) VALUES ('ali@example.com', 'Ali')",
    "INSERT INTO customers (email, name) VALUES ('Ali@Example.com', 'Ali B.')",
  ],
  negativeQuantity: "INSERT INTO orders (customer_id, quantity, total_cents) VALUES (1, -2, 1000)",
  orphanOrder: "INSERT INTO orders (customer_id, quantity, total_cents) VALUES (999, 1, 1000)",
  missingCustomer: "INSERT INTO orders (quantity, total_cents) VALUES (1, 1000)",
  unknownStatus: "INSERT INTO orders (customer_id, quantity, total_cents, status) VALUES (1, 1, 1000, 'shiped')",
  deleteCustomerWithOrders: "DELETE FROM customers WHERE id = 1",
};

describe("data-modeling-review: invariants the database should enforce", () => {
  it("BROKEN: the database silently accepts every kind of bad data", async () => {
    const db = await freshDb(broken.schema);

    for (const sql of badWrites.duplicateEmail) await db.exec(sql);
    await db.exec(badWrites.negativeQuantity);
    await db.exec(badWrites.orphanOrder);
    await db.exec(badWrites.missingCustomer);
    await db.exec(badWrites.unknownStatus);
    await db.exec(badWrites.deleteCustomerWithOrders);

    const { rows } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM orders");
    expect(rows[0]!.n).toBe(4); // 🗑️ four orders, none of them trustworthy
  });

  describe("FIXED: each invariant is enforced by the schema", () => {
    const setup = async () => {
      const db = await freshDb(fixed.schema);
      await db.exec(badWrites.duplicateEmail[0]!);
      await db.exec("INSERT INTO orders (customer_id, quantity, total_cents) VALUES (1, 1, 1000)");
      return db;
    };

    it("rejects a duplicate email that differs only in case", async () => {
      const db = await setup();
      await expect(db.exec(badWrites.duplicateEmail[1]!)).rejects.toThrow(/customers_email_unique/);
    });

    it("rejects a negative quantity", async () => {
      const db = await setup();
      await expect(db.exec(badWrites.negativeQuantity)).rejects.toThrow(/check constraint/);
    });

    it("rejects an order for a customer that does not exist", async () => {
      const db = await setup();
      await expect(db.exec(badWrites.orphanOrder)).rejects.toThrow(/foreign key/);
    });

    it("rejects an order with no customer", async () => {
      const db = await setup();
      await expect(db.exec(badWrites.missingCustomer)).rejects.toThrow(/not-null|null value/);
    });

    it("rejects a misspelled status", async () => {
      const db = await setup();
      await expect(db.exec(badWrites.unknownStatus)).rejects.toThrow(/check constraint/);
    });

    it("refuses to delete a customer who still has orders", async () => {
      const db = await setup();
      await expect(db.exec(badWrites.deleteCustomerWithOrders)).rejects.toThrow(/foreign key/);
    });
  });
});
