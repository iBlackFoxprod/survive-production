---
name: data-modeling-review
description: Review a database schema or data model before it ships, so bad data is impossible instead of merely discouraged, using constraints, keys, types, indexes and an audit trail. Use when designing tables, entities, Prisma/Drizzle/TypeORM/SQLAlchemy models or migrations that create tables, when adding relationships or status fields, or when asked to review a schema.
---

# Data modeling review: make bad data impossible

## The failure
Agents tend to write schemas where every column is nullable, nothing is unique, and every rule lives in application code. The app validates, but data doesn't only come through the app: there are import scripts, admin panels, cron jobs, a second service, a hot-fix in the SQL console, and bugs. Over time the database fills with duplicate customers (`Ali@x.com` vs `ali@x.com`), negative quantities, orders pointing at deleted users, and statuses like `'shiped'`. Bad data is far more expensive to clean up than to prevent, and it quietly corrupts reports, invoices and every feature built on top.

The data model outlives the code. It is worth five minutes of review before the first row is written.

## Checklist
**Identity and uniqueness**
- [ ] Every table has a primary key. Natural uniqueness is enforced with `UNIQUE` (email, slug, external IDs, `(order_id, product_id)` pairs).
- [ ] Case and whitespace are normalised where people expect them to be: `UNIQUE (lower(email))`.

**Required and valid**
- [ ] `NOT NULL` is the default; nullable is a deliberate choice with a meaning ("not provided yet").
- [ ] `CHECK` constraints encode the rules: quantities > 0, amounts ≥ 0, `end_at > start_at`, percentages between 0 and 100.
- [ ] Status and type fields are constrained to a closed set (`CHECK (status IN (...))`, an enum, or a lookup table).

**Relationships**
- [ ] Every reference is a real `FOREIGN KEY`, with an explicit `ON DELETE` (`RESTRICT` by default; `CASCADE` only for true ownership).
- [ ] Foreign key columns are **indexed**. PostgreSQL does not do this automatically.

**Types**
- [ ] Money as integer cents or `NUMERIC`, never float (see `money-and-numbers`).
- [ ] Timestamps as `TIMESTAMPTZ` stored in UTC. Real `DATE` and `BOOLEAN` types, not strings.
- [ ] IDs exposed in URLs are not guessable sequential integers when that would leak information (use UUIDs or public IDs).

**History and growth**
- [ ] `created_at`/`updated_at` on business tables. Facts that matter legally or financially (payments, prices at time of sale, status changes) are **recorded, not overwritten**.
- [ ] Prices and names are copied onto the order at purchase time, so later product edits don't rewrite history.
- [ ] Soft-delete is used only with a reason, and unique constraints account for it.
- [ ] The queries the app will run most have supporting indexes.

## Fix pattern
```sql
CREATE TABLE orders (
  id          SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  quantity    INTEGER NOT NULL CHECK (quantity > 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','paid','shipped','cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON orders (customer_id);
```

## Prove it with a test
For each invariant, write the bad insert or update directly in SQL (bypassing the app) and assert the database **rejects** it: a duplicate email in different case, a negative quantity, an orphan foreign key, a missing required field, a misspelled status, and deleting a parent that still has children.

Runnable reference: [`examples/data-modeling-review/`](https://github.com/iBlackFoxprod/survive-production/tree/main/examples/data-modeling-review/).

## Output format when reviewing
List findings as: **table.column, what bad data is currently allowed, a one-line SQL fix**, highest risk first. Finish with the indexes the main queries need.
