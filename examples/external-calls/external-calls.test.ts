import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import * as broken from "./broken.js";
import * as fixed from "./fixed.js";

type Behaviour = "hang" | "ok" | "error";

let server: Server | undefined;

/** A fake upstream API whose behaviour we script per request. */
async function upstream(script: Behaviour[]) {
  let calls = 0;
  server = createServer((_req, res) => {
    const behaviour = script[Math.min(calls, script.length - 1)];
    calls++;
    if (behaviour === "hang") return; // never answers
    if (behaviour === "error") return res.writeHead(503).end();
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ rate: 10.87 }));
  });
  await new Promise<void>((r) => server!.listen(0, "127.0.0.1", r));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, calls: () => calls };
}

afterEach(async () => {
  const s = server;
  server = undefined;
  if (!s) return;
  s.closeAllConnections();
  await new Promise((r) => s.close(r));
});

const fast: fixed.CallPolicy = { timeoutMs: 150, maxAttempts: 3, baseDelayMs: 20, maxDelayMs: 100, random: () => 0.5 };

const settledWithin = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p.then(() => true, () => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);

describe("external-calls: a slow or flaky third-party API", () => {
  it("BROKEN: when the upstream hangs, the caller hangs with it", async () => {
    const api = await upstream(["hang"]);

    const call = broken.getExchangeRate(api.url);
    call.catch(() => {}); // it only fails when we tear the server down

    expect(await settledWithin(call, 1_000)).toBe(false); // ⏳ still waiting after 1s, and would be after 1h
  });

  it("FIXED: a hung upstream fails fast with a clear error, within the retry budget", async () => {
    const api = await upstream(["hang"]);
    const started = Date.now();

    await expect(fixed.getExchangeRate(api.url, fast)).rejects.toThrow(/unavailable after 3 attempts/);

    expect(Date.now() - started).toBeLessThan(1_000);
    expect(api.calls()).toBe(3);
  });

  it("FIXED: transient 503s are retried with backoff until the upstream recovers", async () => {
    const api = await upstream(["error", "error", "ok"]);

    await expect(fixed.getExchangeRate(api.url, fast)).resolves.toBe(10.87);
    expect(api.calls()).toBe(3);
  });

  it("FIXED: retries stop at the budget instead of hammering a failing service", async () => {
    const api = await upstream(["error"]);

    await expect(fixed.getExchangeRate(api.url, fast)).rejects.toThrow(/unavailable/);
    expect(api.calls()).toBe(3);
  });

  it("FIXED: backoff grows exponentially and is capped, with jitter", () => {
    const p = { ...fixed.defaultPolicy, random: () => 0.999 };
    const delays = [1, 2, 3, 4, 5].map((a) => fixed.backoffDelay(a, p));

    expect(delays).toEqual([199, 399, 799, 1_598, 1_998]);
  });
});
