import { describe, expect, it } from "vitest";
import * as broken from "./broken.js";
import * as fixed from "./fixed.js";

describe("money-and-numbers: totals, tax and splitting", () => {
  it("BROKEN: three items at 0.10 with 20% tax is not 0.36", () => {
    const total = broken.orderTotal([{ price: 0.1, quantity: 3 }], 0.2);

    expect(total).not.toBe(0.36);
    expect(total).toBe(0.36000000000000004); // this ends up on an invoice
  });

  it("BROKEN: splitting 100.00 three ways loses a cent", () => {
    const shares = broken.splitEvenly(100, 3);
    const sum = shares.reduce((a, b) => a + b, 0);

    expect(shares).toEqual([33.33, 33.33, 33.33]);
    expect(sum).not.toBe(100); // 99.99: the books no longer balance
  });

  it("FIXED: integer cents give the exact total", () => {
    const result = fixed.orderTotal([{ priceCents: 10, quantity: 3 }], 2_000);

    expect(result).toEqual({ subtotal: 30, tax: 6, total: 36 });
  });

  it("FIXED: tax rounding is explicit and half-up", () => {
    expect(fixed.taxCents(1_999, 2_000)).toBe(400); // 399.8 -> 400
    expect(fixed.taxCents(1_997, 2_000)).toBe(399); // 399.4 -> 399
    expect(fixed.taxCents(25, 2_000)).toBe(5); //      5.0 -> 5
  });

  it("FIXED: splitting always adds back up to the exact amount", () => {
    const shares = fixed.splitEvenly(10_000, 3);

    expect(shares).toEqual([3_334, 3_333, 3_333]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(10_000);
  });

  it("FIXED: a float sneaking in is rejected instead of silently corrupting totals", () => {
    expect(() => fixed.orderTotal([{ priceCents: 19.99, quantity: 1 }], 2_000)).toThrow(/integer number of cents/);
  });
});
