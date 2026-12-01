/**
 * The schema an agent writes when it only thinks about the happy path.
 * Every rule ("emails are unique", "quantity is positive", "an order has a
 * customer") lives in application code, which means it is skipped by the
 * next script, admin panel, import job or bug.
 */
export const schema = /* sql */ `
  CREATE TABLE customers (
    id    SERIAL PRIMARY KEY,
    email TEXT,
    name  TEXT
  );
  CREATE TABLE orders (
    id           SERIAL PRIMARY KEY,
    customer_id  INTEGER,
    quantity     INTEGER,
    total_cents  INTEGER,
    status       TEXT
  );
`;
