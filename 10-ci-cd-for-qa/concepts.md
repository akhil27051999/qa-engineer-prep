# CI/CD for QA: Concepts

> Where automated tests sit in a delivery pipeline, how to run Playwright fast and reliably in GitHub Actions and Docker, and how to decide what blocks a release. Targets `[2-4]` most (owning CI test stages), with `[0-2]` basics and `[4-5]` policy and strategy.

**CI (continuous integration)** means every change is merged often and checked automatically by a pipeline. **CD (continuous delivery or deployment)** means every change that passes can be released (delivery) or is released automatically (deployment). Tests are what make either one safe. A QA engineer at 2 to 4 years is expected to own the test stages of that pipeline: what runs where, how fast, how reliably, and what happens when it fails.

Examples use the made-up `ShopLite` web shop with a `checkout-api`. Tool versions used when this folder was written and checked: **Playwright 1.65.2**, Docker image `mcr.microsoft.com/playwright:v1.65.2-noble`, GitHub Actions `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, `actions/download-artifact@v8`. Check the releases pages before copying; major versions move.

---

## 1. Where tests sit in a pipeline

```
 developer         pull request (PR)                      main branch                    production
 laptop            ---------------------------------      -------------------------      -----------------
 lint, unit,  -->  PR checks (must pass to merge):   -->  build once, deploy to     -->  deploy (canary or
 a few e2e         - lint, types, unit tests              staging                         all at once)
 (pre-commit)      - API/component tests                  - smoke after deploy            - smoke after deploy
                   - e2e on preview env (sharded)         - full regression (nightly)     - synthetic checks
                   - k6 smoke, Lighthouse budget          - perf load test (nightly)      - monitoring/alerts
                   ~10-15 min target                      - release sign-off              ~minutes, read-only
```

| Stage | Purpose | Speed target | Blocks? |
|---|---|---|---|
| **Pre-commit / local** | Catch silly mistakes before pushing | Seconds | Developer's choice |
| **PR checks** | Stop broken code reaching `main` | Minutes (many teams aim for about 10 to 15) | Yes, required status checks |
| **Smoke after deploy** | Prove *this deployment* works: app up, login, one key journey | 1 to 5 minutes | Yes: failed smoke means roll back |
| **Nightly regression** | Full e2e suite, all browsers, long scenarios | Can be an hour or more | Not a merge gate; triaged next morning |
| **Release testing** | Final checks for a release candidate: regression results, exploratory, sign-off | Hours to days | Yes, for the release |
| **Production checks** | Synthetic monitoring, canary analysis | Continuous | Triggers rollback or alerts |

**Why it matters on a real team.** Each stage trades speed for coverage. If everything runs on every PR, developers wait 90 minutes and start bypassing the pipeline. If too little runs, bugs reach `main` and everyone's branches break. The test pyramid (many fast unit tests, fewer API tests, a small number of e2e tests) is how you keep PR checks fast.

**Common misconceptions.**
- "CI means running all tests on every commit." It means getting the *right* feedback fast; slow suites move to later stages.
- "Smoke tests are a small regression suite." A smoke test answers "is this deployment alive and wired up correctly?", not "does every feature work?".
- "Nightly failures can wait." If nobody triages them each morning, the nightly suite turns permanently red and stops meaning anything.

**What a senior answer adds.** Build once, deploy the same artifact everywhere, and test that artifact. Rebuilding for each environment means the thing you tested is not the thing you shipped. Also: every stage needs an owner and a response rule ("smoke fails, auto-rollback; nightly fails, on-call QA triages by 10:00").

---

## 2. GitHub Actions for Playwright

A workflow is a YAML file in `.github/workflows/`. It has **triggers** (`on:`), **jobs** (run in parallel unless linked with `needs:`), and **steps** inside each job.

The full sharded workflow below is the one checked for this folder (it parses as valid YAML; see [Lab 4](labs.md#lab-4-validate-a-sharded-github-actions-workflow)):

```yaml
name: e2e
on:
  pull_request:
  push:
    branches: [main]

