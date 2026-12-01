---
name: money-and-numbers
description: Handle money, prices, tax, discounts, currency and quantities without floating-point drift, lost cents or rounding disputes. Use when writing or reviewing anything with prices, carts, invoices, VAT/TVA/sales tax, discounts, refunds, splitting bills, payouts, currency conversion or financial reports, or when a model or LLM is asked to calculate amounts.
---

# Money and numbers: exact, explicit, and never a float

## The failure
`0.1 + 0.2 !== 0.3` in JavaScript, Python and most languages. Floats are binary fractions, and most decimal prices have no exact binary representation. The errors are tiny, so they pass a quick test, then show up as `0.36000000000000004` on an invoice, totals that differ by a cent between the cart and the receipt, or a split bill whose shares add up to 99.99 instead of 100.00. Accounting cares about every cent, and so do auditors and angry customers.

A newer variant: **asking an LLM to do the arithmetic.** Models produce plausible-looking totals that are sometimes wrong. Money must be computed in code.

## Checklist
- [ ] Amounts are stored and computed as **integers in the smallest unit** (cents, centimes), or as a decimal type (`NUMERIC(12,2)` in SQL, `Decimal` in Python, a decimal library in JS). Never `float`/`double`/JS `number` holding 19.99.
- [ ] The database column type matches: `INTEGER`/`BIGINT` cents or `NUMERIC`, never `REAL`/`FLOAT`.
- [ ] Every amount carries its **currency**. Amounts in different currencies are never added together.
- [ ] Rates (tax, discount, commission) are integers too: basis points (20% = 2000 bp) or a decimal type.
- [ ] Rounding happens **explicitly, once, at a documented step**, with a named rule (half-up, half-even). Decide whether tax is rounded per line or per invoice, and do it consistently.
- [ ] Splitting allocates the remainder so the parts **sum to the original exactly**.
- [ ] Formatting for display (`Intl.NumberFormat`) happens only at the edge, never before storage or further maths.
- [ ] Inputs are validated: a float sneaking into a cents field throws instead of propagating.
- [ ] LLMs never compute totals, tax or refunds. They may *call* a function that does.

## Fix pattern
```ts
type Cents = number; // integer, validated

const taxCents = (amount: Cents, bp: number): Cents =>
  Math.floor((amount * bp + 5_000) / 10_000); // half-up, explicit

function splitEvenly(amount: Cents, n: number): Cents[] {
  const base = Math.floor(amount / n), rem = amount - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0)); // sums exactly
}
```
For values that can exceed `Number.MAX_SAFE_INTEGER` (about 90 trillion cents), use `bigint` or a decimal library.

## Prove it with a test
- Assert exact equality on known tricky values: `3 × 0.10` with 20% tax = 36 cents exactly.
- Property: for random amounts and n, `sum(split(amount, n)) === amount`.
- Boundary rounding: amounts that land exactly on .5 of a cent round the way your rule says.
- A float input is rejected.

Runnable reference: [`examples/money-and-numbers/`](https://github.com/iBlackFoxprod/survive-production/tree/main/examples/money-and-numbers/).

## Red flags in a diff
- `price * quantity` on values like `19.99`, or `toFixed(2)` used as "rounding" before further maths.
- `parseFloat` on money input, or a `FLOAT`/`REAL`/`DOUBLE` money column.
- Tax computed in several places with different rounding.
- Currency conversions without a stored rate and timestamp.
- A prompt like "calculate the invoice total for…".
