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
| Test execution | `npx playwright test` (all 24 browser/test combinations in one job) | `npx playwright test --shard=i/4` (24 combinations split across 4 shards, 6 per shard) |
| fail-fast | n/a | `false` (all shards report even if one fails) |

## Workflows

Both workflows live in `.github/workflows/` and run on every push to `main` and on manual `workflow_dispatch`:

- `slow-ci.yml` — **1 - Slow Baseline Pipeline**: installs Node 20 without caching, runs `npm ci`, installs all Playwright browsers with system dependencies on every run, and runs the full suite in a single job.
- `fast-ci.yml` — **2 - Fast Optimized Pipeline**: caches npm dependencies, caches the Playwright browser download keyed on `package-lock.json`, installs only missing pieces, and splits the suite across 4 shards.

Playwright uses the `list` reporter plus an HTML reporter (`html`, `open: 'never'`), with `trace: 'off'`. Each workflow uploads `playwright-report/` and `test-results/` as artifacts via `actions/upload-artifact@v4` (`if: always()`, 7-day retention); the fast pipeline names artifacts per shard (`playwright-report-shard-1` … `playwright-report-shard-4`) so they don't collide.

## Tests

`tests/demo-ui.spec.ts` contains 8 fast UI tests against an inline HTML page loaded with `page.setContent()` (no external site or network). Small JS handlers for the counter, login form, checkbox, and todo list are attached in `beforeEach` via `page.evaluate()`. The Playwright config defines `chromium`, `firefox`, and `webkit` projects, so every test runs in all three browsers (24 browser/test combinations total).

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

Check shard distribution (6 browser/test combinations per shard):

```bash
npx playwright test --list --shard=1/4
npx playwright test --list --shard=2/4
npx playwright test --list --shard=3/4
npx playwright test --list --shard=4/4
```

## Measured results

Manual `workflow_dispatch` runs on GitHub-hosted `ubuntu-latest` runners (2026-12-17):

| Run | Workflow | Total run | Longest job | Setup bottleneck | Test execution |
| --- | --- | --- | --- | --- | --- |
| #1 | Slow baseline ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50072502174)) | 67s | 59s | 45s `playwright install --with-deps` | 2s |
| #2 | Slow baseline ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50073280135)) | 78s | 66s | 53s `playwright install --with-deps` | 4s |
| #1 | Fast optimized, cold cache ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50072913316)) | 88s | 84s (shard 1) | 41-67s `playwright install --with-deps` per shard | 2-3s |
| #2 | Fast optimized, warm cache ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50080217875)) | 65s | 60s (shard 2) | 5-9s cache restore + 28s `install-deps` per shard | 2-4s |

Why the fast pipeline was not faster:

- The 8 tests take only 2-4 seconds, so 4-way sharding saves ~1-2 seconds while every shard repeats checkout, Node setup, npm install, cache restore, `install-deps`, and artifact upload.
- On the first fast run the cache was cold: all 4 shards checked the cache before any had saved it, so every shard downloaded all Playwright browsers (`--with-deps` with no browser filter). Network contention pushed shard 1's browser install to 67s, making the run 88s.
- On the warm run, cache restore (5-9s) plus `npx playwright install-deps` (28s) on each fresh runner still dominated, so fast (65s) only tied slow (67-78s).
- npm caching saves ~0s here because `npm ci` already finishes in under a second.

For this small suite, 4-way sharding adds overhead without meaningful test-time savings. A faster setup would install Chromium only (`npx playwright install --with-deps chromium` / `install-deps chromium`), avoid repeating `install-deps` on cache hits if the runner already has the libraries, and shard only once the test suite is large enough that test execution dominates setup.