concurrency:                          # cancel older runs of the same PR when a new commit lands
  group: e2e-${{ github.ref }}
  cancel-in-progress: true

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    strategy:
      fail-fast: false                 # let every shard finish so you see all failures
      matrix:
        shardIndex: [1, 2, 3, 4]
        shardTotal: [4]
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: lts/*
          cache: npm                   # caches the npm download cache, keyed on package-lock.json
      - run: npm ci
      - run: npx playwright install --with-deps chromium   # browsers + Linux system libraries
      - run: npx playwright test --shard=${{ matrix.shardIndex }}/${{ matrix.shardTotal }}
        env:
          BASE_URL: ${{ vars.PREVIEW_BASE_URL }}
      - name: Upload blob report
        if: ${{ !cancelled() }}        # upload even when tests failed
        uses: actions/upload-artifact@v7
        with:
          name: blob-report-${{ matrix.shardIndex }}   # names must be unique per run
          path: blob-report
          retention-days: 1

  merge-reports:
    if: ${{ !cancelled() }}
    needs: [test]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: lts/*
          cache: npm
      - run: npm ci
      - uses: actions/download-artifact@v8
        with:
          path: all-blob-reports
          pattern: blob-report-*
          merge-multiple: true
      - run: npx playwright merge-reports --reporter html ./all-blob-reports
      - uses: actions/upload-artifact@v7
        with:
          name: html-report--attempt-${{ github.run_attempt }}
          path: playwright-report
          retention-days: 14
```

The parts that matter:

- **Install browsers.** `npm ci` installs the `@playwright/test` package, not the browsers. `npx playwright install --with-deps chromium` downloads the browser build that matches *that* Playwright version and, on Linux, the system libraries it needs. Install only the browsers you test.
- **Caching.** `setup-node` with `cache: npm` caches npm's download cache. Caching the browser binaries is possible but the Playwright docs **do not recommend it**: restoring the cache takes about as long as downloading, and the Linux system libraries can't be cached anyway. If you do cache them, key the cache on the Playwright version.
- **Artifacts.** Upload the HTML report and traces so anyone can debug a failure without re-running it. `if: ${{ !cancelled() }}` makes the upload run even when tests fail (the default `success()` would skip it exactly when you need it). Since `upload-artifact` v4, artifact names must be unique within a run, which is why each shard adds its index.
- **Traces.** With `trace: 'on-first-retry'` in the config, a trace is recorded only when a test is retried, so passing runs stay cheap. Open it with `npx playwright show-trace trace.zip` or the HTML report.
- **Sharding with merge-reports.** `--shard=2/4` runs the second quarter of the tests. Each shard writes a **blob report** (a zip of raw results), and a final job merges them into one HTML report. Without merging you get four separate reports and nobody reads them.
- **Matrix.** `strategy.matrix` runs a job once per combination: shards, browsers, operating systems or Node versions. Matrix size multiplies cost: 3 browsers × 4 shards = 12 jobs.

The config that goes with it:

```typescript
import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,                 // lets sharding split by test, not only by file
  forbidOnly: isCI,                    // a stray test.only fails the CI run
  retries: isCI ? 2 : 0,               // a pass on retry is reported as "flaky", not hidden
  workers: isCI ? 1 : undefined,       // Playwright docs suggest 1 per CI job; scale out with shards
  globalTimeout: 30 * 60 * 1000,       // stop the run (and still write reports) before the job is killed
  reporter: isCI ? [['blob'], ['github']] : [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    timezoneId: 'UTC',                 // same clock and locale in every environment
    locale: 'en-US',
  },
  projects: [
    { name: 'api', testMatch: /.*\.api\.spec\.ts/ },
    { name: 'chromium', testMatch: /.*\.ui\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
});
```

**Common misconceptions.**
- "Retries fix flaky tests." Retries hide them. Keep retries in CI so one flake does not block a merge, but track every test reported as flaky and fix it.
- "Upload the report only on failure." Then you have nothing to compare when something breaks tomorrow. Upload always, keep it for a short time.
- "`workers: 4` on a 2-core runner makes it faster." It makes tests fight for CPU and memory and causes timeouts. Scale out with shards on more machines.

**What a senior answer adds.** Pin action versions (major tag at least; full commit SHA for strict supply-chain policies), set `timeout-minutes` and `globalTimeout` so hung runs fail with a report, cancel superseded runs with `concurrency`, and set `permissions:` to the minimum the workflow needs.

---

## 3. Running tests in Docker

The official image `mcr.microsoft.com/playwright:v<version>-noble` contains the browsers and every system library they need, on Ubuntu. It does **not** contain your project or the `@playwright/test` package; you still run `npm ci`. The image version **must match** the `@playwright/test` version in `package.json`, or Playwright looks for a browser build that isn't there.

```dockerfile
FROM mcr.microsoft.com/playwright:v1.65.2-noble
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY playwright.config.ts ./
COPY tests ./tests
CMD ["npx", "playwright", "test"]
```

```bash
docker build -t shoplite-e2e .
docker run --rm --ipc=host --init -e CI=1 -e BASE_URL=http://host.docker.internal:3000 \
  --add-host=host.docker.internal:host-gateway shoplite-e2e
```

- `--ipc=host` is recommended for Chromium; without it Chromium can run out of shared memory and crash.
- `--init` avoids zombie processes from the browser.
- The image runs as `root` by default, which disables the Chromium sandbox. That is acceptable for your own trusted e2e tests; for crawling untrusted sites, use the `pwuser` user and the seccomp profile from the docs.
- In GitHub Actions you can run the whole job inside the image with `container: image: mcr.microsoft.com/playwright:v1.65.2-noble` (the Playwright docs add `options: --user 1001`), and then skip `playwright install`.

**Why it matters on a real team.** "Works on my machine" mostly comes from different OS libraries, fonts, browser builds, time zones and locales. The same image on every laptop and runner removes most of that. It also matters for screenshot tests: fonts and rendering differ between macOS and Linux, so snapshots must be generated in the same image CI uses.

**Common misconceptions.**
- "`latest` is fine." A floating tag silently changes your browsers and breaks the version match. Pin the exact version.
- "The image includes Playwright, so I don't need `npm ci`." It includes browsers and libraries only.

---

## 4. Test environments and test data

**Environment types**

| Environment | Lifetime | Good for | Watch out for |
|---|---|---|---|
| Local (Docker Compose) | Your session | Fast feedback, debugging | Differs from cloud setup |
| **Ephemeral / preview** | One per PR, destroyed on merge | e2e on exactly this change, in isolation | Cost, start-up time, seeding |
| Shared staging | Long-lived | Integration with real dependencies, release testing | Other people's data and deploys; "who broke staging?" |
| Production | Forever | Smoke, synthetic monitoring, testing in production | Real users and real money; read-only or flagged tests only |

**Preview environments.** Many platforms can deploy each PR to its own URL. The pipeline waits for the deployment to be healthy (poll `/health`), then runs e2e tests against that URL. Tests read the URL from an environment variable, never from code.

**Test data seeding.**
- Each test creates the data it needs (through the API, which is fast) and uses unique values (`order-${Date.now()}-${workerIndex}`) so parallel tests don't collide.
- Shared reference data (product catalogue, feature config) is loaded once per environment by a seed script or migration.
- Never depend on data created by another test or by a person by hand.
- Clean up what you create, or use environments short-lived enough that it doesn't matter.

**What a senior answer adds.** Environment parity is a spectrum. Decide which differences are acceptable (smaller DB, mocked payment provider) and which are not (different auth flow, different feature flags), and write them down. Push for ephemeral environments when shared staging is the main source of flaky failures.

---

## 5. Quality gates: what should block a merge

A **quality gate** is an automatic pass/fail rule in the pipeline. In GitHub, it becomes a **required status check** in branch protection or rulesets: the PR cannot merge until that check is green.

Good merge blockers are **fast, reliable and about this change**:
- Build, lint, type check.
- Unit and component tests.
- API and contract tests.
- A focused e2e set (critical journeys), sharded to stay fast.
- Security checks with a clear severity rule (for example, new critical vulnerability fails).
- Coverage *on changed lines* if the team agrees (total coverage thresholds tend to be gamed).

Usually **not** merge blockers:
- The full cross-browser regression (nightly).
- Long performance tests (nightly; a small perf smoke can block).
- Known-flaky tests in quarantine (they run, report, but don't block).
- Visual diffs that need a human decision (they report; a person approves).

A simple gate reading the Playwright JSON report (from [Lab 5](labs.md#lab-5-a-quality-gate-with-a-flaky-test-budget)):

```javascript
// quality-gate.mjs: read a Playwright JSON report and decide pass/fail for the pipeline.
// Usage: node quality-gate.mjs results.json [maxFlaky]
import { readFileSync } from 'node:fs';

const [, , file = 'results.json', maxFlakyArg = '0'] = process.argv;
const { stats } = JSON.parse(readFileSync(file, 'utf8'));
const maxFlaky = Number(maxFlakyArg);

// Playwright stats: expected = passed, unexpected = failed, flaky = passed only on retry.
const total = stats.expected + stats.unexpected + stats.flaky + stats.skipped;
const line = `total=${total} passed=${stats.expected} failed=${stats.unexpected} flaky=${stats.flaky} skipped=${stats.skipped}`;

const problems = [];
if (stats.unexpected > 0) problems.push(`${stats.unexpected} failed test(s)`);
if (stats.flaky > maxFlaky) problems.push(`${stats.flaky} flaky test(s), budget is ${maxFlaky}`);

if (problems.length) {
  console.error(`QUALITY GATE FAILED: ${problems.join('; ')}\n${line}`);
  process.exit(1);
}
console.log(`QUALITY GATE PASSED\n${line}`);
```

**Common misconceptions.**
- "More gates means more quality." Each slow or flaky gate trains people to click "re-run" without reading. A gate must be trusted to be useful.
- "Admins can bypass in emergencies, so it's fine." Track every bypass; frequent bypasses mean the gate is wrong.

**What a senior answer adds.** Gates are a policy, written down and agreed with engineering leadership: what blocks, who can override, how overrides are recorded, and how a gate gets removed when it stops paying for itself.

---

## 6. Flaky tests: quarantine policy and tracking

A **flaky test** passes and fails on the same code. Playwright marks a test **flaky** when it fails and then passes on a retry. From Lab 5:

```
  1 flaky
    [api] › tests/flaky.api.spec.ts:4:1 › search returns results @quarantine
  10 passed (3.9s)
```

A workable policy:

1. **Detect.** Retries in CI (1 or 2), and the report lists flaky tests. `--fail-on-flaky-tests` turns any flake into a failure when you want zero tolerance. `--repeat-each=20` on a suspect test reproduces flakes on demand.
2. **Quarantine fast.** A test that flakes more than an agreed number of times in a week gets tagged `@quarantine` and a ticket with an owner and a due date. The PR gate runs `--grep-invert @quarantine`; a separate non-blocking job runs `--grep @quarantine` so you still see whether it is fixed.
3. **Fix or delete.** Most flakes are test bugs (waiting on timing instead of state, shared data, order dependence), some are product bugs (real race conditions). A quarantined test that is not fixed by its due date is deleted or rewritten; a quarantine list that only grows is a hidden coverage hole.
4. **Track.** Flaky rate per test over time, from JSON or JUnit reports into a dashboard or a simple spreadsheet. Report the number in the team's weekly review.

```typescript
test('search returns results', { tag: '@quarantine' }, async ({ request }) => {
  // tagged: excluded from the PR gate, still run in the quarantine job
});
```

**Common misconceptions.**
- "Raise the timeout." Usually hides a missing wait on the right condition.
- "Quarantine is giving up." Quarantine with an owner and a deadline protects everyone else's merges while the fix happens.

**What a senior answer adds.** Treat flakes as a product of the system: measure flaky rate as a team metric, find common causes (one shared account, one slow dependency, one bad helper), and fix the cause once instead of patching 30 tests.

---

## 7. Test impact analysis and selective runs

Running every test for every change wastes time. Ways to run less, safely:

- **Path filters on triggers.** `on: pull_request: paths: ['web/**', 'tests/e2e/**']` runs the e2e workflow only when relevant files change.
- **Tags.** `@smoke`, `@checkout`, `@slow`; run `--grep @smoke` after deploy and the full set nightly.
- **Changed tests.** `npx playwright test --only-changed=origin/main` runs test files changed since that Git ref, and test files that import changed files. It needs Git history in CI (`actions/checkout` with `fetch-depth: 0`).
- **Last failed.** `npx playwright test --last-failed` re-runs only failures from the previous local run.
- **Coverage-based test impact analysis.** Map each test to the source files it executes, then run only tests that touch changed files. Powerful, but the map goes stale and misses config, data and dependency changes.

**Common misconception.** "Selective runs replace full runs." They speed up PR feedback; a full run must still happen regularly (on merge to `main` or nightly) to catch what the selection missed.

---

## 8. Parallelism economics

```
 1 machine, 1 worker:   [########################################]  40 min
 1 machine, 4 workers:  [##########]  10 min if CPU and memory allow (often they don't)
 4 shards, 1 worker:    [##########]  10 min wall-clock, 4x machine-minutes, + setup per shard
                        [##########]
                        [##########]
                        [##########]
```

- **Workers** run tests in parallel *on one machine*. Free until CPU or memory runs out; then tests slow down and time out.
- **Shards** split the suite across *machines*. Wall-clock time drops, but you pay for every machine, and each shard repeats the setup (checkout, `npm ci`, browser install, often 1 to 3 minutes).
- Rule of thumb: stop adding shards when setup time is a large share of each shard's run, or when shard times become uneven.
- **Balance.** With `fullyParallel: true`, Playwright splits tests evenly by count; without it, it splits whole files. Neither knows test *duration*, so one shard can get all the slow tests. Split very large spec files and keep slow tests spread out.
- **Cost.** GitHub-hosted runners are billed per minute for private repositories (rates and free minutes depend on the plan and runner size; check GitHub's billing docs). Four shards of 10 minutes cost the same minutes as one run of 40, plus setup.

**What a senior answer adds.** Track two numbers: PR feedback time (what developers feel) and total runner minutes (what finance sees). Optimise the first within a budget for the second, and remove slow, low-value tests before buying more machines.

---

## 9. Reporting to Slack and dashboards

- **In the PR**: the `github` reporter writes annotations on the failing lines; the job summary and artifacts hold the HTML report.
- **In chat**: post a short message on failure of `main`, nightly, or post-deploy smoke, not on every PR. Include: pipeline, branch, counts (passed, failed, flaky), link to the report, and who is on point. A generic incoming webhook works with most chat tools:

```bash
# Example only: SLACK_WEBHOOK_URL comes from the CI secret store.
curl -sS -X POST -H 'Content-Type: application/json' \
  --data '{"text":"Nightly e2e on main: 412 passed, 3 failed, 2 flaky. Report: <run-url>"}' \
  "$SLACK_WEBHOOK_URL"
```

- **On dashboards**: push JSON or JUnit results to whatever the team already uses (a test management tool, a metrics store, even a spreadsheet). Track pass rate, flaky rate, duration and failures by area over time.

**Common misconception.** "Alert on everything." Channels that post every run get muted. Alert on what needs action, with a link and an owner.

---

## 10. Feature flags and testing in production

A **feature flag** turns code paths on or off at run time without a deploy. It splits *deploy* (code is in production) from *release* (users see it).

Testing impact:
- Test **both states** of a flag that will ship off and be turned on later. In Playwright, set the flag through a test-only API, a header or cookie your app honours in test environments, or by mocking the flag service's response with `page.route()`.
- Keep the number of live flags small; every flag doubles the states that could break.
- Remove the flag (and its tests) after full rollout.

**Testing in production** means checks that run against the real system, carefully:
- **Post-deploy smoke**: read-only checks, or writes using dedicated test accounts that are excluded from analytics and billing.
- **Synthetic monitoring**: a few scripted journeys running every few minutes from outside, alerting when they fail.
- **Flag-gated rollout**: enable for internal users first, then a small percentage, while watching errors.

**Common misconception.** "Testing in production means skipping testing before production." It is an extra layer, for what only production can show (real config, real traffic, real third parties).

---

## 11. Release testing, smoke and canary checks

- **Release candidate**: one build, tagged, deployed to staging. Run full regression against that exact build, plus focused exploratory testing on what changed.
- **Smoke after deploy**: a handful of tagged tests (`@smoke`) against the newly deployed environment: health endpoint, login, view product, add to cart, start checkout. Fails means roll back.
- **Canary release**: send a small share of traffic (say a few percent) to the new version, compare error rate and latency with the old version, then increase in steps or roll back. Automated canary analysis compares the metrics for you.
- **Blue-green**: run the old (blue) and new (green) side by side, smoke-test green, then switch traffic. Rollback is switching back.
- **Rollback criteria** are agreed *before* the release: "error rate above X or checkout p95 above Y for 5 minutes".

**What a senior answer adds.** QA owns the smoke suite and the release checklist, but the rollback decision is shared with the on-call engineer and depends on metrics, not just on test results.

---

## 12. Branch strategy and its effect on testing

| Strategy | How it works | Testing effect |
|---|---|---|
| **Trunk-based** | Short-lived branches (hours to a day or two) merged to `main` often, unfinished work behind flags | PR checks must be fast and trusted; feature flags need testing in both states; `main` must always be releasable |
| **GitHub flow** | Feature branch, PR, merge to `main`, deploy | Same as above with slightly longer branches; preview environments shine here |
| **Git flow / release branches** | `develop`, `release/*`, `hotfix/*` branches | Regression per release branch; bug fixes must be tested on several branches; merge conflicts hide regressions |
| **Long-lived feature branches** | Weeks or months apart from `main` | Late, painful integration; big-bang testing at merge time; CI on the branch tells you little about `main` |

**Common misconception.** "Release branches are safer." They delay integration, so problems surface later and in bigger batches.

**What a senior answer adds.** Testing strategy and branch strategy are designed together. Trunk-based development needs fast, reliable gates and flag discipline; if the suite is slow and flaky, the team will drift back to long branches. Merge queues (testing the PR merged with the latest `main` before it lands) prevent "green PR, red main".

---

## Related

- [Troubleshooting](troubleshooting.md) · [Interview Q&A](interview-qa.md) · [Labs](labs.md) · [Cheatsheet](cheatsheet.md) · [Links](links.md)
- Performance tests in pipelines: [Performance testing, section 9](../08-performance-testing/concepts.md#9-performance-testing-in-ci)
