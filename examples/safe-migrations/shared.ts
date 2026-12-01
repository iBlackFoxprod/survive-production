import type { Db } from "../_shared/db.js";

export const schema = /* sql */ `
  CREATE TABLE users (
    id   SERIAL PRIMARY KEY,
    name TEXT NOT NULL
  );
`;

/**
 * During a rolling deploy, old and new versions of the app run AT THE SAME TIME
 * against the SAME database. A migration must keep every live version working.
 */
export interface AppVersion {
  createUser(db: Db, fullName: string): Promise<number>;
  getUserName(db: Db, id: number): Promise<string | undefined>;
}

/** v1: what is in production today. */
export const v1: AppVersion = {
  async createUser(db, fullName) {
    const r = await db.query<{ id: number }>("INSERT INTO users (name) VALUES ($1) RETURNING id", [fullName]);
    return r.rows[0]!.id;
  },
  async getUserName(db, id) {
    const r = await db.query<{ name: string }>("SELECT name FROM users WHERE id = $1", [id]);
    return r.rows[0]?.name;
  },
};
