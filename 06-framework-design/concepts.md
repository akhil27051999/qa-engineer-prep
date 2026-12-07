# Framework design: concepts

> How a test framework is built and why: Playwright Test architecture (projects, fixtures, workers, sharding, retries, auth reuse), design patterns, test data, config and secrets, reporting, BDD, anti-patterns and scaling to many teams. Weighted to `[2-4]` and `[4-5]`, with `[0-2]` foundations first.

Behaviour described here was checked against Playwright 1.65 (December 2026). Features have a version note where they arrived recently. A runnable reference project lives in [examples/playwright-ts](../examples/playwright-ts/), and the [labs](./labs.md) build a smaller one step by step.

---

## 1. What a test framework is `[0-2]`

**The idea.** A framework is everything around your test code that makes tests easy to write, run, debug and trust. It is not one tool. It has five jobs:

```
               +-------------------- config -------------------+
               | env, base URLs, timeouts, browsers, reporters |
               +-----------------------+-----------------------+
                                       |
  test files --> RUNNER --------> FIXTURES -------> your test body --> ASSERTIONS
                 finds tests,     setup/teardown,                     expect(...)
                 schedules        page, api, data,
                 workers,         auth
                 retries                                    |
                                                            v
                                                       REPORTING
                                             HTML, JUnit XML, traces,
                                             screenshots, video, logs
```

| Part | Playwright Test gives you | You add |
|---|---|---|
| Runner | discovery, workers, retries, sharding, grep | npm scripts, CI wiring |
| Assertions | `expect` with auto-retrying web-first matchers | domain helpers (money, dates) |
| Fixtures | `page`, `context`, `request`, `browser` | `loggedInPage`, `apiClient`, `seedOrder` |
| Config | `playwright.config.ts`, projects | per-environment values, secrets loading |
| Reporting | list, html, junit, json, blob, github | Allure or a dashboard, failure triage |

**Why it matters on a real team.** A good framework lets a new joiner write a reliable test on day two. A bad one makes every test a custom snowflake with its own login, waits and data.

**Common misconceptions.**
- "Framework means page objects." Page objects are one design choice inside it.
- "We need to build our own framework on top of Playwright." Playwright Test already is the runner, assertions, fixtures and reporting. Most teams need a thin layer of fixtures and helpers, not a new framework.

**What a senior answer adds.** Name the framework's *users* (test authors, CI, triagers reading reports) and design for each: fast authoring, deterministic runs, and failure output that answers "what broke and where" without rerunning.

---

## 2. Playwright Test architecture `[0-2]` `[2-4]`

**The idea.** One config defines **projects**. Each project is a set of tests plus options (browser, base URL, storage state). The runner splits tests across **workers**: separate Node processes, each with its own browser. Each test gets a fresh **browser context** (like a new incognito profile).

```
playwright.config.ts
  projects:  setup     todo (chromium)     shoplite (chromium, storageState)
                \______________ dependencies _______/
  runner ---> worker 0 (process)  --> browser --> context per test --> page
          \-> worker 1 (process)  --> browser --> context per test --> page
          \-> worker N ...
```

Key defaults (version-dependent, check the docs for yours):

- Test files run in parallel across workers. Tests *inside* one file run in order in the same worker, unless `fullyParallel: true` or `test.describe.configure({ mode: 'parallel' })`.
- `workers` defaults to half the CPU cores.
- A worker process is thrown away after a test failure, and a new one starts for the next tests. Worker-scoped fixtures are set up again in the new worker.
- Playwright transpiles TypeScript but does not type-check it. Run `tsc --noEmit` separately.

**Why it matters on a real team.** Understanding "worker = process, context = fresh profile per test" explains most isolation questions: why a module variable is not shared, why login state is not kept between tests unless you reuse `storageState`, and why tests must not depend on each other.

**Common misconceptions.**
- "Tests share the browser session." Each test gets a new context: new cookies, new storage.
- "Projects are only for browsers." Projects are also for environments, roles, setup steps and test types (smoke vs full).

