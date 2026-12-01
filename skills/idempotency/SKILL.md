---
name: idempotency
description: Make operations safe to retry so a timeout, double-click, client retry, queue redelivery or duplicate webhook never charges, emails, books or creates something twice. Use when writing or reviewing payment, checkout, order, booking, signup, email/SMS sending, webhook handlers, queue consumers, or any POST/PUT endpoint with side effects.
---

# Idempotency: doing it twice must equal doing it once

## The failure
Networks fail in the middle. The server can finish the work while the response is lost, so the client cannot tell "it failed" from "it worked but I never heard back". Clients, load balancers, queues and webhook providers all **retry**, and users double-click. Any endpoint that does a side effect on every call turns one intent into several: two charges, two orders, two welcome emails.

Assume every request **will** arrive more than once. Queues and webhooks (Stripe, Shopify, WhatsApp) say this explicitly: "at-least-once delivery".

## When this applies
Any code path that moves money, creates records, sends messages, calls a third-party side effect, or consumes from a queue or webhook.

## Checklist
- [ ] Every side-effecting endpoint accepts an **idempotency key** (header or field), one key per user intent (per checkout, not per HTTP attempt).
- [ ] The key is claimed with an atomic database operation: `INSERT ... ON CONFLICT DO NOTHING` on a `PRIMARY KEY`/`UNIQUE` column. **Never** "SELECT to check, then INSERT": two requests can both pass the check.
- [ ] A repeated key returns the **stored original response**. It does not do the work again and it does not return an error.
- [ ] Concurrent duplicates are handled: the second request sees `in_progress` and gets a 409 or "retry later", not a second execution.
- [ ] The key is passed through to providers that support it (Stripe `Idempotency-Key`, most payment APIs).
- [ ] Webhook and queue handlers dedupe on the provider's **event ID**, recorded in the same transaction as the effect.
- [ ] Keys expire on a schedule that is longer than the longest client retry window (24h is a common default).
- [ ] Natural uniqueness is enforced too, as defence in depth: e.g. `UNIQUE (order_id)` on payments when an order can only be paid once.

## Fix pattern
```sql
CREATE TABLE idempotency_keys (
  key        TEXT PRIMARY KEY,
  status     TEXT NOT NULL CHECK (status IN ('in_progress','done')),
  response   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```
```ts
const claimed = await db.query(
  `INSERT INTO idempotency_keys (key, status) VALUES ($1,'in_progress')
   ON CONFLICT (key) DO NOTHING RETURNING key`, [key]);
if (claimed.rows.length === 0) return storedResponseOrInProgress(key);

const result = await doTheSideEffect({ idempotencyKey: key });
await saveResponse(key, result); // same transaction as the record it created
return result;
```
Webhooks: `INSERT INTO processed_events (event_id) ... ON CONFLICT DO NOTHING`, and only act when a row was inserted.

## Prove it with a test
Write the retry, then assert the side effect count:
1. Call the operation twice in a row with the same key, then assert the side effect happened **once** and both responses are equal.
2. Call it twice **concurrently** (`Promise.all`), then assert exactly one execution.
3. Call it with two different keys, then assert two executions (the fix must not over-dedupe).

Runnable reference: [`examples/idempotency/`](https://github.com/iBlackFoxprod/survive-production/tree/main/examples/idempotency/).

## Red flags in a diff
- A `POST` handler that calls a payment, email or SMS API with no key anywhere in sight.
- `if (await exists(x)) return; await create(x);`, which is a check-then-act race.
- Retry logic (`retry(3)`, `axios-retry`) wrapped around non-idempotent calls.
- A webhook handler that acts first and records the event ID afterwards, or never records it.
- The client generating a new key on each retry (it must be one key per intent).
