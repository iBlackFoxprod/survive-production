/**
 * "Rename name to full_name": one tidy migration. The moment it runs, every
 * v1 server still serving traffic starts throwing `column "name" does not exist`.
 */
export const migration = /* sql */ `
  ALTER TABLE users RENAME COLUMN name TO full_name;
`;
