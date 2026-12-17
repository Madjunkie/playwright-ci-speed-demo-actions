# Playwright CI Speed Demo

A minimal Playwright + TypeScript project that compares a baseline GitHub Actions pipeline (**Slow CI**) with an optimized pipeline (**Fast CI**) using npm caching, Playwright browser caching, and 4-way test sharding.

## Slow CI vs Fast CI

| Aspect | 1 - Slow Baseline Pipeline | 2 - Fast Optimized Pipeline |
| --- | --- | --- |
| Jobs | 1 job | 4 jobs (matrix shards 1-4) |
| npm cache | none | `actions/setup-node@v4` with `cache: npm` |
| Playwright browser cache | none | `actions/cache@v4` for `~/.cache/ms-playwright` |
| Browser install (cache miss) | `npx playwright install --with-deps` (all browsers + deps) | `npx playwright install --with-deps` (all browsers + deps) |
| Browser install (cache hit) | n/a | `npx playwright install-deps` (system deps only) |
| Test execution | `npx playwright test` (all 8 tests in one job) | `npx playwright test --shard=i/4` (2 tests per shard) |
| fail-fast | n/a | `false` (all shards report even if one fails) |

## Workflows

Both workflows live in `.github/workflows/` and run on manual `workflow_dispatch`:

- `slow-ci.yml` — **1 - Slow Baseline Pipeline**: installs Node 20 without caching, runs `npm ci`, installs all Playwright browsers with system dependencies on every run, and runs the full suite in a single job.
- `fast-ci.yml` — **2 - Fast Optimized Pipeline**: caches npm dependencies, caches the Playwright browser download keyed on `package-lock.json`, installs only missing pieces, and splits the suite across 4 shards.

Playwright uses the `list` reporter plus an HTML reporter (`html`, `open: 'never'`), with `trace: 'off'`. Each workflow uploads `playwright-report/` and `test-results/` as artifacts via `actions/upload-artifact@v4` (`if: always()`, 7-day retention); the fast pipeline names artifacts per shard (`playwright-report-shard-1` … `playwright-report-shard-4`) so they don't collide.

## Tests

`tests/demo-ui.spec.ts` contains 8 fast UI tests against an inline HTML page loaded with `page.setContent()` (no external site or network). Small JS handlers for the counter, login form, checkbox, and todo list are attached in `beforeEach` via `page.evaluate()`.

1. heading is visible
2. product list has 3 items
3. click counter increments
4. fills the login form
5. form submit shows message
6. toggles the checkbox
7. selects a colour option
8. adds a todo item

## Run locally

```bash
npm install
npx playwright install chromium
npm test
```

Check shard distribution (2 tests per shard):

```bash
npx playwright test --list --shard=1/4
npx playwright test --list --shard=2/4
npx playwright test --list --shard=3/4
npx playwright test --list --shard=4/4
```

## Measured results

_To be filled in after the GitHub Actions runs complete._
