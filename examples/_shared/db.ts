import { PGlite } from "@electric-sql/pglite";

/** A fresh, in-memory PostgreSQL for each test. No Docker, no server. */
export async function freshDb(schema: string): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(schema);
  return db;
}

export type Db = PGlite;

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
