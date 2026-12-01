---
name: concurrency-and-transactions
description: Prevent race conditions, lost updates, overselling, double-booking and half-finished writes when several requests, workers or users touch the same data at once. Use when writing or reviewing stock/inventory, seat or slot booking, balances, counters, coupons with limited uses, "check then update" logic, multi-step writes, background jobs, or choosing transactions, locks and isolation levels.
---

# Concurrency and transactions: correct for one user is not correct

## The failure
Code that **reads a value, decides in application code, then writes** is correct when one request runs at a time, and wrong the moment two run together. Both read `stock = 1`, both see "enough", both write, and one sneaker is sold twice. The same shape breaks seat booking, wallet balances ("withdraw if balance ≥ amount"), coupon limits, rate limits and "is this username taken?".

Separately, **multi-step writes without a transaction** can stop halfway on a crash, timeout or exception: stock decremented but no order, or money debited but not credited.

Local testing almost never reveals either problem. They appear under real traffic: launches, sales, retries.

## Checklist
- [ ] Find every **read → decide → write** on shared data. Each one is a race unless proven otherwise.
- [ ] Prefer a **single atomic statement** that checks and writes together:
      `UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING stock`. If no row comes back, it lost the race.
- [ ] Use increments relative to the current value (`SET balance = balance - $1`), never absolute values computed in the app (`SET balance = $computed`).
- [ ] Back invariants with **constraints** (`CHECK (stock >= 0)`, `UNIQUE` slot bookings) so even buggy code cannot break them.
- [ ] When the logic can't be one statement, lock what you read: `SELECT ... FOR UPDATE` inside a transaction, or use `SERIALIZABLE` isolation **with a retry loop** for serialization failures.
- [ ] Group all writes that must succeed or fail together in **one transaction**, and keep slow work (HTTP calls, payments) **outside** it, so locks aren't held across the network.
- [ ] Know your isolation level. PostgreSQL defaults to `READ COMMITTED`, which does **not** prevent read-then-write races by itself.
- [ ] For cross-service flows (pay, then reserve), use a reservation with expiry, or an outbox/saga, not a distributed transaction.

## Fix pattern
```ts
return db.transaction(async (tx) => {
  const r = await tx.query(
    `UPDATE products SET stock = stock - $1
     WHERE id = $2 AND stock >= $1 RETURNING stock`, [qty, id]);
  if (r.rows.length === 0) return { ok: false, reason: "out_of_stock" };
  await tx.query("INSERT INTO orders (product_id, quantity) VALUES ($1,$2)", [id, qty]);
  return { ok: true };
});
```

## Prove it with a test
Race it on purpose: start N concurrent calls with `Promise.all` against a real database, with an `await` between read and write in the broken version to widen the window. Then assert the invariant holds (orders ≤ stock, balance ≥ 0, one booking per slot). Run a burst too: 20 buyers, 5 items, exactly 5 orders.

Runnable reference: [`examples/concurrency-and-transactions/`](https://github.com/iBlackFoxprod/survive-production/tree/main/examples/concurrency-and-transactions/).

## Red flags in a diff
- `const x = await get(); if (x.stock >= qty) await set(x.stock - qty)`.
- `count()` then `insert` to enforce a limit ("max 3 per user").
- An ORM `save()` after mutating a loaded object that another request could also be mutating.
- `await fetch(...)` or a payment call inside an open transaction.
- In-memory locks (`mutex` in a Node process) used to protect database state across multiple instances.
