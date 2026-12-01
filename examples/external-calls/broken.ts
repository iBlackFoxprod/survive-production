/**
 * No timeout. When the exchange-rate API hangs, this hangs too, holding a
 * connection, a worker and the user's request until something upstream gives up.
 * Enough of these and the whole service stops answering.
 */
export async function getExchangeRate(baseUrl: string): Promise<number> {
  const res = await fetch(`${baseUrl}/rate`);
  if (!res.ok) throw new Error(`rate API failed: ${res.status}`);
  const body = (await res.json()) as { rate: number };
  return body.rate;
}