**What a senior answer adds.** Use projects as the main axis of variation (browser x role x environment) and keep tests unaware of it. Use project `dependencies` for setup so setup steps appear in the report with traces, unlike `globalSetup`.

---

## 3. Fixtures: the heart of Playwright Test `[2-4]`

**The idea.** A fixture is a named resource a test asks for in its parameters. Playwright sets it up before the test, passes it in, and tears it down after, even if the test failed. Fixtures are lazy: only the ones a test uses are created.

```ts
export const test = base.extend<{ todoPage: TodoPage }, { runId: string }>({
  // test-scoped: new for every test
  todoPage: async ({ page }, use) => {
    const todoPage = new TodoPage(page);
    await todoPage.goto();          // setup
    await use(todoPage);            // the test runs here
                                    // teardown goes after use()
  },
  // worker-scoped: once per worker process
  runId: [async ({}, use, workerInfo) => {
    await use(`run-${workerInfo.workerIndex}`);
  }, { scope: 'worker' }],
});
```

| Kind | How | Use it for |
|---|---|---|
| Test-scoped | default | page objects, seeded data, per-test API client |
| Worker-scoped | `{ scope: 'worker' }` | expensive shared things: a per-worker test account, a DB connection, a server |
| Automatic | `{ auto: true }` | always-on behaviour: attach logs on failure, check console errors |
| Option | `{ option: true }` + `use: { ... }` in config | values that vary per project: role, locale, tenant |
| Overriding built-ins | define `page` or `storageState` again | add behaviour to every test without changing them |

Fixtures can depend on other fixtures (`seedItem` uses `request`). Teardown runs in reverse order of setup.

**Why it matters on a real team.** Fixtures replace copy-pasted `beforeEach` blocks and make dependencies visible in the test signature: `async ({ cartPage, seedProduct }) => ...` tells a reader exactly what the test needs.

**Common misconceptions.**
- "Fixtures are just `beforeEach` with extra steps." They are composable, lazy, scoped, typed and always torn down. `beforeEach` runs for every test in the block whether it needs the setup or not.
- "Worker fixtures can use `page`." A worker fixture cannot depend on a test-scoped fixture; it lives longer than any single test.

**What a senior answer adds.** Design the fixture graph as the framework's public API: a small set of well-named fixtures, documented, typed, and owned. Put cleanup in fixture teardown so it runs on failure. Use option fixtures plus projects so the same test runs as admin and viewer without branching.

---

## 4. Hooks, and when to prefer fixtures `[0-2]` `[2-4]`

**The idea.** Hooks run code around tests in a file or `describe` block: `beforeAll`, `beforeEach`, `afterEach`, `afterAll`.

| Hook | Runs | Note |
|---|---|---|
| `beforeEach` / `afterEach` | around every test in scope | fine for simple per-file setup like `page.goto('/')` |
| `beforeAll` / `afterAll` | once per worker for that file or group | runs again in each worker that picks up tests from the file, and again after a worker restart |

**Why it matters on a real team.** `beforeAll` that creates "the" test user surprises people: with 4 workers it may run 4 times, and after a failure it runs again.

**Common misconceptions.**
- "`beforeAll` runs once per suite." It runs once per worker that executes the group.
- "Hooks and fixtures are interchangeable." Hooks are not reusable across files without copying; fixtures are.

**What a senior answer adds.** Keep hooks for small, file-local steps and move anything shared or with cleanup into fixtures. Never let `afterAll` be the only cleanup, because it does not run if the worker crashes.

---

## 5. Parallelism, workers and sharding `[2-4]`

**The idea.** Speed comes from running tests at the same time.

```
one machine:   --workers=4   -> 4 processes share the test list
many machines: --shard=1/3   -> machine 1 runs its third
               --shard=2/3   -> machine 2 runs its third
               --shard=3/3   -> machine 3 runs its third
               then merge reports: blob reporter + `npx playwright merge-reports`
```

