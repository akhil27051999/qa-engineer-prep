# CI/CD for QA: Troubleshooting

> Twelve pipeline problems a QA engineer owns, from "passes locally, fails in CI" to missing secrets on fork PRs. Mostly `[2-4]`; prevention steps reach `[4-5]` policy.

Commands assume a Playwright + TypeScript project and GitHub Actions. `gh` is the GitHub CLI (`gh auth login` once). Error texts marked "real" were reproduced while writing this folder with Playwright 1.65.2.

---

## 1. Tests pass locally but fail in CI

**Symptom**
Green on your laptop. In CI: `Timeout 5000ms exceeded`, `expect(locator).toBeVisible() failed`, or a different element count. Re-running sometimes passes.

**First checks**
- `gh run view <run-id> --log-failed` : shows only the failed steps' logs, so you see the real error quickly.
- `gh run download <run-id> -n html-report--attempt-1` then `npx playwright show-report playwright-report` : opens the CI report locally, with traces and screenshots.
- `npx playwright show-trace path/to/trace.zip` : step-by-step DOM, network and console at the moment of failure.
- `CI=1 npx playwright test --workers=1 --retries=0` locally : runs with CI's config branch (retries, reporters, workers) so you see the same behaviour.
- `npx playwright test --repeat-each=20 -g "<test title>"` : shows whether it's flaky everywhere, just slower to fail locally.
- Run in the CI image: `docker run --rm --ipc=host --init -v "$PWD":/app -w /app mcr.microsoft.com/playwright:v1.65.2-noble bash -c "npm ci && npx playwright test"` : same OS, fonts and browsers as a container job.

**Likely causes**
1. Timing: CI machines are slower and share CPU, so a test relying on a fixed wait or on "fast enough" breaks.
2. Data: CI uses a fresh or shared environment; the test depends on data that exists on your machine or was left by another test.
3. Parallelism: CI runs tests in a different order or alongside others; shared accounts and records collide.
4. Environment differences: base URL, feature flags, time zone, locale, screen size, fonts.
5. Missing secrets or config in CI (see problem 6).

**Fix**
Quick: use the trace to see what the page actually showed, and fix that one test (wait for a state with web-first assertions such as `await expect(locator).toBeVisible()` instead of `waitForTimeout`). Real fix: make every test create its own data, set `timezoneId`, `locale` and viewport in the config, and run the suite locally in the same Docker image CI uses.

**Prevent**
Traces on first retry, artifacts always uploaded, and a rule that `waitForTimeout` fails code review. Run new tests with `--repeat-each` before merging.

---

## 2. Browsers not installed: "Executable doesn't exist"

**Symptom**
Real output (reproduced on macOS by pointing `PLAYWRIGHT_BROWSERS_PATH` at an empty folder; on a Linux runner the folder and file names differ):
```
Error: browserType.launch: Executable doesn't exist at <browsers-path>/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell
╔════════════════════════════════════════════════════════════╗
║ Looks like Playwright was just installed or updated.       ║
║ Please run the following command to download new browsers: ║
║                                                            ║
║     npx playwright install                                 ║
║                                                            ║
║ <3 Playwright Team                                         ║
╚════════════════════════════════════════════════════════════╝
```

**First checks**
- `npx playwright --version` : the version CI resolved from your lock file.
- `grep -n "playwright" package.json package-lock.json | head` : shows whether `@playwright/test` is pinned or floating (`^1.x`).
- In the workflow, look for an install step: `grep -n "playwright install" .github/workflows/*.yml` : no match means browsers were never downloaded.
- If you use the Docker image: `grep -n "mcr.microsoft.com/playwright" .github/workflows/*.yml Dockerfile` : the image tag must equal the package version.
- `echo $PLAYWRIGHT_BROWSERS_PATH` in the job : a custom path that doesn't match where browsers were installed.

**Likely causes**
1. No `npx playwright install --with-deps` step after `npm ci`.
2. Playwright package upgraded (lock file changed) but the cached browsers or Docker image are for the old version.
3. Browser cache restored from a key that doesn't include the Playwright version.
4. Install and test steps run as different users or with different `PLAYWRIGHT_BROWSERS_PATH`.

**Fix**
Quick: add `- run: npx playwright install --with-deps chromium` after `npm ci`. Real fix: pin the exact Playwright version, keep the Docker image tag in step with it (one PR updates both), and if you cache browsers, key the cache on the Playwright version.

**Prevent**
Let a bot (Dependabot or Renovate) bump Playwright and the image together, and make that PR run the full suite.

