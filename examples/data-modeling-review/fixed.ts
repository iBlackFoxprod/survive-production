/**
 * The same model with its invariants written where they cannot be bypassed:
 * in the database. Application validation is still useful for nice error
 * messages, but the database is the last line of defence.
 */
export const schema = /* sql */ `
  CREATE TABLE customers (
    id         SERIAL PRIMARY KEY,
    email      TEXT NOT NULL CHECK (email LIKE '%_@_%'),
    name       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  -- "Ali@Example.com" and "ali@example.com" are the same person
  CREATE UNIQUE INDEX customers_email_unique ON customers (lower(email));

  CREATE TABLE orders (
    id           SERIAL PRIMARY KEY,
    customer_id  INTEGER NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
    quantity     INTEGER NOT NULL CHECK (quantity > 0),
    total_cents  INTEGER NOT NULL CHECK (total_cents >= 0),
    status       TEXT    NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'paid', 'shipped', 'cancelled')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  -- foreign keys are not indexed automatically in PostgreSQL
  CREATE INDEX orders_customer_id_idx ON orders (customer_id);
`;
