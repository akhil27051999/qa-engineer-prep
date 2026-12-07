# Framework design: troubleshooting

> Twelve framework-level problems: order-dependent tests, state leaking across workers, data collisions, flaky auth, missing artifacts, slow suites, POM bloat, setup and config failures. Mostly `[2-4]`, with `[4-5]` prevention.

Error texts were captured on Playwright 1.65. Wording can change between versions; the causes rarely do. Most fixes point to a drill in [labs.md](./labs.md).

---

## 1. Tests pass alone or in order, fail when run together or in parallel

**Symptom.** A test passes with `--workers=1` or when run by itself, and fails in the full parallel run (or the reverse). Typical output: `Expected value: "Blue Mug"` / `Received array: []`.

**First checks.**
- `npx playwright test <file> --workers=1` then `--workers=4` : if results differ, tests share state or depend on order.
- `npx playwright test <file> --workers=1 --shuffle=1` (try a few seeds) : random order with a reproducible seed exposes order dependence.
- `npx playwright test -g "<second test title>"` : run the dependent test alone; if it fails, it relies on an earlier test.
- `grep -nE "^(let|var) " tests -r` : module-level mutable variables in spec files (rough filter).

**Likely causes.**
1. Test B uses data or state created by test A.
2. Module-level variables mutated by tests; with `fullyParallel` each worker process has its own copy.
3. `beforeAll` data shared and modified by several tests.
4. A shared account whose server-side state (cart, settings) tests change.

**Fix.** Quick: move the needed setup into each test (or a fixture) so it can run alone. Do not reach for `test.describe.configure({ mode: 'serial' })` unless the steps truly are one scenario. Real fix: per-test data from fixtures with API seeding, and per-worker accounts for account-level state.

