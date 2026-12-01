import { sleep } from "../_shared/db.js";

export const schema = /* sql */ `
  CREATE TABLE payments (
    id           SERIAL PRIMARY KEY,
    order_id     TEXT    NOT NULL,
    amount_cents INTEGER NOT NULL,
    charge_id    TEXT    NOT NULL
  );
`;

/** Stand-in for Stripe, PayPal or CMI. Every call to `charge` moves real money. */
export class FakePaymentGateway {
  readonly charges: { orderId: string; amountCents: number }[] = [];

  async charge(orderId: string, amountCents: number): Promise<string> {
    await sleep(10); // network latency: the window where retries pile up
    this.charges.push({ orderId, amountCents });
    return `ch_${this.charges.length}`;
  }
}

export interface ChargeRequest {
  orderId: string;
  amountCents: number;
}
