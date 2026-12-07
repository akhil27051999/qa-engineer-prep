# CI/CD for QA: Cheatsheet

> One page of Playwright CLI flags, GitHub Actions snippets, Docker commands and gate/flake checklists for owning CI test stages. Mostly `[2-4]`; the policy checklists are `[4-5]`.

Versions checked: Playwright 1.65.2; `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, `actions/download-artifact@v8`. Check release pages before copying.

## Playwright CLI for CI

| Task | Command |
|---|---|
| Install browsers + Linux libs | `npx playwright install --with-deps chromium` |
| Run one shard | `npx playwright test --shard=2/4` |
| Merge shard blobs | `npx playwright merge-reports --reporter html ./all-blob-reports` |
| Only tagged tests | `npx playwright test --grep @smoke` |
| Exclude a tag | `npx playwright test --grep-invert @quarantine` |
| List without running | `npx playwright test --list` |
| Files changed vs a ref (+ importers) | `npx playwright test --only-changed=origin/main` (needs `fetch-depth: 0`) |
| Re-run last failures (local) | `npx playwright test --last-failed` |
| Hunt a flake | `npx playwright test --repeat-each=20 -g "<title>"` |
| Fail on any flaky test | `npx playwright test --fail-on-flaky-tests` |
| Stop after N failures | `npx playwright test --max-failures=10` |
| Override retries / workers | `--retries=2`, `--workers=1` |
| JSON report to a file | `PLAYWRIGHT_JSON_OUTPUT_NAME=results.json npx playwright test --reporter=json` |
| JUnit report | `PLAYWRIGHT_JUNIT_OUTPUT_NAME=results.xml npx playwright test --reporter=junit` |
| Open a report / trace | `npx playwright show-report` · `npx playwright show-trace trace.zip` |

## Config lines that matter in CI

```typescript
fullyParallel: true,                       // shard by test, not by file
forbidOnly: !!process.env.CI,              // test.only fails CI
retries: process.env.CI ? 2 : 0,           // pass on retry = "flaky"
workers: process.env.CI ? 1 : undefined,   // scale with shards, not workers
globalTimeout: 30 * 60 * 1000,             // finish with a report before the job is killed
reporter: process.env.CI ? [['blob'], ['github']] : [['html', { open: 'never' }]],
use: { trace: 'on-first-retry', screenshot: 'only-on-failure', video: 'retain-on-failure',
       timezoneId: 'UTC', locale: 'en-US', baseURL: process.env.BASE_URL },
```

## GitHub Actions snippets

```yaml
on:
  pull_request:
    paths: ['src/**', 'tests/**', 'package-lock.json']   # run only when relevant files change
  schedule:
    - cron: '0 2 * * *'                                    # nightly at 02:00 UTC
  workflow_dispatch:                                       # manual "Run workflow" button

concurrency:
  group: e2e-${{ github.ref }}
  cancel-in-progress: true                                 # drop superseded runs

permissions:
  contents: read                                           # least privilege