- `fullyParallel: true` lets tests inside one file run in parallel and lets sharding split at test level rather than file level.
- `test.describe.configure({ mode: 'serial' })` forces tests in a group to run in order, and if one fails the rest are skipped. Use it rarely: it is a sign tests depend on each other.
- Project dependencies (such as a `setup` project) run in every shard that contains tests depending on them, so setup can run once per shard, not once per pipeline.
- `--shuffle` (present in Playwright 1.65) runs files and parallel tests in random order; pass a seed (`--shuffle=1`) to reproduce an order. It is a quick way to expose order-dependent tests.
- `TEST_WORKER_INDEX` and `TEST_PARALLEL_INDEX` environment variables tell code which worker it is in, useful for per-worker data.

**Why it matters on a real team.** Parallelism only works if tests are isolated: their own data, their own user or tenant, no ordering assumptions. A suite that only passes with `--workers=1` cannot scale.

**Common misconceptions.**
- "More workers is always faster." Past the CPU count, or when the environment under test is the bottleneck, more workers add contention and flakiness.
- "Sharding balances by time." It splits by test count (or file count), not duration, so one slow file can make one shard much longer.

**What a senior answer adds.** Measure before tuning: per-shard durations, slowest tests, and environment capacity. Fix isolation first, then scale workers, then shards. Keep a "runs with `--workers=1` and with high parallelism" check in CI for the framework itself.

---

## 6. Retries, flaky tests, tags and annotations `[2-4]`

**The idea.** Retries rerun a failed test. If it then passes, Playwright marks it **flaky** rather than passed.

```ts
retries: process.env.CI ? 2 : 0,          // in config
test('checkout', { tag: ['@smoke', '@checkout'] }, async ({ page }) => { /* body */ });
test.skip(browserName === 'webkit', 'Payment iframe unsupported, bug SHOP-123');
test.fixme('refund flow', async () => {});   // known broken, not run
test.slow();                                  // triples the timeout
```

- Tags (`{ tag: '@smoke' }`, Playwright 1.42+) and titles can be filtered with `--grep @smoke` and `--grep-invert @slow`.
- `--repeat-each=20` runs every selected test 20 times: the fastest way to prove a fix for flakiness.
- `--fail-on-flaky-tests` turns "passed on retry" into a failure for pipelines that must be strict.
- `--last-failed` reruns only the failures from the previous run.

**Why it matters on a real team.** Retries keep pipelines usable while flaky tests are being fixed. Without tracking, they quietly hide real bugs and race conditions.

**Common misconceptions.**
- "Retries fix flakiness." They hide it. A flaky test is either a test bug or a product bug; both deserve a ticket.
- "Tags are just names." They are the contract between the suite and the pipeline (which tests gate a merge vs run nightly), so keep the list small and documented.

**What a senior answer adds.** Track flaky rate per test over time, quarantine with an owner and a deadline instead of deleting, and use `--fail-on-flaky-tests` or a flaky budget on critical paths. Traces on first retry give the evidence to fix them.

---

## 7. Global setup, setup projects and `storageState` auth reuse `[2-4]`

**The idea.** Logging in through the UI in every test is slow and adds a flaky step to every test. Log in once, save the browser state (cookies and local storage) to a file, and start every test already signed in.

```
project "setup"  --> auth.setup.ts: fill login form --> context.storageState({ path: '.auth/user.json' })
        |
        v dependencies: ['setup']
project "shoplite" --> use: { storageState: '.auth/user.json' } --> each test starts signed in
```

Two ways to run setup:

| | `globalSetup` file | Setup project + `dependencies` |
|---|---|---|
| Runs | once before everything | as a project, before projects that depend on it |
| Fixtures (`page`, `request`) | no, you launch the browser yourself | yes |
| Trace and report | not shown | appears in the report, traced like a test |
| Recommended by docs | older approach | current recommendation |

