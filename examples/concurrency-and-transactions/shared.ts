export const schema = /* sql */ `
  CREATE TABLE products (
    id    TEXT PRIMARY KEY,
    name  TEXT NOT NULL,
    stock INTEGER NOT NULL
  );
  CREATE TABLE orders (
    id         SERIAL PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products (id),
    quantity   INTEGER NOT NULL
  );
  INSERT INTO products (id, name, stock) VALUES ('sneaker_44', 'Limited sneaker, size 44', 1);
`;

export type BuyResult = { ok: true; orderId: number } | { ok: false; reason: "out_of_stock" };
