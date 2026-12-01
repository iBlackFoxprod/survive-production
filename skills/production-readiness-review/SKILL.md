---
name: production-readiness-review
description: Review a diff, pull request or feature for the failures that only show up in production (retries, concurrency, money maths, migrations, slow dependencies, bad data, missing observability) before it ships. Use when asked "is this ready to ship?", "review this PR", "what could go wrong in production?", before merging backend changes, or after implementing a feature that touches payments, orders, data or external services.
---

# Production readiness review

Run this after a feature is implemented and before it merges. The goal is not style. It is to find the specific ways this change will misbehave under real traffic, and to give a concrete fix for each.

## How to run the review
1. **Map the change.** List every entry point (endpoints, jobs, webhooks, consumers), every write to shared state, every outbound call, and every schema change in the diff.
2. **Walk the lenses below.** For each one, either name a concrete problem with file:line, or skip it if it doesn't apply. Don't pad the review.
3. **Ask "what happens if…"** for each entry point: it runs twice, it runs twice at the same moment, it crashes halfway, the dependency is slow, and the deploy is half done.
4. **Report** using the format at the end, highest risk first.

## Lenses (each links to a deeper skill)
| Lens | Question | Skill |
|---|---|---|
| Retries and duplicates | Is every side effect safe to run twice? | `idempotency` |
| Concurrency | Is there a read → decide → write on shared data? Are multi-step writes in one transaction? | `concurrency-and-transactions` |
| Money and numbers | Are amounts integers or decimals, rounding explicit, currency carried? | `money-and-numbers` |
| Schema changes | Does the migration keep the running version working? Big-table locks? | `safe-migrations` |
| Dependencies | Timeouts on every call? Retries safe and bounded? A degraded mode? | `external-calls` |
| Data model | Do constraints make bad data impossible? | `data-modeling-review` |
| Failure visibility | If this breaks at 3am, will anyone know, and can they tell why? | (below) |
| Limits | What happens with 10× the data, a huge payload, or an abusive client? | (below) |
| Security basics | Authorisation checked server-side on every object? Secrets out of code and logs? | (below) |

### Failure visibility
- Errors are logged with context (IDs, dependency, inputs minus secrets), not swallowed by an empty `catch`.
- Business-critical failures (payment failed, webhook rejected) raise an alert or a metric, not just a log line.
- Long-running or background work reports progress and failure somewhere a human will see it.

### Limits
- Lists are paginated, uploads have size limits, and queries are bounded (no unbounded `SELECT *`).
- N+1 queries in loops are flagged.
- Public endpoints that send email or SMS or cost money are rate-limited.

### Security basics
- Every object access checks ownership (`WHERE id = $1 AND owner_id = $user`), not just "is logged in".
- No secrets in code, config committed to the repo, client bundles, or logs.
- User input never reaches SQL, shell or HTML unescaped.

## Report format
```
## Production readiness: <feature>
Verdict: ship | ship after fixes | not ready

1. [HIGH] Double charge on retry: api/checkout.ts:42
   What happens: client retry after timeout charges again.
   Fix: idempotency key claimed with INSERT ... ON CONFLICT (see idempotency skill).
   Test: call twice with same key, assert gateway called once.
2. [MED] ...
```
Every finding has **what happens**, **a fix** and **a test that would catch it**. If nothing is wrong in a lens, leave it out of the report.
