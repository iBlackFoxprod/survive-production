import { describe, expect, it } from "vitest";
import { freshDb } from "../_shared/db.js";
import { FakePaymentGateway, schema } from "./shared.js";
import * as broken from "./broken.js";
import * as fixed from "./fixed.js";

const order = { orderId: "order_42", amountCents: 49_900 };

describe("idempotency: a retried payment request", () => {
  it("BROKEN: a client retry charges the customer twice", async () => {
    const db = await freshDb(schema);
    const gateway = new FakePaymentGateway();

    await broken.charge(db, gateway, order);
    await broken.charge(db, gateway, order); // timeout -> client retries

    expect(gateway.charges).toHaveLength(2); // 💸 customer paid 998.00 for a 499.00 order
  });

  it("BROKEN: a double-click charges twice even when requests overlap", async () => {
    const db = await freshDb(schema);
    const gateway = new FakePaymentGateway();

    await Promise.all([broken.charge(db, gateway, order), broken.charge(db, gateway, order)]);

    expect(gateway.charges).toHaveLength(2);
  });

  it("FIXED: a retry with the same key returns the original result and charges once", async () => {
    const db = await freshDb(schema + fixed.idempotencySchema);
    const gateway = new FakePaymentGateway();
    const req = { ...order, idempotencyKey: "checkout_abc" };

    const first = await fixed.charge(db, gateway, req);
    const retry = await fixed.charge(db, gateway, req);

    expect(gateway.charges).toHaveLength(1);
    expect(retry).toEqual(first);
  });

  it("FIXED: overlapping requests with the same key charge exactly once", async () => {
    const db = await freshDb(schema + fixed.idempotencySchema);
    const gateway = new FakePaymentGateway();
    const req = { ...order, idempotencyKey: "checkout_abc" };

    const results = await Promise.all([fixed.charge(db, gateway, req), fixed.charge(db, gateway, req)]);

    expect(gateway.charges).toHaveLength(1);
    expect(results.map((r) => r.status).sort()).toEqual(["charged", "in_progress"]);
  });

  it("FIXED: a different key is a different intent and charges normally", async () => {
    const db = await freshDb(schema + fixed.idempotencySchema);
    const gateway = new FakePaymentGateway();

    await fixed.charge(db, gateway, { ...order, idempotencyKey: "checkout_1" });
    await fixed.charge(db, gateway, { ...order, idempotencyKey: "checkout_2" });

    expect(gateway.charges).toHaveLength(2);
  });
});
