# CI/CD for QA: Labs

> Nine drills that rehearse CI behaviour on your own machine: CI-mode config, missing browsers, sharding and merged reports, workflow validation, a quality gate, time zone bugs, the official Docker image and quarantine tags. Labs 1, 2 and 8 suit `[0-2]`; 3 to 7 are `[2-4]`; the "Break it" parts of 4, 5 and 7 lead into `[4-5]` policy.

**What was really run.** Labs 0 to 8 were run on macOS with **Node 26**, **@playwright/test 1.65.2**, Docker (Colima engine) and the image `mcr.microsoft.com/playwright:v1.65.2-noble`. Outputs under "Verify" are copied from those runs. The GitHub Actions workflows were validated as YAML but **not executed on GitHub**; everything else runs locally for free. The only public site used is the practice target `https://demo.playwright.dev/todomvc`.

---

## Lab 0: Setup the practice project

**Goal**
A small Playwright + TypeScript project with API tests against a local app and one UI test, configured the way CI should run it.

**Setup**
1. Start the local `ShopLite` API from [Performance Lab 0](../08-performance-testing/labs.md#lab-0-setup-the-local-shoplite-server): `node server.js` (port 3000; if that port is taken, `PORT=3100 node server.js` and use that port in `BASE_URL` below).
2. In a new folder:

```bash
npm init -y
npm i -D @playwright/test@1.65.2 @types/node yaml
npx playwright install chromium
mkdir -p tests
```

3. `playwright.config.ts`:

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

4. `tests/products.api.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';

test('health is ok @smoke', async ({ request }) => {
  const res = await request.get('/health');
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ status: 'ok' });
});

test('lists 50 products', async ({ request }) => {
  const res = await request.get('/api/products');
  expect(res.ok()).toBeTruthy();
  expect(await res.json()).toHaveLength(50);
});

for (const id of [1, 2, 3, 4, 5, 6]) {
  test(`product ${id} has a price`, async ({ request }) => {
    const res = await request.get(`/api/products/${id}`);
    expect(res.status()).toBe(200);
    expect((await res.json()).price).toBeGreaterThan(0);
  });
}

test('unknown product is 404', async ({ request }) => {
  const res = await request.get('/api/products/999');
  expect(res.status()).toBe(404);
});

test('creates an order @smoke', async ({ request }) => {
  const res = await request.post('/api/orders', { data: { items: [{ sku: 'SKU-1', qty: 1 }] } });
  expect(res.status()).toBe(201);
});
```

5. `tests/todo.ui.spec.ts` (public practice site, one light UI test):

```typescript
import { test, expect } from '@playwright/test';

test('adds a todo @smoke', async ({ page }) => {
  await page.goto('https://demo.playwright.dev/todomvc');
  await page.getByPlaceholder('What needs to be done?').fill('Buy milk');
  await page.getByPlaceholder('What needs to be done?').press('Enter');
  await expect(page.getByTestId('todo-title')).toHaveText(['Buy milk']);
});
```

**Steps**
1. `npx playwright test --project=api`
2. `npx playwright test --project=chromium`

**Verify**
```
  10 passed
```
for the API project and
```
[1/1] [chromium] › tests/todo.ui.spec.ts:3:1 › adds a todo @smoke
  1 passed
```
for the UI project.

**Break it**
Stop the local server and run the API project again. Every test fails with a connection error. Note how fast that tells you "environment down" rather than "ten bugs": that is why a CI job should check `/health` before running the suite.

---

## Lab 1: Run in CI mode locally

**Goal**
See what changes when `CI` is set, and how `forbidOnly` protects the pipeline.

**Setup**
Lab 0 project, server running.

**Steps**
1. `CI=1 npx playwright test --project=api` : blob and GitHub reporters, retries on, one worker.
2. `ls blob-report` : the blob zip CI would upload.
3. Edit `tests/products.api.spec.ts`: change `test('lists 50 products'` to `test.only('lists 50 products'`.
4. `npx playwright test --project=api --reporter=line` (local).
5. `CI=1 npx playwright test --project=api` (CI mode).

**Verify**
Step 1 ends with a GitHub annotation line, and step 2 shows the blob:
```
::notice title=🎭 Playwright Run Summary::  10 passed (798ms)
```
```
report-api.zip
```
Step 4 (local) quietly runs only one test:
```
[1/1] [api] › tests/products.api.spec.ts:9:6 › lists 50 products
  1 passed (470ms)
```
Step 5 (CI mode) refuses to run:
```
Error: item focused with '.only' is not allowed due to the 'forbidOnly' option in '../playwright.config.ts': "products.api.spec.ts lists 50 products"
```
Exit code `1`.

**Break it**
Remove `forbidOnly: isCI` from the config and repeat step 5. CI now reports "1 passed" and goes green while nine tests never ran. That is the bug `forbidOnly` exists to stop. Put it back and remove the `.only`.

---

## Lab 2: Reproduce "Executable doesn't exist"

**Goal**
Recognise the missing-browser error instantly, without needing a broken CI run.

**Setup**
Lab 0 project.

**Steps**
1. Point Playwright at an empty browser folder: `PLAYWRIGHT_BROWSERS_PATH="$PWD/no-browsers" npx playwright test --project=chromium --reporter=line`
2. Run the suggested fix against that folder: `PLAYWRIGHT_BROWSERS_PATH="$PWD/no-browsers" npx playwright install chromium`
3. Repeat step 1.

**Verify**
Step 1:
```
    Error: browserType.launch: Executable doesn't exist at <your-folder>/no-browsers/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ...
  1 failed
```
(The build number `1255` belongs to Playwright 1.65.2; the folder name ends in `-linux` variants on Linux.) Steps 2 and 3 were not run while writing this lab, to avoid a second browser download; step 3 should pass after step 2. Delete `no-browsers` afterwards.

**Break it**
In a real workflow, delete the `npx playwright install --with-deps chromium` step from the [concepts workflow](concepts.md#2-github-actions-for-playwright) and you get the same error on the runner. Now explain why "add a browser cache" is not the right first fix (the docs advise against caching browsers; the real fix is the install step, matched to the package version).

---

## Lab 3: Shard locally and merge the reports

**Goal**
Do by hand what the sharded CI workflow does: two shards, two blob reports, one merged HTML report.

**Setup**
Lab 0 project, server running.

**Steps**
```bash
rm -rf blob-report all-blob-reports playwright-report
mkdir -p all-blob-reports
CI=1 npx playwright test --project=api --shard=1/2
mv blob-report/*.zip all-blob-reports/
CI=1 npx playwright test --project=api --shard=2/2
mv blob-report/*.zip all-blob-reports/
ls all-blob-reports
npx playwright merge-reports --reporter html ./all-blob-reports
npx playwright show-report
```

**Verify**
Each shard ran half of the 10 API tests:
```
  5 passed (659ms)
::notice title=🎭 Playwright Run Summary::  5 passed (659ms)
```
Two zips. The name includes the project and the shard number; in some runs Playwright also added a short hash (one recorded run produced `report-api-264762a-1.zip`), so never hard-code the names:
```
report-api-1.zip
report-api-2.zip
```
Merging:
```
processing test events
building final report
finished building report
```
and `playwright-report/index.html` shows all 10 tests in one report.

**Break it**
Merge from an empty folder (what happens in CI when the download step uses the wrong pattern or the shards wrote `html` instead of `blob`):
```bash
mkdir -p empty-blobs && npx playwright merge-reports --reporter html ./empty-blobs
```
```
Error: No report files found in <your-folder>/empty-blobs
```
Exit code `1`. Compare with [troubleshooting #10](troubleshooting.md#10-merged-report-has-duplicates-or-missing-shards).

---

## Lab 4: Validate a sharded GitHub Actions workflow

**Goal**
Catch YAML mistakes before pushing, and read a full sharded workflow line by line.

**Setup**
Lab 0 project (`yaml` package installed). Save the workflow from [concepts section 2](concepts.md#2-github-actions-for-playwright) as `.github/workflows/e2e.yml`. Save this as `validate-yaml.mjs`:

```javascript
// validate-yaml.mjs: fail if any YAML file does not parse. Usage: node validate-yaml.mjs file.yml [more.yml]
import { readFileSync } from 'node:fs';
import { parseDocument } from 'yaml';

let failed = 0;
for (const file of process.argv.slice(2)) {
  const doc = parseDocument(readFileSync(file, 'utf8'));
  if (doc.errors.length) {
    failed++;
    console.error(`FAIL ${file}\n  ${doc.errors.map((e) => e.message.split('\n')[0]).join('\n  ')}`);
    continue;
  }
  const wf = doc.toJS();
  const jobs = Object.keys(wf?.jobs ?? {});
  if (!jobs.length) { failed++; console.error(`FAIL ${file}  no jobs found`); continue; }
  console.log(`OK   ${file}  jobs=${jobs.join(',')}`);
}
process.exit(failed ? 1 : 0);
```

**Steps**
1. `node validate-yaml.mjs .github/workflows/e2e.yml`
2. For each step in the workflow, write one line saying what would go wrong without it (for example: no `if: ${{ !cancelled() }}` means no report when tests fail).

**Verify**
```
OK   .github/workflows/e2e.yml  jobs=test,merge-reports
```

**Break it**
Remove one space before `runs-on:` in the `test` job (3 spaces instead of 4) and validate again:
```
FAIL wf-broken.yml
  Nested mappings are not allowed in compact mappings at line 13, column 13:
  Implicit keys need to be on a single line at line 13, column 13:
```
Exit code `1`. This only checks that the YAML parses; it does not know GitHub's rules. For deeper checks (wrong keys, bad expressions), the community tool `actionlint` exists; it was not run for this lab.

---

## Lab 5: A quality gate with a flaky-test budget

**Goal**
Create a flaky test on purpose, see how Playwright reports it, and gate on it.

**Setup**
Lab 0 project, server running. Add `tests/flaky.api.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';

// Fails on the first attempt, passes on retry: exactly what a "flaky" test looks like.
test('search returns results', { tag: '@quarantine' }, async ({ request }, testInfo) => {
  const res = await request.get('/api/search?q=Item');
  expect(res.status()).toBe(200);
  expect(testInfo.retry, 'simulated flake on first attempt').toBeGreaterThan(0);
});
```

Save the gate script from [concepts section 5](concepts.md#5-quality-gates-what-should-block-a-merge) as `quality-gate.mjs`.

**Steps**
1. `npx playwright test --project=api --retries=1 --reporter=list`
2. `PLAYWRIGHT_JSON_OUTPUT_NAME=results.json npx playwright test --project=api --retries=1 --reporter=json`
3. `node quality-gate.mjs results.json 0; echo "exit=$?"`
4. `node quality-gate.mjs results.json 1; echo "exit=$?"`

**Verify**
Step 1:
```
  1 flaky
    [api] › tests/flaky.api.spec.ts:4:1 › search returns results @quarantine ───────────────────────
  10 passed (3.9s)
```
Step 2 writes `results.json`; its `stats` block was:
```
{ expected: 10, skipped: 0, unexpected: 0, flaky: 1 }
```
(plus `startTime` and `duration`). Steps 3 and 4:
```
QUALITY GATE FAILED: 1 flaky test(s), budget is 0
total=11 passed=10 failed=0 flaky=1 skipped=0
exit=1
QUALITY GATE PASSED
total=11 passed=10 failed=0 flaky=1 skipped=0
exit=0
```

**Break it**
Playwright has a built-in strict mode: `npx playwright test --project=api --retries=1 --fail-on-flaky-tests`. Recorded: the summary still says `1 flaky` and `10 passed`, but the exit code is `1`. Decide which you would use on PRs (a budget) and which on `main` (strict), and write that rule down: it is your flaky policy.

---

## Lab 6: Time zone bug that only fails "in CI"

**Goal**
Reproduce a classic "passes locally, fails in CI" bug caused by local time, then fix it properly.

**Setup**
Lab 0 project. Add `tests/date.api.spec.ts` (no server needed):

```typescript
import { test, expect } from '@playwright/test';

// Bug on purpose: builds a "date label" with the machine's local timezone.
function orderDateLabel(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test('order placed late on 31 Dec UTC shows 31 Dec', () => {
  expect(orderDateLabel('2026-12-31T22:30:00Z')).toBe('2026-12-31');
});
```

**Steps**
1. `TZ=UTC npx playwright test --project=api tests/date.api.spec.ts --reporter=line`
2. `TZ=Asia/Kolkata npx playwright test --project=api tests/date.api.spec.ts --reporter=line`

**Verify**
```
== TZ=UTC
  1 passed (424ms)
== TZ=Asia/Kolkata
    Expected: "2026-12-31"
    Received: "2027-01-01"
  1 failed
```
Same code, different machine clock, different result. A developer in India sees a failure; a UTC runner sees green (or the other way round).

**Break it (then fix it)**
Replace the file with a version that names the zone explicitly:

```typescript
import { test, expect } from '@playwright/test';

// Fixed: format the date in an explicit time zone instead of the machine's.
function orderDateLabel(iso: string, timeZone = 'UTC'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}

test('order placed late on 31 Dec UTC shows 31 Dec', () => {
  expect(orderDateLabel('2026-12-31T22:30:00Z')).toBe('2026-12-31');
});

test('the same order shows 1 Jan for a shopper in India', () => {
  expect(orderDateLabel('2026-12-31T22:30:00Z', 'Asia/Kolkata')).toBe('2027-01-01');
});
```

Recorded: `2 passed` under `TZ=UTC`, `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles`. Note that `TZ` changes the Node test process; the *browser's* zone in UI tests comes from `timezoneId` in the config.

---

## Lab 7: Run the suite in the official Playwright Docker image

**Goal**
Run API and UI tests inside the same image a CI container job would use.

**Setup**
Lab 0 project, server running, Docker running. Add a `Dockerfile`:

```dockerfile
FROM mcr.microsoft.com/playwright:v1.65.2-noble
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY playwright.config.ts ./
COPY tests ./tests
CMD ["npx", "playwright", "test"]
```

And a `.dockerignore`:

```
node_modules
playwright-report
blob-report
all-blob-reports
test-results
```

Move the flaky and date test files out of `tests/` for this lab (or keep the `--grep-invert` below).

**Steps**
```bash
docker build -t shoplite-e2e .
docker run --rm --ipc=host --init --add-host=host.docker.internal:host-gateway \
  -e CI=1 -e BASE_URL=http://host.docker.internal:3000 \
  shoplite-e2e npx playwright test --reporter=line --grep-invert "@quarantine|31 Dec"
```

**Verify**
```
[10/11] [api] › tests/products.api.spec.ts:28:1 › creates an order @smoke
[11/11] [chromium] › tests/todo.ui.spec.ts:3:1 › adds a todo @smoke
  11 passed (4.7s)
```
The built image was about 4.25 GB on the test machine (browsers plus system libraries plus `node_modules`), which is why CI jobs pull it once and reuse it.

**Break it**
The first time this lab was run, every API test failed inside the container with `SyntaxError: Unexpected token '<', "<!--` because `host.docker.internal:3000` reached a *different* app (another container had port 3000 forwarded on the host). The test code was fine; the environment was wrong. Find such problems with `lsof -nP -iTCP:3000 -sTCP:LISTEN` on the host and `docker run --rm --add-host=host.docker.internal:host-gateway shoplite-e2e curl -s http://host.docker.internal:3000/health` from inside. Fix by running the app on a free port and passing that in `BASE_URL`.

Not run, but worth predicting: change the image tag to a different Playwright version from the one in `package-lock.json` and rebuild. You should get the "Executable doesn't exist" error from Lab 2, because the image's browser builds no longer match the package.

---

## Lab 8: Tags for smoke runs and quarantine

**Goal**
Select tests by tag the way post-deploy smoke and quarantine jobs do.

**Setup**
Lab 0 project with the flaky test from Lab 5.

**Steps**
1. `npx playwright test --grep @smoke --list` : what a post-deploy smoke job would run.
2. `npx playwright test --project=api --grep-invert @quarantine --reporter=dot` : the PR gate, without quarantined tests.
3. `npx playwright test --project=api --grep @quarantine --list` : the non-blocking quarantine job's contents.

**Verify**
Step 2:
```
··········
  10 passed (631ms)
```
Step 3:
```
Listing tests:
  [api] › flaky.api.spec.ts:4:1 › search returns results
Total: 1 test in 1 file
```
Step 1:
```
Listing tests:
  [api] › products.api.spec.ts:3:1 › health is ok @smoke
  [api] › products.api.spec.ts:28:1 › creates an order @smoke
  [chromium] › todo.ui.spec.ts:3:1 › adds a todo @smoke
Total: 3 tests in 2 files
```

**Break it**
Remove `{ tag: '@quarantine' }` from the flaky test and run step 2 with `CI=1` and `--retries=1 --fail-on-flaky-tests`. The PR gate now fails on a known flaky test. Then write the two GitHub Actions steps (PR gate with `--grep-invert @quarantine`, a separate job with `--grep @quarantine` and `continue-on-error: true`) and validate them with Lab 4's script.
