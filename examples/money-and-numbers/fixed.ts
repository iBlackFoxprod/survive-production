/** Money is an integer count of the smallest unit (cents, centimes). Never a float. */
export type Cents = number;

export interface LineItem {
  priceCents: Cents;
  quantity: number;
}

function assertCents(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) throw new Error(`${label} must be an integer number of cents, got ${value}`);
}

/**
 * Tax rate in basis points (1 bp = 0.01%), so 20% = 2000 bp.
 * Rounding is explicit (half up) and happens once, at a documented place.
 */
export function taxCents(amount: Cents, rateBasisPoints: number): Cents {
  assertCents(amount, "amount");
  return Math.floor((amount * rateBasisPoints + 5_000) / 10_000);
}

export function orderTotal(items: LineItem[], taxRateBasisPoints: number) {
  for (const i of items) assertCents(i.priceCents, "priceCents");
  const subtotal = items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0);
  const tax = taxCents(subtotal, taxRateBasisPoints);
  return { subtotal, tax, total: subtotal + tax };
}

/** Allocate the remainder so the shares always add back up to the exact amount. */
export function splitEvenly(amount: Cents, people: number): Cents[] {
  assertCents(amount, "amount");
  const base = Math.floor(amount / people);
  const remainder = amount - base * people;
  return Array.from({ length: people }, (_, i) => base + (i < remainder ? 1 : 0));
}

/** Format only at the edge, for display. Use the locale of the customer. */
export function format(amount: Cents, currency: string, locale = "fr-MA"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount / 100);
}
