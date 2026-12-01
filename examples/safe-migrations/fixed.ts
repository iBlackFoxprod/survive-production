import type { AppVersion } from "./shared.js";

/**
 * Expand / migrate / contract. Each step is backwards compatible with every app
 * version that can still be running when it is applied.
 *
 *   1. expand    add the new column (nullable)           v1 keeps working
 *   2. deploy v2 write BOTH columns, read new-then-old   v1 + v2 both work
 *   3. backfill  copy old rows in batches                 nothing breaks
 *   4. deploy v3 read and write only the new column      v2 + v3 both work
 *   5. contract  drop the old column (once v1, v2 gone)   v3 keeps working
 */
export const steps = {
  expand: /* sql */ `ALTER TABLE users ADD COLUMN full_name TEXT;`,

  // Real tables: loop this in batches (e.g. 1,000 rows) to avoid long locks.
  backfill: /* sql */ `UPDATE users SET full_name = name WHERE full_name IS NULL;`,

  // Old column must stop being required before writers stop filling it.
  relax: /* sql */ `ALTER TABLE users ALTER COLUMN name DROP NOT NULL;`,

  enforce: /* sql */ `ALTER TABLE users ALTER COLUMN full_name SET NOT NULL;`,

  contract: /* sql */ `ALTER TABLE users DROP COLUMN name;`,
};

/** v2: transitional. Writes both, reads the new column with a fallback. */
export const v2: AppVersion = {
  async createUser(db, fullName) {
    const r = await db.query<{ id: number }>(
      "INSERT INTO users (name, full_name) VALUES ($1, $1) RETURNING id",
      [fullName],
    );
    return r.rows[0]!.id;
  },
  async getUserName(db, id) {
    const r = await db.query<{ n: string }>("SELECT COALESCE(full_name, name) AS n FROM users WHERE id = $1", [id]);
    return r.rows[0]?.n;
  },
};

/** v3: final. Only knows the new column. */
export const v3: AppVersion = {
  async createUser(db, fullName) {
    const r = await db.query<{ id: number }>("INSERT INTO users (full_name) VALUES ($1) RETURNING id", [fullName]);
    return r.rows[0]!.id;
  },
  async getUserName(db, id) {
    const r = await db.query<{ full_name: string }>("SELECT full_name FROM users WHERE id = $1", [id]);
    return r.rows[0]?.full_name;
  },
};
