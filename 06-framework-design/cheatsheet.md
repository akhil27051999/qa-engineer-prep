# Framework design: cheatsheet

> One page of Playwright Test framework syntax, CLI flags and design checklists. `[0-2]` to `[4-5]`. Checked against Playwright 1.65.

## CLI

| Task | Command |
|---|---|
| Run all | `npx playwright test` |
| One file / one title | `npx playwright test tests/cart.spec.ts`, `-g "applies coupon"` |
| One project | `--project=shoplite` (add `--no-deps` to skip its dependencies) |
| By tag | `--grep @smoke`, `--grep-invert @slow` |
| List without running | `--list` |
| Workers | `--workers=1` (debug), `--workers=4` |
| Stress a test | `--repeat-each=20 --retries=0` |
| Random order | `--shuffle` or `--shuffle=<seed>` |
| Retries | `--retries=2`; strict: `--fail-on-flaky-tests` |
| Rerun failures | `--last-failed` |
| Shard | `--shard=1/4` |
| Merge shard reports | `npx playwright merge-reports --reporter html ./all-blob-reports` |
| Debug | `--debug`, `--headed`, `--ui` |
| Force a trace | `--trace on` |
| Open report / trace | `npx playwright show-report`, `npx playwright show-trace <trace.zip>` |
| Type-check (Playwright does not) | `npx tsc -p . --noEmit` |

## Config skeleton

```ts
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'results/junit.xml' }]],
  use: { baseURL, trace: 'on-first-retry', screenshot: 'only-on-failure', video: 'retain-on-failure' },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'], storageState: '.auth/user.json' }, dependencies: ['setup'] },
  ],
  webServer: { command: 'npm run start', url: 'http://localhost:3000/health', reuseExistingServer: !process.env.CI },
});
```

## Fixtures

```ts
export const test = base.extend<{ cart: CartPage }, { account: Account }>({
  cart: async ({ page }, use) => { await use(new CartPage(page)); },                    // test-scoped
  account: [async ({}, use, workerInfo) => {                                            // worker-scoped
    const acc = await createAccount(`w${workerInfo.workerIndex}`);
    await use(acc);
    await deleteAccount(acc);                                                            // teardown
  }, { scope: 'worker' }],
});
// automatic: [fn, { auto: true }]   option: [default, { option: true }] + use: { name: value }
```

| Scope | Created | Use for |
|---|---|---|
| test (default) | per test | page objects, seeded data |
| worker | per worker process (again after a failure restarts the worker) | accounts, connections, servers |

Hooks: `beforeEach/afterEach` per test; `beforeAll/afterAll` once per worker per group. Prefer fixtures for anything shared.

## Annotations and tags

```ts
test('pays by card', { tag: ['@smoke', '@checkout'] }, async ({ page }) => {});
test.skip(({ browserName }) => browserName === 'webkit', 'reason + ticket');
test.fixme('known broken', async () => {});
test.slow();                                            // 3x timeout
test.describe.configure({ mode: 'parallel' });         // or 'serial' (avoid)
await test.step('apply coupon', async () => {});       // named step in report
await testInfo.attach('response', { body: json, contentType: 'application/json' });
```

## Auth reuse

```ts
// tests/auth.setup.ts
setup('login', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Username').fill(process.env.APP_USER!);
  await page.getByLabel('Password').fill(process.env.APP_PASSWORD!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /Welcome/ })).toBeVisible();   // fail setup loudly
  await page.context().storageState({ path: '.auth/user.json' });
});
test.use({ storageState: { cookies: [], origins: [] } });                       // signed-out test
```

Saves cookies + localStorage (+ IndexedDB with `indexedDB: true`, 1.51+). Not sessionStorage. `.auth/` in `.gitignore`.

## Artifacts

| Setting | Values |
|---|---|
| `trace` | `'off'`, `'on'`, `'retain-on-failure'`, `'on-first-retry'`, `'on-all-retries'`, `'retain-on-first-failure'`, `'retain-on-failure-and-retries'` |
| `screenshot` | `'off'`, `'on'`, `'only-on-failure'`, `'on-first-failure'` |
| `video` | same values as `trace` |

The list grows between versions; these are the values in 1.65's type definitions.

`test-results/` is wiped at the start of each run. `on-first-retry` + `retries: 0` = no trace. Upload artifacts with an always-run CI step.

## Test data rules

1. Builder with defaults + overrides (`anItem({ priceCents: 1 })`).
2. Seed through the API in a fixture; UI only for the flow under test.
3. Unique names: prefix + worker index + time/counter.
4. Clean up after `await use()`; sweeper job for leftovers.
5. Shared data is read-only. Account-changing tests get their own account.

## Pattern choice

| Situation | Default |
|---|---|
| One web app, small team | thin page/component objects delivered as fixtures |
| Many roles and channels (UI + API) in one scenario | consider Screenplay |
| Business readers write scenarios before dev | BDD with thin business-level steps |
| Only testers read scenarios | plain tests + `test.step`, no Gherkin |

## Anti-pattern to guardrail

| Anti-pattern | Guardrail |
|---|---|
| `test.only` committed | `forbidOnly`, `playwright/no-focused-test` lint |
| Hard waits | lint ban on `waitForTimeout` |
| Missing `await` | `@typescript-eslint/no-floating-promises` |
| Order dependence | scheduled `--shuffle` + high-worker run |
| Type errors | `tsc --noEmit` before tests |
| Flaky hidden by retries | flaky rate tracking, `--fail-on-flaky-tests` on critical paths |

## Test code review checklist

- Fails when the feature breaks (seen red once)?
- Runs alone, in any order, in parallel?
- Own data, cleaned up in teardown?
- Assertion meaningful and in the test?
- Reuses existing fixtures and page objects?
- No hard waits, no `if` on environment, no URLs in tests?
- Right level (could this be an API or component test)?
- Name says the behaviour; tag is correct?

## Scaling checklist

- Base config + shared fixtures owned by a platform group, versioned with a changelog.
- Teams extend, never fork; `CODEOWNERS` per folder.
- Contributing guide with examples; templates for new tests.
- Pipelines: smoke on PR, full on merge or schedule; shards with merged reports.
- Metrics: duration, flaky rate, time to triage, escaped defects.
