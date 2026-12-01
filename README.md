<div align="center">

# survive-production

### Your coding agent writes code that works.<br>These skills make it **survive production**.

Agent skills for **Claude Code, Codex, Cursor** and any agent that supports `SKILL.md`. They catch the bugs that pass every happy-path test and then blow up under real traffic: double charges, overselling, float money, deploys that break the running app, hung API calls and bad data.

**Every skill comes with a runnable proof:** a broken example, a test that reproduces the bug, and the fix.

[![CI](https://github.com/iBlackFoxprod/survive-production/actions/workflows/ci.yml/badge.svg)](https://github.com/iBlackFoxprod/survive-production/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Skills](https://img.shields.io/badge/skills-7-8A2BE2)
![Works with](https://img.shields.io/badge/works%20with-Claude%20Code%20·%20Codex%20·%20Cursor-black)

</div>

---

## The problem

Ask an agent for a checkout endpoint and you get one that works when you click "Pay" once. Real users don't click once:

```text
 ✓ BROKEN: a client retry charges the customer twice                  💸 998.00 for a 499.00 order
 ✓ BROKEN: two simultaneous buyers both get the last sneaker           🧨 sold 2, had 1
 ✓ BROKEN: three items at 0.10 with 20% tax is not 0.36               🧾 0.36000000000000004
 ✓ BROKEN: a direct rename breaks the v1 servers still running         🔥 outage mid-deploy
 ✓ BROKEN: when the upstream hangs, the caller hangs with it           ⏳ forever
 ✓ BROKEN: the database silently accepts every kind of bad data        🗑️ duplicate users, orphan orders

 ✓ FIXED: overlapping requests with the same key charge exactly once
 ✓ FIXED: holds under a burst of 20 concurrent buyers
 ✓ FIXED: expand/contract keeps every live version working at every step
 ...
 Tests  29 passed (29)
```

That's real output from `npm test` in this repo. Every **BROKEN** line is a test that proves the bug happens, and every **FIXED** line proves the pattern the skill teaches prevents it.

## Install

### Claude Code (plugin)
```text
/plugin marketplace add iBlackFoxprod/survive-production
/plugin install survive-production@survive-production
```

### Any agent that supports skills (Claude Code, Codex, Cursor and others)
Copy the folders in [`skills/`](skills/) into your agent's skills directory:

```bash
git clone https://github.com/iBlackFoxprod/survive-production.git
cp -r survive-production/skills/* ~/.claude/skills/   # Claude Code (personal)
# or into .claude/skills/ inside a project to share it with your team
# other agents: copy into the skills folder your agent reads from
```

The skills trigger on their own when the agent works on payments, orders, migrations, API clients or schemas. You can also call them directly:

> *"Run the production-readiness-review on this PR."*
> *"Check this checkout flow with the idempotency skill."*

## The skills

| Skill | Catches | Proof |
|---|---|---|
| [**idempotency**](skills/idempotency/SKILL.md) | Retries, double-clicks and duplicate webhooks that charge, email or create twice | [example](examples/idempotency/) |
| [**money-and-numbers**](skills/money-and-numbers/SKILL.md) | Float drift, lost cents, inconsistent tax rounding, LLMs doing arithmetic | [example](examples/money-and-numbers/) |
| [**concurrency-and-transactions**](skills/concurrency-and-transactions/SKILL.md) | Overselling, lost updates, double-booking, half-finished writes | [example](examples/concurrency-and-transactions/) |
| [**safe-migrations**](skills/safe-migrations/SKILL.md) | Schema changes that break the running app during a deploy, locking big tables | [example](examples/safe-migrations/) |
| [**external-calls**](skills/external-calls/SKILL.md) | No timeouts, retry storms, retrying non-idempotent calls, one slow API taking you down | [example](examples/external-calls/) |
| [**data-modeling-review**](skills/data-modeling-review/SKILL.md) | Schemas that accept duplicates, negatives, orphans and typos | [example](examples/data-modeling-review/) |
| [**production-readiness-review**](skills/production-readiness-review/SKILL.md) | Runs all of the above on a diff and reports findings, fixes and tests | (umbrella skill) |

Each skill is built the same way, so it's useful to people too, not just agents:
- **The failure:** what breaks, and why tests on a laptop miss it
- **Checklist:** concrete, checkable rules, never "consider scalability"
- **Fix pattern:** the smallest correct code or SQL
- **Prove it with a test:** how to reproduce the bug before fixing it
- **Red flags in a diff:** what to look for in code review

## Run the proofs yourself

No Docker, database server or API keys needed. The examples use a real PostgreSQL that runs in-process ([PGlite](https://github.com/electric-sql/pglite)).

```bash
git clone https://github.com/iBlackFoxprod/survive-production.git
cd survive-production
npm install
npm test
```

Each example folder has a `broken.ts` (what agents typically write), a `fixed.ts` (what the skill teaches) and a test file that runs both.

## Example: what the review looks like

```text
## Production readiness: checkout
Verdict: ship after fixes

1. [HIGH] Double charge on retry: api/checkout.ts:42
   What happens: client retries after a timeout and the card is charged again.
   Fix: claim an idempotency key with INSERT ... ON CONFLICT before charging.
   Test: call twice with the same key, assert the gateway was called once.

2. [HIGH] Last item can be sold twice: services/stock.ts:17
   What happens: read-then-write race on stock under concurrent checkouts.
   Fix: UPDATE ... SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING.
   Test: 2 concurrent buys of the last item, assert exactly 1 order.
```

## Roadmap
- **v1.1: benchmark.** The same tasks given to Claude Code and Codex with and without these skills, scored by the tests in this repo.
- More skills: `observability`, `auth-and-access-control`, `background-jobs-and-queues`, `caching-and-invalidation`.
- Examples in Python (FastAPI + SQLAlchemy) and Java (Spring Boot).

Ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credit
The way of thinking behind this pack owes a lot to Martin Kleppmann's [*Designing Data-Intensive Applications*](https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/) (O'Reilly), which I'd recommend to anyone building systems that hold real data. Everything here is written from scratch. No text from the book is reproduced.

## Author
Built by **[Ali Bouzid](https://github.com/iBlackFoxprod)**, a software engineer working on applied AI and full-stack systems. · [LinkedIn](https://www.linkedin.com/in/alibouzid/) · [Portfolio](https://alibouzid.is-a.dev)

If this saved you from a 3am incident, a ⭐ helps other people find it.

## License
[MIT](LICENSE)