Details that cause bugs:

- `storageState` holds cookies and `localStorage` (and IndexedDB if you opt in, Playwright 1.51+). It does not hold `sessionStorage`.
- Put `.auth/` in `.gitignore`: the file contains live session tokens.
- One state file per role (`admin.json`, `viewer.json`) and a project or `test.use({ storageState })` per role.
- If tests change server-side state of the shared account (password, settings), parallel tests interfere. Use one account per worker for those.
- Login via API (`request.post('/login')` then `request.storageState()`) is faster than UI login when the app allows it.
- A test that must start signed out uses `test.use({ storageState: { cookies: [], origins: [] } })`.

**Why it matters on a real team.** Auth reuse often cuts a large share of suite time and removes the most common flaky step. It is also the most common source of "everything fails with a login page" when tokens expire.

**Common misconceptions.**
- "Save the state once and commit it." Sessions expire and the file is a credential.
- "`globalSetup` and setup projects are the same." Only the project version gets fixtures, traces and report entries.

**What a senior answer adds.** Treat the auth file as a short-lived secret, regenerate it every run, and fail setup loudly with a clear message. For multi-role apps, model roles as projects. For apps with short-lived tokens, refresh in a worker fixture rather than once per run.

---

## 8. Design patterns: Page Object Model, Screenplay, fixtures-first `[2-4]` `[4-5]`

**The idea.** These are ways to organise the code between the test and the browser.

| Pattern | Shape | Good at | Risk |
|---|---|---|---|
| Page Object Model (POM) | one class per page or component; locators + actions | familiar, easy to start, keeps selectors in one place | god-objects with hundreds of methods; assertions creeping in |
| Screenplay | Actors with Abilities perform Tasks and ask Questions | large suites with many roles and channels (UI + API) | more concepts to learn; heavy for small teams |
| Fixtures-first | small helpers and page objects provided as fixtures | Playwright-native, explicit dependencies, easy composition | needs discipline on naming and ownership |
| Component objects | objects for reusable widgets (date picker, table) | real UI reuse | duplicating component logic across pages if not shared |

A sensible default in Playwright: **thin page objects (or component objects) delivered through fixtures**.

```ts
test('completed filter shows only done items', async ({ todoPage }) => {
  await todoPage.add('Buy milk', 'Write tests');
  await todoPage.complete('Buy milk');
  await todoPage.filter('Completed');
  await expect(todoPage.items).toHaveText(['Buy milk']);   // assertion stays in the test
});
```

**Why it matters on a real team.** The pattern decides how expensive a UI change is. With good page objects a renamed button is a one-line fix.

**Common misconceptions.**
- "Page objects should return the next page object for every action." Chaining looks neat and couples pages tightly; return values only when they help.
- "Screenplay is always better at scale." It shines with many actors and channels; for one web app with two roles it is often more structure than value.

**What a senior answer adds.** Pick the pattern for the team you have: skill level, number of contributors, how many apps and roles. Set rules (no assertions in page objects except "page ready" waits; locators prefer roles and test ids) and enforce them in review.

---

## 9. Test data strategy `[2-4]` `[4-5]`

**The idea.** Most flaky and order-dependent tests are really data problems. A data strategy answers: who creates the data, how, how is it unique, and who removes it.

```
test asks for data  -->  builder makes a valid object (defaults + overrides)
                    -->  API seeding creates it fast (not through the UI)
                    -->  unique name per worker + run (no collisions)
                    -->  fixture teardown deletes it (runs on failure too)
                    -->  scheduled sweeper removes leftovers by prefix
```

