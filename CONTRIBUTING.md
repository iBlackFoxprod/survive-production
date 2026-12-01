# Contributing

Thanks for helping make agent-written code more production-safe.

## The bar for a skill
A skill belongs here if it prevents a **specific failure** that:
1. passes normal happy-path testing,
2. shows up under real conditions (retries, concurrency, deploys, slow dependencies, bad input), and
3. can be **reproduced in a test**.

Generic advice ("write clean code", "think about scalability") doesn't meet the bar.

## Adding or changing a skill
- `skills/<name>/SKILL.md` follows the existing structure: **The failure**, **Checklist**, **Fix pattern**, **Prove it with a test**, **Red flags in a diff**.
- The `description` in the frontmatter says *when* the skill applies, with the words a developer would actually use, because that's what triggers it.
- Every checklist item must be checkable by reading code. If you can't point at a line that violates it, rewrite it.

## Adding an example
`examples/<name>/` contains:
- `broken.ts`: realistic code an agent would plausibly write
- `fixed.ts`: the pattern the skill teaches
- `<name>.test.ts`: `BROKEN:` tests that **assert the bug happens** and `FIXED:` tests that assert it doesn't

Examples must run with `npm test` alone: no Docker, no network beyond `127.0.0.1`, and no API keys. Use `freshDb()` from `examples/_shared/db.ts` for PostgreSQL.

## Before opening a PR
```bash
npm run typecheck
npm test
```

## Writing
Write in your own words. Don't paste text from books, blog posts or docs. Link to them instead.