**Prevent.** Run the suite with `--shuffle` and high parallelism on a schedule; review rule "every test can run alone"; no module-level mutable state in specs. See [Lab 5](./labs.md#lab-5-find-and-fix-a-hidden-test-order-dependency).

---

## 2. Data collisions between parallel tests: `strict mode violation ... resolved to 2 elements`

**Symptom.** Locators that filter by text suddenly match several elements, counts are off by one, or "item not found" because another test deleted it. Often only on CI, where more tests run at once.

**First checks.**
- Read the error: `Error: strict mode violation: getByTestId('item').filter({ hasText: 'item' }) resolved to 2 elements` : the second element is usually another test's data.
- `grep -rn "name: '" tests data | head` : look for fixed names like `'Test Product'` used by many tests.
- List leftovers in the environment through the API or DB : records from old runs mean cleanup is missing.

**Likely causes.**
1. Fixed names or emails reused across tests and workers.
2. Missing cleanup, so earlier runs leave matching records.
3. Several workers sharing one account and seeing each other's data.
4. Cleanup at the end of the test body, skipped when an assertion fails.

**Fix.** Quick: unique names per call (`prefix-w<worker>-<time>-<n>`). Real fix: a builder that generates unique values by default, seeding through a fixture that deletes what it created in teardown, and a sweeper job for leftovers by prefix.

**Prevent.** Make the builder the only way to create data; locators scoped to the test's own record (`filter({ hasText: item.name })`). See [Lab 4](./labs.md#lab-4-data-builders-api-seeding-with-cleanup-and-data-driven-tests).

---

## 3. Every test starts on the login page (flaky or broken auth reuse)

**Symptom.** Tests that should be signed in see the login page, API calls return 401, or CI fails with `Error: Error reading storage state from .auth/user.json:`.

**First checks.**
- `ls -la .auth/ && head -c 400 .auth/user.json` : is the file there, recent, and does it contain cookies?
- `npx playwright test --list | grep setup` : confirms the setup project is part of this run.
- Check whether the run used `--no-deps`, `--project=<name>` or a grep that excluded setup.
- Compare the cookie `domain` in the file with the `baseURL` host; a cookie for `localhost` is not sent to `127.0.0.1`.

**Likely causes.**
1. Setup project not run (filtered out, `--no-deps`, missing `dependencies` entry).
2. Session expired: the state file was reused across runs or committed.
3. Domain mismatch between where you logged in and the `baseURL` tests use.
4. A test logs out or changes the password of the shared account while others run.
5. The app keeps the session in `sessionStorage`, which `storageState` does not save.

**Fix.** Quick: rerun with the setup project (`npx playwright test --project=shoplite` without `--no-deps`). Real fix: regenerate the state every run, one state file per role, per-worker accounts for tests that change account state, and for `sessionStorage` apps add an init script that restores it.

**Prevent.** `.auth/` in `.gitignore`; setup fails loudly with a clear assertion ("Welcome, <user>" visible) so a bad login never produces a state file; a test that logs out uses its own fresh login. See [Lab 3](./labs.md#lab-3-log-in-once-with-a-setup-project-and-storagestate).

---

## 4. Report is missing the trace, video or screenshot

**Symptom.** The HTML report shows a failure with no trace, or the CI artifact contains no `test-results/` folder.

**First checks.**
- `grep -nE "trace|video|screenshot|retries" playwright.config.ts` : `trace: 'on-first-retry'` with `retries: 0` never records a trace.
- `find test-results -type f | sort` right after a failing run : shows what was actually produced.
- Check the CI step that uploads artifacts: path, and whether it runs when the test step failed.

**Likely causes.**
1. Trace mode tied to retries, and retries are 0 locally.
2. `test-results/` is emptied at the start of each run; a later run (or a second command in the same job) wiped it.
3. Artifact upload step skipped on failure, or uploading the wrong path.
4. Sharded run: each machine has its own report and nobody merged them.

**Fix.** Quick: rerun with `--trace on` or `--retries=1`. Real fix: `trace: 'retain-on-failure'` (or `on-first-retry` with CI retries), upload `playwright-report/` and `test-results/` with an always-run condition, and use the `blob` reporter plus `npx playwright merge-reports` for shards.

**Prevent.** A CI template that already uploads artifacts correctly; a deliberate-failure test in the framework's own CI to check that artifacts appear. See [Lab 7](./labs.md#lab-7-reporting-artifacts-screenshots-video-traces-junit).

---

## 5. The suite is too slow

**Symptom.** The pipeline takes 40 minutes; developers stop waiting for it and merge anyway.

**First checks.**
- `npx playwright test --reporter=json > results.json` then `jq -r '.. | objects | select(has("specs")) | .specs[] | "\(.tests[0].results[0].duration)\t\(.title)"' results.json | sort -n | tail` : the slowest tests in milliseconds (the HTML report shows the same per test).
- `grep -rn "waitForTimeout" tests | wc -l` : hard waits add time to every run.
- Count UI logins: `grep -rn "getByLabel('Password')" tests | wc -l` : login in every test is a big cost.
- Check `workers` and CPU on the CI machine; check whether the environment under test is the bottleneck (slow API responses in traces).

**Likely causes.**
1. Logging in through the UI in every test.
2. Creating data through the UI instead of the API.
3. Hard waits.
4. Too many end-to-end tests for things API or component tests could cover.
5. Low parallelism, or one shard much longer than the others.

**Fix.** Quick: reuse `storageState`, replace hard waits with web-first assertions, seed data through the API. Real fix: move checks down the pyramid, shard with merged reports, and run a fast smoke set on every pull request with the full suite on a schedule.

**Prevent.** Track suite duration and slowest tests as a metric; a time budget per test in review; lint rule against `waitForTimeout`.

---

## 6. `beforeAll` or a worker fixture creates duplicate data or runs "too often"

**Symptom.** You expected one test user, and there are four. Or setup logs appear again in the middle of a run.

**First checks.**
- Add a log with `workerInfo.workerIndex` to the hook or fixture : you will see one setup per worker.
- Look for failed tests in the same run : after a failure the worker process is replaced and worker-scoped setup runs again.
- `grep -rn "beforeAll" tests` : find hooks that create shared data.

**Likely causes.**
1. `beforeAll` runs once per worker that executes the group, not once per suite.
2. Worker restart after a test failure re-runs worker fixtures and `beforeAll`.
3. A fixture declared without `{ scope: 'worker' }` runs per test.

**Fix.** Quick: make the data unique per worker (`workerInfo.workerIndex` in the name) so duplicates do not collide. Real fix: if something must happen exactly once per run, use a setup project (or `globalSetup`); if per worker is fine, make it a worker-scoped fixture with teardown.

**Prevent.** Document each fixture's scope in the fixture file; review rule against shared mutable data in `beforeAll`. See [Lab 2](./labs.md#lab-2-worker-scoped-vs-test-scoped-fixtures).

---

## 7. Page objects have become unmaintainable (POM bloat)

**Symptom.** `BasePage.ts` has 1,500 lines; every UI change causes merge conflicts; page objects contain `expect` calls, API calls and test data.

**First checks.**
- `wc -l pages/*.ts | sort -n | tail` : find the largest page objects.
- `grep -c "expect(" pages/*.ts` : assertions living in page objects.
- `grep -rn "extends BasePage" pages | wc -l` : how much depends on the base class.
- For a big page object, check how many of its methods are used: `grep -rn "\.methodName(" tests | wc -l` per method.

**Likely causes.**
1. Inheritance used as a place to put every shared helper.
2. Page objects doing data setup and business assertions.
3. One object per page even when the page is made of reusable components.
4. No ownership or review rules for shared page objects.

**Fix.** Quick: delete unused methods; move business assertions back into tests. Real fix: split into component objects (header, cart summary, table), provide them as fixtures, and keep the base class tiny or remove it.

**Prevent.** Written rules (no business assertions in page objects, no data setup, composition over inheritance), `CODEOWNERS` on shared page objects, and a size check in review.

---

## 8. A test passes even though the code does not compile

**Symptom.** CI is green, but the editor shows red squiggles; later a renamed field causes a runtime `undefined` failure far from the cause.

**First checks.**
- `npx tsc -p . --noEmit` : runs the type check that Playwright skips.
- `grep -n typecheck package.json` and check the CI workflow : is anything running `tsc`?

**Likely causes.**
1. Playwright transpiles TypeScript without type-checking, so type errors do not stop the run.
2. No `typecheck` step in CI.
3. `strict` turned off, or `any` used widely.

**Fix.** Quick: fix the reported errors. Real fix: add `"typecheck": "tsc -p ."` (with `noEmit`) as the first CI step, and lint for floating promises.

**Prevent.** Typecheck and lint as required checks on pull requests. See [Lab 8](./labs.md#lab-8-per-environment-config-fail-fast-validation-and-the-type-check-gate).

---

## 9. `Cannot navigate to invalid URL` or tests hit the wrong environment

**Symptom.** `Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL`, or tests meant for staging hit production or localhost.

**First checks.**
- `grep -n baseURL playwright.config.ts` : is `baseURL` set for the project this test runs in?
- `npx playwright test --list --project=<name>` : confirms which project (and therefore which `use` options) the test belongs to.
- `grep -rn "https\?://" tests` : hard-coded URLs bypass environment selection.
- `echo $TEST_ENV` : check what the run actually selected.

**Likely causes.**
1. `page.goto('/path')` in a project without `baseURL`.
2. The test file matched a different project than intended (`testMatch` patterns).
3. Hard-coded URLs in tests or page objects.
4. Unknown or missing environment variable silently falling back to a default.

**Fix.** Quick: set `baseURL` for the project; replace hard-coded hosts with relative paths. Real fix: one config map for environments that throws on unknown values (`Unknown TEST_ENV "qa". Use one of: local, staging`).

**Prevent.** Fail-fast config validation; a review rule that URLs live only in config; a smoke test that asserts the environment banner or version endpoint matches the expected environment.

---

## 10. `webServer` fails to start: port already in use

**Symptom.** One of:

```text
[WebServer] Error: listen EADDRINUSE: address already in use :::3210
Error: Process from config.webServer was not able to start. Exit code: 1
```

```text
Error: http://localhost:3210/api/health is already used, make sure that nothing is running on the port/url or set reuseExistingServer:true in config.webServer.
```

**First checks.**
- `lsof -nP -iTCP:3210 -sTCP:LISTEN` : shows which process holds the port (macOS and Linux).
- `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3210/api/health` : does the thing on that port answer your health URL?
- `grep -n reuseExistingServer playwright.config.ts` : is reuse disabled (usually `!process.env.CI`)?

**Likely causes.**
1. A dev server or an earlier test run is still running on that port.
2. A different app uses the same port, so the health URL fails while the port is taken.
3. `reuseExistingServer: false` (normal in CI) and a server is already up.

**Fix.** Quick: stop the process you started earlier (by its PID from `lsof`), or run on another port with `PORT=3211`. Real fix: make the port configurable through an environment variable in both the server command and the config.

**Prevent.** Unique default ports per project; CI jobs in fresh containers; `reuseExistingServer` only for local runs.

---

## 11. CI fails with "item focused with '.only' is not allowed"

**Symptom.**

```text
Error: item focused with '.only' is not allowed due to the 'forbidOnly' option in 'playwright.config.ts': "a.spec.ts only"
```

**First checks.**
- `grep -rnE "(test|describe)\.only\(" tests` : finds the focused test.
- `git log -S ".only(" --oneline -- tests` : finds the commit that added it.

**Likely causes.**
1. A developer focused a test while debugging and committed it.
2. Generated or copied code included `.only`.

**Fix.** Quick: remove `.only` and push. Real fix: keep `forbidOnly: !!process.env.CI` (this error is the guardrail working) and add a lint rule (`playwright/no-focused-test` from `eslint-plugin-playwright`) so it fails before CI.

**Prevent.** Pre-commit lint; use `-g "<title>"` or the VS Code extension to focus locally instead of editing code.

---

## 12. Retries keep the build green while real bugs slip through

**Symptom.** The report shows many tests as "flaky"; the build is green; users report bugs in exactly those flows.

**First checks.**
- `npx playwright test --reporter=json > results.json && jq '.stats' results.json` : the `flaky` count is tests that failed first and passed on retry (the HTML report can also filter to them).
- `npx playwright test -g "<flaky title>" --repeat-each=20 --retries=0` : measures the real failure rate.
- Open the trace from the failed attempt and compare it with the passing retry.

**Likely causes.**
1. Race conditions in the product (double submits, stale caches) that a retry hides.
2. Test timing assumptions (hard waits, not waiting for a response).
3. Data collisions between parallel tests.
4. Unstable environment (slow dependencies) treated as test flakiness.

**Fix.** Quick: quarantine the worst offenders with a tag and an owner, so they stop gating merges without disappearing. Real fix: diagnose each from the trace; fix the test or file the product bug; for critical flows use `--fail-on-flaky-tests` so a pass-on-retry fails the build.

**Prevent.** Track flaky rate per test over time; a flaky budget per team; every quarantined test has an owner and a deadline.