| Technique | What it is | When |
|---|---|---|
| Builder / factory | `anItem({ priceCents: 1 })` returns a full valid object | always; keeps tests showing only what matters |
| API seeding | create data through the API or a test-only endpoint | default for setup; UI only for the flow under test |
| Database seeding | insert rows directly | when no API exists; beware coupling to schema |
| Unique data per test | names with worker index + timestamp or UUID | always in parallel suites |
| Per-worker accounts | one user/tenant per worker | when tests change account-level state |
| Static reference data | read-only catalogue, countries | shared safely, never modified by tests |
| Cleanup in fixture teardown | delete what you created | always; plus a sweeper for crashes |

**Why it matters on a real team.** Shared mutable data ("the admin user", "product 42") makes tests pass alone and fail together. Unique, self-owned data makes parallel runs and retries safe.

**Common misconceptions.**
- "Create all data in `beforeAll` and share it." Fine for read-only data, a trap for anything a test modifies.
- "Clean up at the end of the test body." It is skipped when the test fails, which is exactly when you have leftovers.
- "Production-like data must be copied from production." Copies bring personal data and size problems; generate realistic synthetic data instead.

**What a senior answer adds.** Make data creation a framework capability (builders + seeding fixtures) so test authors never hand-craft JSON, agree test-only endpoints with developers, and define a data lifecycle per environment (reset nightly, sweep by prefix, never touch real customer data).

---

## 10. Configuration per environment and secrets `[2-4]`

**The idea.** The same tests should run against local, preview, staging and (for smoke) production without code changes. Config holds what differs; secrets come from the environment.

```ts
const envs: Record<string, string> = {
  local: 'http://localhost:3100',
  staging: 'https://staging.shoplite.example.com',
};
const TEST_ENV = process.env.TEST_ENV ?? 'local';
const baseURL = envs[TEST_ENV];
if (!baseURL) throw new Error(`Unknown TEST_ENV "${TEST_ENV}"`);   // fail fast, before any test
```

- One place decides the environment (`TEST_ENV`); tests only use `baseURL` and fixtures.
- Secrets (passwords, tokens) come from environment variables injected by the CI secret store; locally from an untracked `.env` file.
- Never print secrets; Playwright traces and HTML reports can capture typed passwords and request headers, so treat reports from authenticated runs as sensitive.
- `webServer` in config can start the app locally before tests and wait for a health URL.

**Why it matters on a real team.** Hard-coded URLs and passwords lead to tests that only run on one laptop, and to leaked credentials in Git history.

**Common misconceptions.**
- "Staging credentials are not secret." They often reach real data or third-party sandboxes; treat them like any secret.
- "Different environments need different tests." Mostly they need different config and data; use tags to choose which tests are safe for which environment (for example `@prod-safe`).

**What a senior answer adds.** Validate config at startup, keep a documented matrix of variables per environment, use short-lived tokens or dedicated test identities, and restrict who can see reports from authenticated runs. Follow the twelve-factor rule: config in the environment, not in code.

---

## 11. Reporting, logging, traces, screenshots and video `[0-2]` `[2-4]`

**The idea.** A failed test is only useful if someone can tell what happened without rerunning it.

| Output | Config | Use |
|---|---|---|
| `list` / `line` / `dot` | `reporter: 'list'` | console during runs |
| HTML report | `['html', { open: 'never' }]` | local and CI browsing; opens traces |
| JUnit XML | `['junit', { outputFile: 'results/junit.xml' }]` | CI test tabs and trend tools |
| JSON | `['json', { outputFile: 'results.json' }]` | custom dashboards |
| Blob | `['blob']` | sharded runs; merge later with `npx playwright merge-reports` |
| GitHub | `['github']` | annotations on the pull request |
| Allure | `allure-playwright` package | history, categories, richer dashboards |
| Trace | `trace: 'on-first-retry'` or `'retain-on-failure'` | timeline of actions, DOM snapshots, network, console |
| Screenshot | `screenshot: 'only-on-failure'` | quick visual check |
| Video | `video: 'retain-on-failure'` | flows with animation or timing issues |