jobs:
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    strategy:
      fail-fast: false
      matrix:
        shardIndex: [1, 2, 3, 4]
        shardTotal: [4]
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0                                   # needed for --only-changed
      - uses: actions/setup-node@v7
        with:
          node-version: lts/*
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - name: Wait for the app
        run: for i in $(seq 1 30); do curl -sf "$BASE_URL/health" && break; sleep 5; done
        env:
          BASE_URL: ${{ vars.PREVIEW_BASE_URL }}
      - run: npx playwright test --shard=${{ matrix.shardIndex }}/${{ matrix.shardTotal }} --grep-invert @quarantine
        env:
          BASE_URL: ${{ vars.PREVIEW_BASE_URL }}
          TEST_USER_PASSWORD: ${{ secrets.TEST_USER_PASSWORD }}
      - if: ${{ !cancelled() }}
        uses: actions/upload-artifact@v7
        with:
          name: blob-report-${{ matrix.shardIndex }}
          path: blob-report
          retention-days: 1
          if-no-files-found: error
```

| Need | Snippet |
|---|---|
| Run step even after failure (not on cancel) | `if: ${{ !cancelled() }}` |
| Run step only for same-repo PRs (secrets present) | `if: github.event.pull_request.head.repo.full_name == github.repository` |
| Non-blocking job (quarantine) | `continue-on-error: true` on the job |
| Run whole job in Playwright image | `container: { image: mcr.microsoft.com/playwright:v1.65.2-noble, options: --user 1001 }` |
| Download all shard blobs into one folder | `actions/download-artifact@v8` with `pattern: blob-report-*`, `merge-multiple: true`, `path: all-blob-reports` |
| Unique report name per re-run | `name: html-report--attempt-${{ github.run_attempt }}` |

All YAML blocks in this folder were checked to parse; none were executed on GitHub.

## GitHub CLI for debugging runs

| Task | Command |
|---|---|
| Recent runs of a workflow | `gh run list --workflow e2e.yml --limit 10` |
| Jobs, durations, artifacts | `gh run view <run-id>` |
| Only failed steps' logs | `gh run view <run-id> --log-failed` |
| Download an artifact | `gh run download <run-id> -n <artifact-name>` |
| Re-run failed jobs only | `gh run rerun <run-id> --failed` |
| Watch a run live | `gh run watch <run-id>` |

## Docker

```bash
# Run tests in the official image (version must match @playwright/test)
docker run --rm --ipc=host --init -v "$PWD":/app -w /app \
  mcr.microsoft.com/playwright:v1.65.2-noble bash -c "npm ci && npx playwright test"

# Reach an app on the host from inside a container
docker run --rm --add-host=host.docker.internal:host-gateway -e BASE_URL=http://host.docker.internal:3000 <image>

# Who is using a port on the host
lsof -nP -iTCP:3000 -sTCP:LISTEN
```

`--ipc=host`: Chromium shared memory. `--init`: no zombie processes. Never use `latest` for the Playwright image.

## Checklist: what blocks a merge

- [ ] Build, lint, type check
- [ ] Unit, component, API and contract tests
- [ ] Focused e2e (critical journeys), sharded, quarantine excluded
- [ ] Security findings above agreed severity
- [ ] Optional: coverage on changed lines, k6 smoke, Lighthouse budget
- [ ] Not blocking: full cross-browser regression, long perf tests, quarantined tests, visual diffs awaiting approval
- [ ] Every blocking check is fast (inside the PR time budget) and trusted (low re-run rate)
- [ ] Override rule written down, overrides logged

## Checklist: flaky test policy

- [ ] Retries on in CI; flaky count visible in every report
- [ ] Threshold to quarantine (flakes per week on `main`/nightly)
- [ ] `@quarantine` tag + ticket + owner + due date
- [ ] PR gate: `--grep-invert @quarantine`; separate non-blocking job: `--grep @quarantine`
- [ ] Leave quarantine only after a clean `--repeat-each` run
- [ ] Weekly: flaky rate, quarantine size and age; cap on list size

## Checklist: "passes locally, fails in CI"

- [ ] Read `--log-failed`, open the CI HTML report and trace
- [ ] Re-run locally with `CI=1`, `--workers=1`, in the CI Docker image
- [ ] Data: does the test create its own data? Unique values per worker?
- [ ] Environment: `BASE_URL`, flags, secrets present (check presence, never print)
- [ ] Clock and locale: `TZ`, `timezoneId`, `locale`
- [ ] Timing: any `waitForTimeout` or fixed sleeps?
- [ ] Resources: workers vs runner cores and memory; `--ipc=host` in Docker

## Release day

- [ ] One tagged build, same artifact in every environment
- [ ] Regression on that build: failures explained, flaky and quarantined areas listed as risks
- [ ] `@smoke` suite ready for post-deploy, version check against `/health` or `/version`
- [ ] Rollback criteria agreed (error rate, p95, key business metric) and owner named
- [ ] Canary or flag rollout plan; synthetic monitoring on
