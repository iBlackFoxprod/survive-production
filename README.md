<div align="center">

<img src="assets/hero.png" alt="survive-production: agent skills that make coding agents write code that survives real traffic" width="100%">

<br>

[![CI](https://github.com/iBlackFoxprod/survive-production/actions/workflows/ci.yml/badge.svg)](https://github.com/iBlackFoxprod/survive-production/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/iBlackFoxprod/survive-production?color=3ddc97)](https://github.com/iBlackFoxprod/survive-production/releases)
![Skills](https://img.shields.io/badge/skills-7-8A2BE2)
![Tests](https://img.shields.io/badge/proof-29%20tests-3ddc97)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

**[Install](#-install) · [The skills](#-the-skills) · [See the proof](#-run-the-proof-yourself) · [How it works](#-how-it-works) · [Roadmap](#-roadmap)**

</div>

---

## 💥 The problem

Ask a coding agent for a checkout endpoint and you'll get one that works when you click **Pay** once.

Real users don't click once. Networks retry. Two people buy the last item at the same second. Deploys happen while traffic is live. The payment API takes 40 seconds to answer. **The code that passed every test on your laptop is the code that breaks in production.**

`survive-production` is a pack of skills for **Claude Code, Codex, Cursor** and any agent that reads `SKILL.md`. It teaches the agent to catch those failures before they ship, and it **proves every claim with a runnable test**:

<div align="center">
<img src="assets/demo.png" alt="npm test output: each BROKEN test reproduces a production bug, each FIXED test proves the skill's pattern prevents it" width="92%">
</div>

<sub>That's real output from `npm test` in this repo. Each <b>BROKEN</b> test reproduces a bug in code an agent would plausibly write. Each <b>FIXED</b> test proves the pattern the skill teaches prevents it.</sub>

## ⚡ Install

**Claude Code, as a plugin (recommended)**
```text
/plugin marketplace add iBlackFoxprod/survive-production
/plugin install survive-production@survive-production
```

**Any agent that supports skills (Claude Code, Codex, Cursor and others)**
```bash
git clone https://github.com/iBlackFoxprod/survive-production.git
cp -r survive-production/skills/* ~/.claude/skills/   # Claude Code, all projects
# or copy into .claude/skills/ inside one repo to share it with your team,
# or into whichever skills folder your agent reads from
```

The skills trigger on their own when the agent works on payments, orders, stock, migrations, API clients or schemas. You can also call them directly:

> *"Run the production-readiness-review on this PR."*
> *"Check this checkout flow with the idempotency skill."*

## 🧰 The skills

<div align="center">
<img src="assets/skills.png" alt="The seven skills: idempotency, money-and-numbers, concurrency-and-transactions, safe-migrations, external-calls, data-modeling-review, production-readiness-review" width="100%">
</div>

| Skill | Catches | Proof |
|---|---|---|
| [**idempotency**](skills/idempotency/SKILL.md) | Retries, double-clicks and duplicate webhooks that charge, email or create twice | [example →](examples/idempotency/) |
| [**money-and-numbers**](skills/money-and-numbers/SKILL.md) | Float drift, lost cents, inconsistent tax rounding, LLMs doing arithmetic | [example →](examples/money-and-numbers/) |
| [**concurrency-and-transactions**](skills/concurrency-and-transactions/SKILL.md) | Overselling, lost updates, double-booking, half-finished writes | [example →](examples/concurrency-and-transactions/) |
| [**safe-migrations**](skills/safe-migrations/SKILL.md) | Schema changes that break the running app mid-deploy, locking big tables | [example →](examples/safe-migrations/) |
| [**external-calls**](skills/external-calls/SKILL.md) | No timeouts, retry storms, retrying non-idempotent calls, one slow API taking you down | [example →](examples/external-calls/) |
| [**data-modeling-review**](skills/data-modeling-review/SKILL.md) | Schemas that accept duplicates, negatives, orphans and typos | [example →](examples/data-modeling-review/) |
| [**production-readiness-review**](skills/production-readiness-review/SKILL.md) | Runs every lens on a diff and reports what breaks, the fix and the test | umbrella |

## 🔍 How it works

<div align="center">
<img src="assets/flow.png" alt="Trigger, then check, then prove, then fix" width="100%">
</div>

Every skill follows the same structure, so it's as useful to a person reviewing code as it is to an agent:

| Section | What it gives you |
|---|---|
| **The failure** | What breaks, and why tests on a laptop miss it |
| **Checklist** | Concrete rules you can check by reading code. Never "consider scalability". |
| **Fix pattern** | The smallest correct code or SQL |
| **Prove it with a test** | How to reproduce the bug *before* fixing it |
| **Red flags in a diff** | Exactly what to look for in code review |

## 🧪 Run the proof yourself

No Docker, no database server, no API keys. The examples run against a **real PostgreSQL in-process** via [PGlite](https://github.com/electric-sql/pglite).

```bash
git clone https://github.com/iBlackFoxprod/survive-production.git
cd survive-production
npm install
npm test        # 6 files · 29 tests · ~10s
```

Each `examples/<skill>/` folder has:
- `broken.ts`: what agents typically write
- `fixed.ts`: what the skill teaches
- a test file that runs both side by side

<details>
<summary><b>Example: what a production-readiness review looks like</b></summary>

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

3. [MED] Payment provider call has no timeout: lib/gateway.ts:8
   What happens: a slow provider holds the request and the worker indefinitely.
   Fix: AbortSignal.timeout(5000) + bounded retry only with the idempotency key.
   Test: fake upstream that hangs, assert failure within the budget.
```
</details>

<details>
<summary><b>Why not just tell the agent "write production-ready code"?</b></summary>

Because it can't check against a vague instruction. "Production-ready" means nothing specific, so the agent produces code that *looks* careful. These skills turn it into concrete, checkable rules ("is there a read → decide → write on shared data?"), a named fix, and a test that fails until the fix is in.
</details>

## 🗺️ Roadmap

- [ ] **v1.1: benchmark.** The same tasks given to Claude Code and Codex *with* and *without* these skills, scored by this repo's tests.
- [ ] More skills: `observability`, `auth-and-access-control`, `background-jobs-and-queues`, `caching-and-invalidation`
- [ ] Examples in Python (FastAPI + SQLAlchemy) and Java (Spring Boot)

Ideas, bug reports and PRs are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). If you've been burned by a production bug that agents keep writing, [open an issue](https://github.com/iBlackFoxprod/survive-production/issues/new) and it may become the next skill.

## 🙏 Credit

The way of thinking behind this pack owes a lot to Martin Kleppmann's [*Designing Data-Intensive Applications*](https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/) (O'Reilly), which I'd recommend to anyone building systems that hold real data. Everything here is written from scratch. No text from the book is reproduced.

## 👤 Author

Built by **[Ali Bouzid](https://github.com/iBlackFoxprod)**, a software engineer working on applied AI and full-stack systems.
[LinkedIn](https://www.linkedin.com/in/alibouzid/) · [Portfolio](https://alibouzid.is-a.dev)

<div align="center">

**If this saved you from a 3am incident, a ⭐ helps other developers find it.**

<sub>MIT licensed · [LICENSE](LICENSE)</sub>

</div>