---

## 3. Out of memory in CI

**Symptom**
`Target page, context or browser has been closed`, `Browser closed unexpectedly`, `FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory`, the job ends with exit code 137, or the runner reports it lost communication.

**First checks**
- Search the log: `gh run view <run-id> --log | grep -iE "heap|137|killed|out of memory|closed unexpectedly" | head` : confirms it's memory.
- Check `workers` in the config and the runner size in the job log header (`Runner Image`, machine labels) : too many workers for the machine is the usual cause.
- Add a debugging step `- run: free -m && nproc` before tests : shows memory and CPU the job actually has.
- If running in Docker: is `--ipc=host` (or a larger `--shm-size`) set? : Chromium uses shared memory and crashes when `/dev/shm` is small.

**Likely causes**
1. Too many workers for the runner (each worker runs its own browser).
2. Chromium in Docker without `--ipc=host`.
3. `video: 'on'` and `trace: 'on'` for every test, holding big artifacts in memory.
4. Tests leaking pages or contexts (opened in `beforeAll`, never closed).
5. A huge report (thousands of tests with attachments) built in one process.

**Fix**
Quick: set `workers: 1` in CI (the Playwright docs' default advice), add `--ipc=host` to `docker run`, and use `trace: 'on-first-retry'`, `video: 'retain-on-failure'`. Real fix: scale out with shards instead of workers, close what you open, and use a larger runner only when the numbers justify it.

**Prevent**
Track job memory and duration. Review any config change that turns recording on for all tests.

---

## 4. Shards are unbalanced

**Symptom**
`--shard=1/4` takes 3 minutes, `--shard=3/4` takes 14. The PR waits for the slowest shard.

**First checks**
- `gh run view <run-id>` : lists each matrix job with its duration.
- `npx playwright test --shard=3/4 --list | tail -1` (repeat for each shard) : number of tests per shard (`Total: N tests in M files`).
- `grep -n "fullyParallel" playwright.config.ts` : without it, Playwright assigns whole files to shards.
- In the merged HTML report, sort by duration : shows which tests or files are the heavy ones.

**Likely causes**
1. `fullyParallel` off, so a few huge spec files land on one shard.
2. Equal test counts but very unequal test durations (Playwright balances by count, not by time).
3. `test.describe.serial` blocks that must stay together.
4. One shard also does extra setup (a project dependency, global setup) the others skip.

**Fix**
Quick: turn on `fullyParallel: true` if tests are independent, and split the largest spec files. Real fix: make slow tests faster (API setup instead of UI setup), spread slow tests across files, and remove serial dependencies.

**Prevent**
Check shard durations monthly; alert when the slowest shard is much slower than the fastest.

---

## 5. Report artifacts are missing

**Symptom**
Tests failed, but the run has no `playwright-report` or `blob-report` artifact, or the merged report shows only one shard, or upload fails with a "conflict, artifact with this name already exists" error.

**First checks**
- `gh run view <run-id>` : the `ARTIFACTS` section lists what was actually uploaded.
- Check the upload step's condition: `grep -n -B2 -A3 "upload-artifact" .github/workflows/e2e.yml` : without `if: ${{ !cancelled() }}` (or `always()`), the step is skipped when tests fail.
- Look at the upload step's log for `No files were found with the provided path` : path or working directory is wrong.
- Check reporter config: `grep -n "reporter" playwright.config.ts` : no `html` or `blob` reporter in CI means nothing to upload.
- Check artifact names in a matrix : with `upload-artifact` v4 and later, names must be unique per run.

**Likely causes**
1. Upload step has no `if:` and was skipped after the test step failed.
2. Wrong `path` (the report went to another folder, or the job uses `working-directory`).
3. Same artifact name in every shard, which v4+ rejects.
4. Run cancelled or timed out before reporters wrote files (no `globalTimeout`).
5. Retention expired (default retention is set by the repo or org; you may have set `retention-days: 1`).

**Fix**
Quick: add `if: ${{ !cancelled() }}`, fix the path, and add the shard index to the name. Real fix: use blob reports per shard plus a merge job (see [concepts](concepts.md#2-github-actions-for-playwright)), set `globalTimeout` shorter than the job's `timeout-minutes`, and add `if-no-files-found: error` so a missing report fails loudly.

**Prevent**
Make "artifacts present on a failed run" part of the pipeline's own test: break a test on purpose in a practice PR after any workflow change.

---

## 6. Secrets are not available on pull requests from forks

**Symptom**
Your PRs pass. A contributor's PR from a fork fails at login: `401 Unauthorized`, or the test reads `undefined` for `process.env.TEST_USER_PASSWORD`, or a step prints an empty value.

**First checks**
- In the run page, check the event and head repository (or `gh pr view <number> --json headRepositoryOwner,isCrossRepository`) : `isCrossRepository: true` means a fork.
- `grep -n "pull_request_target\|pull_request" .github/workflows/*.yml` : which trigger the workflow uses.
- Add a safe debugging step: `run: test -n "$TEST_USER_PASSWORD" && echo "secret present" || echo "secret missing"` : never print the value itself.
- Check whether the PR was opened by Dependabot : Dependabot PRs also get no repository secrets (only Dependabot secrets).

**Likely causes**
1. GitHub does not pass repository secrets to `pull_request` workflows triggered from forks (the `GITHUB_TOKEN` is read-only there). This is a security feature: otherwise anyone could open a PR that prints your secrets.
2. Dependabot-triggered runs use a separate secret store.
3. Environment secrets protected by required reviewers.

**Fix**
Quick: make tests that need secrets skip with a clear message on fork PRs (`if: github.event.pull_request.head.repo.full_name == github.repository` on that job or step), and run them after a maintainer reviews. Real fix: design tests so PR checks need no real secrets: seed test accounts in an ephemeral environment with generated credentials, or use mocks. Avoid `pull_request_target` combined with checking out the PR's code: it runs untrusted code with your secrets.

**Prevent**
Document in `CONTRIBUTING.md` which checks run for forks. Review every workflow change that touches triggers or secrets.

---

## 7. Time zone and locale differences

**Symptom**
A date test passes on your laptop in India and fails in CI (UTC), or the reverse. Real output from Lab 6:
```
    Expected: "2026-12-31"
    Received: "2027-01-01"
```
Also: prices show `1.234,50` instead of `1,234.50`, sorting differs, or a test fails only between midnight UTC and midnight local time.

**First checks**
- `date` and `echo $TZ` locally and in a CI debugging step : shows each machine's zone.
- `TZ=UTC npx playwright test <file>` and `TZ=Asia/Kolkata npx playwright test <file>` : reproduces the difference on your own machine (this sets the Node test process's zone).
- `grep -n "timezoneId\|locale" playwright.config.ts` : without these, the *browser's* zone and locale come from the machine.
- Read the failing code for `new Date()`, `getDate()`, `toLocaleString()` without an explicit zone or locale.

**Likely causes**
1. Test or app code uses local time instead of UTC or an explicit zone.
2. Browser zone and locale not pinned in the Playwright config.
3. Test computes "today" or "tomorrow" near midnight.
4. Runner image has a different default locale.

**Fix**
Quick: set `timezoneId` and `locale` in `use:` and `TZ=UTC` for the test job. Real fix: in test code, build dates in UTC and format with explicit zone and locale; freeze time where it matters with Playwright's `page.clock` API; and add tests that *deliberately* run in several zones and locales if users are global.

**Prevent**
A CI job (or matrix entry) running with a non-UTC zone, such as `TZ=Pacific/Auckland`, catches local-time assumptions early.

---

## 8. The pipeline is slow

**Symptom**
PR checks take 45 minutes. Developers stack PRs, merge with "I'll fix it later", or ask to make e2e optional.

**First checks**
- `gh run view <run-id>` and open the job timeline : time per step; often setup (install, browser download, build) is a big share.
- `gh run list --workflow e2e.yml --limit 20 --json databaseId,createdAt,updatedAt,conclusion` : trend of total time over recent runs.
- In the HTML report, sort tests by duration : the slowest 10% of tests often take half the time.
- Count UI tests that only check things an API or component test could check : candidates to push down the pyramid.

**Likely causes**
1. Too many e2e tests on the PR stage; full regression where a focused set would do.
2. UI used for setup (logging in through the form in every test).
3. No caching of dependencies; browsers for all engines installed when one is used.
4. Not enough parallelism, or too much (workers fighting for CPU).
5. Sequential jobs that could run in parallel; no cancel of outdated runs.

**Fix**
Quick: add `concurrency` with `cancel-in-progress`, install one browser, cache npm, log in once with `storageState` and reuse it. Real fix: move slow, broad suites to nightly; replace UI setup with API calls; shard; use path filters or `--only-changed` for PRs; delete low-value tests.

**Prevent**
Set a PR time budget (for example "under 15 minutes") and track it like any other metric. Every new e2e test should justify why it can't be a lower-level test.

---

## 9. Playwright version and Docker image don't match

**Symptom**
Inside `mcr.microsoft.com/playwright:v1.xx-noble`, tests fail with the "Executable doesn't exist" box, or with a message that the installed browser build differs from what the package expects. Locally everything works.

**First checks**
- `npx playwright --version` inside the container : the package version from your lock file.
- The image tag in the workflow or Dockerfile : must be the same version.
- `ls ~/.cache/ms-playwright /ms-playwright 2>/dev/null` inside the container : shows which browser build folders exist.

**Likely causes**
1. Package bumped in `package.json`, image tag not.
2. Image tag set to `latest` or a floating tag.
3. `npm install` (not `npm ci`) inside the container resolved a newer version than the lock file.

**Fix**
Quick: set the image tag to the exact package version. Real fix: read both from one place (for example a build argument fed from `package.json`) or update them in the same automated PR.

**Prevent**
A tiny CI check that compares the two version strings and fails on mismatch.

---

## 10. Merged report has duplicates or missing shards

**Symptom**
After `merge-reports`, the HTML report shows only the last shard's tests, or an error like no blob reports found, or the same tests twice.

**First checks**
- `ls all-blob-reports` in the merge job (add a step) : should list one zip per shard.
- Check the download step: `pattern: blob-report-*` and `merge-multiple: true` : without `merge-multiple`, each artifact lands in its own subfolder.
- Check that each shard used the `blob` reporter in CI : `grep -n "blob" playwright.config.ts`.
- Check `needs:` and `if:` on the merge job : without `if: ${{ !cancelled() }}`, it never runs when a shard fails.

**Likely causes**
1. Shards wrote `html` instead of `blob` reports.
2. Download step put files in nested folders.
3. Merge job skipped because a shard failed.
4. Reports from a previous attempt mixed in (re-runs) without attempt-specific names.

**Fix**
Quick: fix the reporter and the download step as in the concepts workflow. Real fix: name the final report with `${{ github.run_attempt }}` and keep shard blobs for a short retention.

**Prevent**
Break one shard on purpose after any change to the workflow, and check the merged report shows all shards.

---

## 11. Tests hit the wrong environment or an environment that isn't ready

**Symptom**
Smoke after deploy fails with `502 Bad Gateway` or `net::ERR_CONNECTION_REFUSED` in the first minute, then passes on re-run. Or tests quietly ran against staging when they should have hit the preview URL.

**First checks**
- Print the target at the start of the job: `echo "BASE_URL=$BASE_URL"` : non-secret, and shows where tests actually went.
- `curl -s -o /dev/null -w '%{http_code}\n' "$BASE_URL/health"` in a step before tests : shows if the app was up.
- Check the deploy job's status and timing against the test job's start : tests started before the deployment finished rolling out.
- `grep -rn "localhost\|staging\." tests/ playwright.config.ts` : hard-coded URLs that override the variable.

**Likely causes**
1. No wait for the deployment to be healthy (pods still starting, DNS or certificates not ready).
2. Hard-coded URL in a test or config.
3. Variable not set for this environment, so the config fell back to a default.
4. Preview environment from a previous commit still answering.

**Fix**
Quick: add a wait-for-health loop with a timeout before tests (`for i in $(seq 1 30); do curl -sf "$BASE_URL/health" && break; sleep 5; done`). Real fix: the deploy step outputs the URL and the version it deployed; tests check the `/health` or `/version` response matches the commit SHA before starting.

**Prevent**
Fail fast when `BASE_URL` is unset instead of falling back to a default in CI (`if (process.env.CI && !process.env.BASE_URL) throw new Error('BASE_URL not set')` at the top of the config).

---

## 12. "Green PR, red main"

**Symptom**
Every PR was green, yet `main` fails right after two PRs merge close together.

**First checks**
- `git log --oneline -5 origin/main` : the PRs that landed just before the failure.
- Compare each PR's base commit with the commit it merged onto (`gh pr view <n> --json baseRefOid,mergeCommit`) : a PR tested against an old `main`.
- Check branch protection: is "require branches to be up to date before merging" on, or a merge queue in use?

**Likely causes**
1. PRs tested against an older `main`; the combination was never tested.
2. Shared test data changed by one PR that another PR's tests depend on.
3. A nightly-only test caught what PR checks don't cover.

**Fix**
Quick: revert the most recent PR, or fix forward fast. Real fix: use a merge queue (tests run on the PR merged with the latest `main` plus any PRs queued ahead) or require up-to-date branches.

**Prevent**
Merge queue for busy repositories; post-merge tests on `main` with an alert and an owner.
