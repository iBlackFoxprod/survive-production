---
name: safe-migrations
description: Change database schemas without downtime, broken deploys or data loss, using expand/migrate/contract. Use when writing or reviewing any migration that renames, drops, retypes or adds NOT NULL columns, adds indexes or constraints to large tables, backfills data, or ships alongside a rolling, blue-green or serverless deploy where old and new code run at the same time.
---

# Safe migrations: old code and new code share one database

## The failure
During any real deploy (rolling, blue-green, serverless, or just "migrate then restart"), there's a window where **the old app version is still serving traffic against the new schema**, or the new version against the old one. A one-line `RENAME COLUMN name TO full_name` makes every old server throw `column "name" does not exist` until the deploy finishes. With a rollback, it's the new code that breaks.

Other quiet killers on big tables: adding a `NOT NULL` column without a default, building an index while the table is locked, or adding a constraint that scans every row while writes queue up behind it.

## Checklist
- [ ] Every migration is **compatible with the currently running app version** and the next one.
- [ ] Renames, retypes and drops are done in **expand → migrate → contract** phases across separate deploys, never in one step.
- [ ] Columns are added as **nullable** (or with a constant default), and `NOT NULL` is enforced only after backfilling.
- [ ] Backfills run in **batches** (e.g. 1,000 rows), are idempotent (`WHERE new_col IS NULL`), and are re-run after the last old-version writer is gone.
- [ ] Code is deployed **before** the schema relies on it, and the old column is dropped only once no running version reads or writes it.
- [ ] Indexes on large tables are created **concurrently** (`CREATE INDEX CONCURRENTLY` in PostgreSQL, outside a transaction).
- [ ] New constraints on large tables are added **without a full lock** (PostgreSQL: `ADD CONSTRAINT ... NOT VALID`, then `VALIDATE CONSTRAINT`).
- [ ] Migrations set a `lock_timeout` so they fail fast instead of blocking all traffic behind them.
- [ ] Every step has a rollback story, and destructive steps (drop) come last, after a waiting period.

## Fix pattern: renaming `name` to `full_name`
| Step | Schema | App | Safe because |
|---|---|---|---|
| 1. expand | `ADD COLUMN full_name TEXT` | v1 | v1 ignores the new column |
| 2. deploy v2 | (none) | writes both, reads `COALESCE(full_name, name)` | v1 and v2 coexist |
| 3. backfill | `UPDATE … SET full_name = name WHERE full_name IS NULL` in batches | v2 | idempotent |
| 4. relax old | `ALTER COLUMN name DROP NOT NULL` | deploy v3: only `full_name` | v2 and v3 coexist |
| 5. contract | final backfill, `SET NOT NULL` on new, `DROP COLUMN name` | v3 | nothing uses `name` |

## Prove it with a test
Simulate the deploy: apply each migration step, then for **every app version that is live at that step**, write and read a record and assert it round-trips. The broken version should fail the moment the rename runs while v1 is live.

Runnable reference: [`examples/safe-migrations/`](https://github.com/iBlackFoxprod/survive-production/tree/main/examples/safe-migrations/).

## Red flags in a diff
- `RENAME COLUMN`, `RENAME TABLE`, `DROP COLUMN` or `ALTER COLUMN ... TYPE` in the same PR as the code change that depends on it.
- `ADD COLUMN ... NOT NULL` with no default on an existing table.
- `CREATE INDEX` (without `CONCURRENTLY`) on a table with real traffic.
- A data backfill as one giant `UPDATE` inside the migration transaction.
- A migration and the code that needs it deployed "at the same time", with no ordering.
