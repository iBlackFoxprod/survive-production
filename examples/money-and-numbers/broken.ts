export interface LineItem {
  price: number; // e.g. 0.1 = 0.10 in the store's currency
  quantity: number;
}

/** Floats look like money but are binary fractions: 0.1 has no exact representation. */
export function orderTotal(items: LineItem[], taxRate: number): number {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  return subtotal + subtotal * taxRate;
}

/** Splitting a bill: round each share and the missing cent silently disappears. */
export function splitEvenly(amount: number, people: number): number[] {
  const share = Math.round((amount / people) * 100) / 100;
  return Array.from({ length: people }, () => share);
}
