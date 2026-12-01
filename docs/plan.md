# Build plan (v1)

1. **Scaffold:** `package.json` (Vitest, TypeScript, PGlite), `tsconfig`, `.gitignore`, MIT `LICENSE`, `CONTRIBUTING.md`, a GitHub Actions CI workflow (typecheck + tests on Node 22), and the Claude Code plugin + marketplace manifests in `.claude-plugin/`.
2. **Shared test helper:** `examples/_shared/` with a fresh in-memory PostgreSQL per test and a small `sleep()`.
3. **Examples:** one folder per failure skill, each with `broken.ts`, `fixed.ts`, a test file and a short README:
   - idempotency: two retries of the same payment, then 2 charges (broken) vs 1 (fixed, including concurrent retries)
   - money-and-numbers: float totals and lost cents (broken) vs exact cents (fixed)
   - concurrency-and-transactions: the last item sold twice (broken) vs exactly once (fixed)
   - safe-migrations: a rename breaks v1 mid-deploy (broken) vs every phase of expand/contract keeping all live versions working (fixed)
   - external-calls: a hung upstream hangs the caller (broken) vs timeout + bounded retries with jitter (fixed)
   - data-modeling-review: duplicate, negative and orphan data accepted (broken) vs rejected by constraints (fixed)
4. **Skills:** `skills/<name>/SKILL.md` with trigger-rich descriptions, a failure story, a checklist, fix patterns, a "prove it with a test" section and red flags.
5. **README:** hook, demo output, install (Claude Code, other agents), skill table, how the proof works, roadmap (v1.1 benchmark), credit, licence.
6. **Verify:** `npm run typecheck && npm test` green locally.
7. **Publish:** create the public repo, push, add topics, confirm CI is green, tag `v0.1.0` with release notes.
8. **Launch (owner):** pin the repo, post on LinkedIn, Show HN (Tuesday to Thursday), r/ClaudeAI, r/ChatGPTCoding, r/programming.
