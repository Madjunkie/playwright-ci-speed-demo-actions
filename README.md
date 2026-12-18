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
| Test execution | `npx playwright test` (all 84 browser/test combinations in one job) | `npx playwright test --shard=i/4` (84 combinations split across 4 shards, 21 per shard) |
| fail-fast | n/a | `false` (all shards report even if one fails) |

## Workflows

Both workflows live in `.github/workflows/` and run on every push to `main` and on manual `workflow_dispatch`:

- `slow-ci.yml` — **1 - Slow Baseline Pipeline**: installs Node 20 without caching, runs `npm ci`, installs all Playwright browsers with system dependencies on every run, and runs the full suite in a single job.
- `fast-ci.yml` — **2 - Fast Optimized Pipeline**: caches npm dependencies, caches the Playwright browser download keyed on `package-lock.json`, installs only missing pieces, and splits the suite across 4 shards.

Playwright uses the `list` reporter plus an HTML reporter (`html`, `open: 'never'`), with `trace: 'off'`. Each workflow uploads `playwright-report/` and `test-results/` as artifacts via `actions/upload-artifact@v4` (`if: always()`, 7-day retention); the fast pipeline names artifacts per shard (`playwright-report-shard-1` … `playwright-report-shard-4`) so they don't collide.

## Tests

`tests/demo-ui.spec.ts` contains 8 fast UI tests against an inline HTML page loaded with `page.setContent()` (no external site or network). Small JS handlers for the counter, login form, checkbox, and todo list are attached in `beforeEach` via `page.evaluate()`.

`tests/workload.spec.ts` adds 20 heavier tests, each performing 30 repeated click-and-assert UI interactions, to give the suite enough execution time for sharding to show a measurable difference. The Playwright config defines `edge` (channel `msedge`), `firefox`, and `chrome` (channel `chrome`) projects with `fullyParallel: true`, so every test runs in all three browsers (28 tests × 3 browsers = 84 browser/test combinations total).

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

Check shard distribution (21 browser/test combinations per shard):

```bash
npx playwright test --list --shard=1/4
npx playwright test --list --shard=2/4
npx playwright test --list --shard=3/4
npx playwright test --list --shard=4/4
```

## Measured results

All runs were on GitHub-hosted `ubuntu-latest` runners on 2026-12-17. Runs #1-#3 used the original single-Chromium config (8 tests); run #4 used the three-browser config (24 browser/test combinations).

| Run | Config | Workflow | Total run | Longest job | Setup bottleneck | Test execution |
| --- | --- | --- | --- | --- | --- | --- |
| #1 | Chromium, 8 tests | Slow ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50072502174)) | 67s | 59s | 45s `playwright install --with-deps` | 2s |
| #2 | Chromium, 8 tests | Slow ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50073280135)) | 78s | 66s | 53s `playwright install --with-deps` | 4s |
| #1 | Chromium, 8 tests | Fast, cold cache ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50072913316)) | 88s | 84s (shard 1) | 41-67s `playwright install --with-deps` per shard | 2-3s |
| #2 | Chromium, 8 tests | Fast, warm cache ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50080217875)) | 65s | 60s (shard 2) | 5-9s cache restore + 28s `install-deps` per shard | 2-4s |
| #4 | Chromium + Firefox + WebKit, 24 tests | Slow ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50084085337)) | 200s | 195s | 169s `playwright install --with-deps` | 17s (all 24 in one job) |
| #4 | Chromium + Firefox + WebKit, 24 tests | Fast, warm cache ([run](https://github.com/Madjunkie/playwright-ci-speed-demo-actions/actions/runs/50084085759)) | 80s | 77s (shard 1) | 3-7s cache restore + 31-53s `install-deps` per shard | 3-9s per shard (6 combinations each) |

Observations:

- On the push-triggered three-browser run, fast took 80s versus slow's 200s (~2.5× faster). All three cached browsers were restored and the 24 browser/test combinations were split across 4 shards (6 each), cutting test execution from 17s in one job to 3-9s per shard.
- The slow run's 169s browser download was much slower than the 45-53s seen earlier (runner network variance). With a ~50s download slow would land around 75-90s, so fast's margin depends on download speed and on the 31-53s each shard still spends in `npx playwright install-deps`.
- The first fast run was cold-cache: all 4 shards missed the cache before any had saved it and each downloaded all browsers (41-67s), making it 88s versus slow's 67-78s.
- npm caching saves ~0s because `npm ci` takes under a second.

## Author

Madhukaran Reddy Turpu — [github.com/Madjunkie](https://github.com/Madjunkie)