- Artifacts go to `test-results/` (the `outputDir`), which is **emptied at the start of every run**.
- `trace: 'on-first-retry'` records nothing when `retries` is 0. Locally that means no trace; use `--trace on` or `retain-on-failure` when debugging.
- `testInfo.attach()` adds your own files (API responses, logs) to the report; `test.step()` groups actions into named steps.

**Why it matters on a real team.** The time from red build to known cause is the framework's most visible metric. A trace with network and console usually answers it in minutes.

**Common misconceptions.**
- "Record video and trace for everything." It slows runs and fills storage; record on failure or on retry.
- "The HTML report is the CI artifact." Only if you upload `playwright-report/` (and `test-results/`) as artifacts; otherwise it disappears with the runner.

**What a senior answer adds.** Design the report for the triager: failure grouped by error, linked trace, environment and commit in the report, ownership tags so failures route to the right team, and trend data for flaky and slow tests.

---

## 12. BDD with Cucumber/Gherkin: when it helps and when it hurts `[4-5]`

**The idea.** BDD (behaviour-driven development) is a collaboration practice: product, developers and testers agree on examples of behaviour before building. Gherkin writes those examples as `Given / When / Then` scenarios, and Cucumber (or `playwright-bdd`, a community package for Playwright) binds each step to code.

```gherkin
Feature: Coupons
  Scenario: Expired coupon is rejected
    Given a cart with a "Blue Mug"
    When I apply the coupon "SUMMER20"
    Then I see the message "This coupon has expired"
```

| Helps when | Hurts when |
|---|---|
| Business people actually read and write scenarios | Only testers read the `.feature` files |
| Scenarios are agreed *before* development (living spec) | Gherkin is written after the code as a test format |
| Steps are business-level and reused | Steps are UI-level ("click the button with id x") |
| Regulated domains need readable evidence | Step glue code becomes a second framework to maintain |

**Why it matters on a real team.** BDD is often adopted for the syntax and dropped for the cost: an extra layer of regex-matched steps, shared step state, and slower debugging, with no business reader.

**Common misconceptions.**
- "BDD means using Cucumber." BDD is the conversation; Cucumber is optional tooling.
- "Gherkin makes tests readable for everyone." Only if the steps are written in domain language and someone outside QA reads them.

**What a senior answer adds.** Ask who will read the scenarios. If the answer is "only us", get the readability from well-named tests, `test.step()` and good fixtures instead. If product owners engage, keep Gherkin at business level and keep the step layer thin.

---

## 13. Data-driven tests `[0-2]`

**The idea.** Run the same test logic over a table of inputs and expected results, with one test per row so each failure is named.

```ts
const prices = [
  { cents: 1, shown: '$0.01' },
  { cents: 999, shown: '$9.99' },
  { cents: 100000, shown: '$1000.00' },
];
for (const { cents, shown } of prices) {
  test(`price ${cents} cents is shown as ${shown}`, async ({ page, seedItem }) => {
    const item = await seedItem({ priceCents: cents });
    await page.goto('/account');
    await expect(page.getByTestId('item').filter({ hasText: item.name })).toContainText(shown);
  });
}
```

- Generate tests at the top level of the file (not inside a test) so each row is a separate test with its own title.
- Data can come from a JSON or CSV file read at load time.
- For variation per project (role, locale), use option fixtures instead of loops.

**Why it matters on a real team.** Boundary values and equivalence classes from test design become one table that is easy to review and extend.

**Common misconceptions.**
- "Loop inside one test over all rows." The first failure hides the rest, and the report says only "test failed".
- "Data-driven means reading Excel." The data source matters less than having one test per case with a clear name.

**What a senior answer adds.** Keep tables small and meaningful (boundaries, not hundreds of random rows), name each row, and keep data that is business-owned (tax rates) in a reviewed file with its source.

---

## 14. Framework anti-patterns `[2-4]`

