export interface CallPolicy {
  timeoutMs: number; // per attempt
  maxAttempts: number; // total, including the first
  baseDelayMs: number; // backoff starts here and doubles
  maxDelayMs: number;
  random?: () => number; // injectable for tests
}

export const defaultPolicy: CallPolicy = { timeoutMs: 2_000, maxAttempts: 3, baseDelayMs: 200, maxDelayMs: 2_000 };

class RetryableError extends Error {}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Full jitter: spreads retries out so a recovering service is not hit by a synchronized wave. */
export function backoffDelay(attempt: number, p: CallPolicy): number {
  const ceiling = Math.min(p.maxDelayMs, p.baseDelayMs * 2 ** (attempt - 1));
  return Math.floor((p.random ?? Math.random)() * ceiling);
}

/**
 * Timeout on every attempt, retry only what is safe to retry (this is a GET:
 * idempotent), back off with jitter, and give up after a fixed budget so the
 * caller gets a fast, clear failure instead of a hang.
 */
export async function getExchangeRate(baseUrl: string, policy: CallPolicy = defaultPolicy): Promise<number> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= policy.maxAttempts; attempt++) {
    try {
      const res = await fetch(`${baseUrl}/rate`, { signal: AbortSignal.timeout(policy.timeoutMs) });
      if (res.status >= 500 || res.status === 429) throw new RetryableError(`upstream ${res.status}`);
      if (!res.ok) throw new Error(`rate API rejected the request: ${res.status}`); // 4xx: retrying won't help
      const body = (await res.json()) as { rate: number };
      return body.rate;
    } catch (err) {
      lastError = err;
      const retryable = err instanceof RetryableError || (err instanceof Error && err.name === "TimeoutError");
      if (!retryable || attempt === policy.maxAttempts) break;
      await sleep(backoffDelay(attempt, policy));
    }
  }

  throw new Error(`rate API unavailable after ${policy.maxAttempts} attempts`, { cause: lastError });
}
