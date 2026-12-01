# survive-production: design

## Intent
Coding agents (Claude Code, Codex, Cursor and others) write code that works on the happy path. The bugs that hurt in production show up on the bad day instead: a retried request, two users at once, a deploy mid-traffic, a slow third-party API. This repo is a pack of agent skills that make the agent catch and prevent those failures before they ship.

Audience: developers who ship real apps with agents, especially freelancers and small teams with no senior engineer reviewing every change.

## Goals
- 7 skills in the open `SKILL.md` format, usable in any agent that supports skills.
- Each skill names a concrete failure, gives a checklist, shows the fix pattern and says how to prove it with a test.
- Proof: every failure skill has a runnable **broken → fixed** example with tests that reproduce the bug and show the fix.
- One-command install for Claude Code (plugin marketplace), plus manual install for other agents.
- `npm test` runs every example with zero infrastructure: an in-process PostgreSQL via PGlite, so no Docker is needed.

## Non-goals
- General code style, UI or framework tutorials.
- Covering every distributed-systems topic. v1 focuses on the failures small teams actually hit.
- Copying text from any book. Ideas are credited and everything is written in our own words.

## Anti-goals (fails even if it "works")
- Vague advice ("consider scalability"). Every rule must be checkable.
- Examples that need Docker, cloud accounts or API keys to run.
- Claims in the README that the examples don't prove.

## Approaches considered
1. **Skills only:** fastest, but no proof and indistinguishable from dozens of skill repos.
2. **Skills + broken→fixed examples with tests** (chosen): proof built in, the README demos itself, real engineering signal. About twice the work of option 1.
3. **Option 2 + an automated agent benchmark** (with vs without skills): the most viral, but costs API money and results vary between runs. Planned for v1.1.

## Decisions
- Examples in **TypeScript + PostgreSQL** (via `@electric-sql/pglite`), tested with **Vitest**.
- Broken examples have tests that **assert the bug happens**, so CI stays green and the bug is documented as executable fact.
- Published under the author's personal GitHub account. It can be transferred to an organisation later.
- MIT licence.

## Skills (v1)
| Skill | Failure it prevents | Example |
|---|---|---|
| idempotency | retries and double-clicks charge or create twice | payment endpoint with idempotency keys |
| money-and-numbers | float drift, lost cents, wrong tax | cents, tax in basis points, fair splitting |
| concurrency-and-transactions | overselling, lost updates | last item in stock bought twice |
| safe-migrations | deploy breaks running app versions | column rename via expand/contract |
| external-calls | hung requests, retry storms | timeouts, backoff with jitter, retry budget |
| data-modeling-review | bad data that the database happily accepts | constraints: unique, check, FK, not null |
| production-readiness-review | umbrella review of a diff or feature | checklist only, no example |

## Credit
The thinking is shaped by Martin Kleppmann's *Designing Data-Intensive Applications* (O'Reilly). The README credits it and links to the official publisher page.