| Anti-pattern | Why it hurts | Instead |
|---|---|---|
| Tests depend on each other (test B uses data from test A) | breaks with parallelism, retries, `--grep` | each test creates its own data |
| Shared mutable module state | each worker has its own copy; results depend on scheduling | fixtures |
| `waitForTimeout` / sleeps | slow and still flaky | web-first assertions, `waitForResponse` |
| Login through UI in every test | slow, flaky | `storageState` reuse, API login |
| God page objects / `BasePage` with everything | hard to change, merge conflicts | small page and component objects via fixtures |
| Assertions hidden in helpers | unclear failures | assert in the test |
| `if (env === 'staging')` in tests | hidden branches, untested paths | config, projects, `test.skip(condition, reason)` |
| Catch-all `try/catch` in tests | swallows failures | let it fail; add context with `test.step` and messages |
| Retries as the flakiness strategy | hides defects | track flaky tests, fix or quarantine with an owner |
| Huge end-to-end suite for everything | slow feedback, high maintenance | push checks down to API and component level |
| Copy-paste config per team | drift, inconsistent results | shared base config extended per team |

**Why it matters on a real team.** Each anti-pattern feels faster for the first ten tests and costs weeks by the five-hundredth.

**What a senior answer adds.** Turn the table into automated guardrails: ESLint rules (no floating promises, no `waitForTimeout`, no `test.only`), `forbidOnly` in CI, a parallel-safety check, and review checklists.

---

## 15. Scaling a framework to many teams `[4-5]`

**The idea.** When ten teams write tests, the framework becomes a product with users, versions and support.

```
                 shared test platform (owned)
   base config | fixtures | auth | data builders | reporters | lint rules
         |  versioned package or shared folder in a monorepo
   +-----+-------------+--------------+
 team A tests     team B tests    team C tests
 (own folder,     (own folder,    (own folder,
  own tags,        own fixtures    CODEOWNERS)
  CODEOWNERS)      extend base)
```

| Decision | Monorepo (tests next to code) | Separate test repo / per-service tests |
|---|---|---|
| Change a feature and its tests together | one pull request | two pull requests, coordination |
| Run only affected tests | possible with path-based CI (`--only-changed` helps for files) | harder |
| Shared framework updates | atomic across teams | versioned package, gradual upgrades |
| Ownership | `CODEOWNERS` per folder | per repo |
| Cross-service end-to-end tests | still need a home | natural home |

A common mix: component and API tests live with each service; a small cross-service end-to-end suite lives in its own folder or repo, owned by a platform or quality team.

Practices that keep it healthy:

- **Contributing guidelines**: folder layout, naming, tags, how to add a fixture, the review checklist.
- **Code review for tests**: does the test fail when the feature breaks? Is it isolated? Is the assertion meaningful? Does it use existing fixtures? What does it cost in runtime?
- **Ownership**: every test folder and shared fixture has an owner; failing tests route to that owner.
- **Versioning**: shared packages follow semver with a changelog; breaking changes come with a migration note.
- **Metrics**: suite duration, flaky rate, failure triage time, and tests added per change.

**Why it matters on a real team.** Without structure, every team builds its own login helper and its own flaky waits, and nobody trusts the shared pipeline.

**Common misconceptions.**
- "Central QA team writes all tests." That does not scale; the platform team builds paved roads and product teams write their own tests.
- "One giant suite gates every merge." Gate on fast, relevant tests; run the full set on a schedule or before release.

**What a senior answer adds.** Run the framework like an internal product: a roadmap, office hours, docs, deprecation policy, and adoption metrics. Give teams freedom inside guardrails (extend the base config and fixtures, do not fork them).

---

## Where to go next

- Build it yourself: [labs.md](./labs.md)
- When it breaks: [troubleshooting.md](./troubleshooting.md)
- Interview drill: [interview-qa.md](./interview-qa.md)
- Language skills behind it: [03 programming for QA](../03-programming-for-qa/concepts.md)
- Reference implementation: [examples/playwright-ts](../examples/playwright-ts/)
