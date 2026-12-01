---
name: external-calls
description: Make calls to third-party APIs, LLM providers, payment gateways, databases and other services resilient to slowness and failure, with timeouts, safe retries with backoff and jitter, retry budgets, circuit breakers and fallbacks. Use when writing or reviewing fetch/axios/HTTP clients, SDK calls (Stripe, OpenAI, Anthropic, WhatsApp, Twilio), webhooks out, background jobs that call other services, or any code that waits on the network.
---

# External calls: the network will be slow, and sometimes it won't answer

## The failure
Most HTTP clients, including `fetch`, have **no timeout by default**. When a dependency hangs, so does your request handler, holding a connection, a worker and the user. A few hundred stuck requests later your own service stops responding: one slow API takes your whole app down.

The opposite mistake is just as common: **naive retries**. Retrying immediately, forever, from every instance turns a struggling dependency into a dead one (a retry storm). Retrying non-idempotent calls (a payment `POST`) turns one timeout into two charges.

## Checklist
- [ ] **Every** outbound call has a timeout, both a connect and a total time (`AbortSignal.timeout(ms)` for `fetch`). Pick it from the dependency's normal latency, not a guess like 30s.
- [ ] Retries happen **only** for safe cases: idempotent requests (`GET`, or writes carrying an idempotency key) **and** retryable errors (timeouts, connection resets, `429`, `5xx`). Never retry `4xx` validation errors.
- [ ] Backoff is **exponential with jitter** (full jitter: `random(0, min(cap, base·2^attempt))`), and it honours `Retry-After` when present.
- [ ] There is a **budget**: a maximum number of attempts **and** an overall deadline that fits inside the caller's own timeout.
- [ ] Retries happen at **one layer only**. Don't stack SDK retries, client retries and queue retries into 3 × 3 × 3 = 27 attempts.
- [ ] A failing dependency **degrades** the feature, not the app: cached value, default, "try again later", or a queued job.
- [ ] A circuit breaker (or at least fail-fast after repeated failures) protects hot paths from a dependency that is down.
- [ ] Calls carry correlation IDs, and failures are logged with the dependency name, attempt number and latency.
- [ ] LLM calls get the same treatment: timeouts, a retry budget, and a fallback model or message.

## Fix pattern
```ts
for (let attempt = 1; attempt <= maxAttempts; attempt++) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (res.status >= 500 || res.status === 429) throw new Retryable(res.status);
    if (!res.ok) throw new Error(`rejected: ${res.status}`); // don't retry 4xx
    return await res.json();
  } catch (e) {
    if (!isRetryable(e) || attempt === maxAttempts) throw e;
    await sleep(Math.random() * Math.min(cap, base * 2 ** (attempt - 1)));
  }
}
```

## Prove it with a test
Stand up a fake upstream (a local HTTP server) and script its behaviour:
- **hang**: assert the caller fails within its budget, and does not hang.
- **503, 503, 200**: assert success after exactly 3 attempts.
- **always 503**: assert it stops at the budget (count the calls).
- **400**: assert exactly 1 attempt.

Runnable reference: [`examples/external-calls/`](https://github.com/iBlackFoxprod/survive-production/tree/main/examples/external-calls/).

## Red flags in a diff
- `await fetch(url)` with no `signal`, or an SDK client created without a timeout option.
- `retry(5)` around a `POST` with side effects and no idempotency key.
- `while (true) { try … catch { continue } }`.
- Fixed delays (`sleep(1000)`) between retries from many instances: synchronised waves.
- A slow third-party call inside a database transaction or inside a request that has its own short timeout.
