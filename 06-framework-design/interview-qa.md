# Framework design: interview questions

> 36 questions on test framework design with Playwright Test: architecture, fixtures, parallelism, retries, auth reuse, patterns, data, config, reporting, BDD and scaling. Split evenly: 12 `[0-2]`, 12 `[2-4]`, 12 `[4-5]`.

Answers are written the way you would say them out loud. Many follow-ups lead into the [labs](./labs.md), which are good stories to tell ("I tried this, here is what broke").

---

## Framework basics

### Q1 `[0-2]` What is a test automation framework? What are its parts?
<details><summary>Answer</summary>

A framework is everything around the tests that makes them easy to write, run and debug. It has a runner that finds and schedules tests, an assertion library, fixtures or setup code that prepares the browser, data and login, configuration for environments and browsers, and reporting that shows what failed and why. On top of that, teams add helpers: page objects, API clients and data builders. With Playwright Test, the runner, assertions, fixtures and reporters are built in, so our job is mostly a thin layer of fixtures, helpers and config.

**Follow-up they'll ask:** Is a folder of page objects a framework? No, that is one layer. Without config, data handling and reporting you still cannot run and trust the tests.
</details>

### Q2 `[0-2]` What goes into `playwright.config.ts`?
<details><summary>Answer</summary>

The test folder, timeouts, parallel settings (`fullyParallel`, `workers`), `retries`, `forbidOnly` for CI, and reporters. The `use` block holds options for every test: `baseURL`, trace, screenshot and video settings, viewport, locale. `projects` define variations, for example Chromium and WebKit, or a setup project that logs in plus a project that reuses the session. `webServer` can start the app before the tests and wait for a URL. I keep environment selection here too, so tests never contain URLs.

**Follow-up they'll ask:** What does `forbidOnly: !!process.env.CI` do? It fails the CI run if someone committed `test.only`, which would otherwise silently skip the rest of the suite.
</details>

### Q3 `[4-5]` Your manager asks you to build a custom framework on top of Playwright. What do you say?
<details><summary>Answer</summary>

I would first ask what problem the custom framework should solve, because Playwright Test already provides the runner, assertions, fixtures, parallelism, retries and reporting. Wrapping all of it in our own layer adds code we must maintain, hides Playwright's documentation from new joiners, and makes upgrades harder. What usually is worth building is a thin layer: shared fixtures (auth, API clients, data seeding), a base config teams extend, lint rules and CI templates. I would write down the specific gaps, build only for those, and measure adoption. If a requirement truly needs a different runner (for example strict BDD with business readers), we would evaluate it explicitly.

**Follow-up they'll ask:** When is a custom wrapper justified? When many teams need the same capability Playwright lacks, such as a company-specific auth flow or test-data service, and you can keep the wrapper small and versioned.
</details>

---

## Fixtures and hooks

### Q4 `[0-2]` What is a fixture in Playwright Test?
<details><summary>Answer</summary>

A fixture is a named resource a test asks for in its parameters, like `page`, `request` or a custom `todoPage`. Playwright creates it before the test, passes it in, and tears it down after the test, even if the test failed. Fixtures are lazy: if a test does not ask for one, it is not created. Built-in fixtures include `page`, `context`, `browser` and `request`. You add your own with `test.extend`, and then export that `test` for all your spec files.

**Follow-up they'll ask:** Where does teardown code go? After `await use(value)` inside the fixture function.
</details>

### Q5 `[2-4]` Explain test-scoped vs worker-scoped fixtures with an example.
<details><summary>Answer</summary>

A test-scoped fixture is created fresh for every test; that is the default. A page object or a seeded order should be test-scoped, so tests do not affect each other. A worker-scoped fixture, declared with `{ scope: 'worker' }`, is created once per worker process and shared by all tests that run in that worker. I use it for expensive things that are safe to share, like a per-worker test account or a database connection. In a lab I logged setup with the worker index: with one worker the fixture ran once for three tests; with three workers it ran three times. Changing it to test scope made setup run before every test.

**Follow-up they'll ask:** Can a worker fixture use `page`? No. It lives longer than any test, so it can only depend on other worker-scoped fixtures, such as `browser`.
</details>

### Q6 `[2-4]` Why prefer fixtures over `beforeEach` hooks?
<details><summary>Answer</summary>

Fixtures are reusable across files, while hooks are tied to a file or `describe` block and get copied around. Fixtures are lazy, so a test only pays for the setup it asks for; `beforeEach` runs for every test in its scope. Fixtures keep setup and teardown together and teardown always runs. They are typed and composable: `seedOrder` can depend on `apiClient`, which depends on `request`. And the test signature documents what the test needs. I still use a small `beforeEach` for file-local steps like `page.goto('/')`.

**Follow-up they'll ask:** How often does `beforeAll` run? Once per worker that runs tests from that group, and again after a worker restarts following a failure, not once per suite.
</details>

### Q7 `[2-4]` Write a fixture that seeds data through the API and cleans it up.
<details><summary>Answer</summary>

I make the fixture return a function, so a test can create as many items as it needs. Inside, I keep a list of created IDs. The function posts a builder-made object with `request.post`, asserts 201, records the ID and returns the item. After `await use(fn)`, I loop over the IDs and delete each one, accepting 204 or 404. Because cleanup lives after `use`, it runs even when the test fails. Names come from the builder with the worker index and a counter, so parallel tests never collide. The full code is in [Lab 4](./labs.md#lab-4-data-builders-api-seeding-with-cleanup-and-data-driven-tests).

**Follow-up they'll ask:** What if cleanup itself fails? Do not let it hide the test result; log it, use `Promise.allSettled` for many deletes, and have a sweeper job remove leftovers by name prefix.
</details>

---

## Parallelism and sharding

### Q8 `[0-2]` What is a worker in Playwright?
<details><summary>Answer</summary>

A worker is a separate Node.js process that runs tests. Playwright starts several workers, by default about half the CPU cores, and hands each one tests to run. Each worker has its own browser, and each test gets its own fresh browser context, so cookies and storage are not shared between tests. Because workers are separate processes, a variable in one worker is not visible in another. After a test fails, Playwright replaces that worker with a fresh one.

**Follow-up they'll ask:** How do you run with one worker for debugging? `npx playwright test --workers=1`, often with `--headed` or `--debug`.
</details>

### Q9 `[2-4]` What do `fullyParallel` and serial mode do? When would you use serial?
<details><summary>Answer</summary>

By default, different files run in parallel but tests inside one file run in order in one worker. `fullyParallel: true` lets individual tests from the same file run in parallel too, which balances load better and enables test-level sharding. `test.describe.configure({ mode: 'serial' })` forces tests in a group to run in order; if one fails, the rest are skipped, and a retry reruns the whole group. I avoid serial mode because it means tests depend on each other. The rare valid case is one long user journey split into steps for readability, and even then `test.step` inside one test is usually better.

**Follow-up they'll ask:** How do you find hidden dependencies? Run with `--shuffle` and with high worker counts, and run single tests alone with `-g`.
</details>

### Q10 `[2-4]` How does sharding work, and how do you get one report from many shards?
<details><summary>Answer</summary>

`--shard=1/4` tells Playwright to run only the first quarter of the tests; four CI machines each run one shard in parallel. With `fullyParallel` the split is by test, otherwise by file, and it is by count, not by duration, so a slow file can unbalance shards. Project dependencies like a login setup run in each shard that needs them. Each shard writes a `blob` report; a final CI job downloads them all and runs `npx playwright merge-reports --reporter html ./all-blob-reports` to produce one HTML report. Then the triager has one place to look.

**Follow-up they'll ask:** Workers or shards first? Workers first, up to what one machine and the environment can handle; shards when a single machine is the limit.
</details>

### Q11 `[4-5]` The regression suite takes 60 minutes. Your target is 10. What is your plan?
<details><summary>Answer</summary>

First I measure: the slowest tests and setup steps from the JSON or HTML report, how many tests log in through the UI, how many hard waits exist, worker utilisation and environment response times. The usual big wins are reusing `storageState` instead of UI login, seeding data through the API, and removing hard waits. Then I look at the pyramid: end-to-end tests that only check validation or calculations move down to API or component tests. Then parallelism: fix isolation so `fullyParallel` is safe, raise workers to what the environment can handle, and shard with merged reports. Finally I split pipelines: a fast smoke set on every pull request and the full suite on merge or on a schedule. I track duration weekly so it does not creep back.

**Follow-up they'll ask:** What if the environment is the bottleneck? More parallelism only adds flakiness. Work with the platform team on capacity, or use ephemeral environments per pipeline.
</details>

---

## Retries, flaky tests and tags

### Q12 `[0-2]` What are retries, and what does "flaky" mean in the Playwright report?
<details><summary>Answer</summary>

Retries rerun a failed test up to a set number of times, configured with `retries` or `--retries`. If a test fails and then passes on a retry, Playwright marks it "flaky" rather than "passed". A flaky test gives different results on the same code, usually because of timing, shared data or an unstable environment, and sometimes because of a real race condition in the product. Teams commonly use retries only in CI. Retries keep the pipeline moving, but each flaky result still needs investigation.

**Follow-up they'll ask:** How do you get evidence for a flaky failure? `trace: 'on-first-retry'` records a trace for the retry; `retain-on-failure` keeps traces of failed attempts.
</details>

### Q13 `[2-4]` How do you use tags to build different pipelines?
<details><summary>Answer</summary>

I tag tests in their details, for example `test('checkout', { tag: '@smoke' }, ...)`, available since Playwright 1.42. Then the pipeline selects with `--grep @smoke` or excludes with `--grep-invert @slow`. A typical setup: `@smoke` runs on every pull request in a few minutes, the full regression runs on merge to main, and `@prod-safe` tests (read-only, no data creation) are the only ones allowed against production. I keep the tag list small and documented, because tags are a contract between the suite and the pipelines, and unreviewed tags turn into noise.

**Follow-up they'll ask:** Tags or projects? Tags select which tests run; projects change how tests run (browser, role, environment). They combine well.
</details>

### Q14 `[4-5]` Write a flaky-test policy for an engineering org.
<details><summary>Answer</summary>

The goal is to keep pipelines trustworthy without hiding real bugs. Retries are allowed in CI with a small limit, and every flaky result is recorded per test. A test that crosses a threshold (for example, flaky in several runs in a week; the number is the team's choice) is quarantined: tagged, removed from the merge gate but still run, with an owner and a deadline. The owner diagnoses from the trace: test bug, product bug, or environment issue, each going to the right team. Critical paths run with `--fail-on-flaky-tests`, so pass-on-retry fails there. We report flaky rate and quarantine age to the teams every week, because what is not visible does not get fixed.

**Follow-up they'll ask:** What if nobody fixes quarantined tests? Expiry: after the deadline the test is either fixed or deleted with sign-off, because a test nobody trusts has no value.
</details>

---

## Authentication

### Q15 `[0-2]` Why should tests not log in through the UI every time?
<details><summary>Answer</summary>

Login through the UI is slow and is the same flaky step repeated in every test. If the login page has a problem, every test fails and the report becomes noise. Instead, we log in once, save the browser state (cookies and local storage) to a file with `storageState`, and start each test already signed in. We still keep a few dedicated tests for the login page itself. Logging in through the API is even faster when the app supports it.

**Follow-up they'll ask:** Where does the state file go? In a folder like `.auth/` that is in `.gitignore`, because it contains live session tokens.
</details>

### Q16 `[2-4]` How do you set up `storageState` for several roles?
<details><summary>Answer</summary>

I create a setup project with one setup test per role, each logging in and saving to its own file, such as `.auth/admin.json` and `.auth/viewer.json`. Then I either define a project per role with `use: { storageState: '.auth/admin.json' }` and `dependencies: ['setup']`, or switch per file with `test.use({ storageState: ... })`. Credentials come from environment variables. For tests that must start signed out, I use `test.use({ storageState: { cookies: [], origins: [] } })`. If tests change account-level state, each worker gets its own account, created in a worker-scoped fixture.

**Follow-up they'll ask:** Setup project or `globalSetup`? Setup project: it gets fixtures, traces and appears in the report. `globalSetup` runs outside the test runner's tooling.
</details>

### Q17 `[2-4]` Tests randomly land on the login page in CI. How do you debug it?
<details><summary>Answer</summary>

First I check whether the setup project ran in that job: a grep, `--project` filter or `--no-deps` can skip it, and then tests read an old or missing state file. Next I check expiry: if the state file is cached between runs, sessions may expire mid-run. Then I compare domains: a cookie saved for `localhost` is not sent to `127.0.0.1`. Then I look for tests that log out or change the shared account's password while others run, which looks random because it depends on scheduling. Finally I check whether the app keeps its session in `sessionStorage`, which `storageState` does not capture. The trace of the failing test shows whether the cookie was present.

**Follow-up they'll ask:** How do you make it fail clearly? End the setup test with an assertion that the user is signed in, so a bad login fails setup with one clear error instead of many tests failing later.
</details>

---

## Design patterns

### Q18 `[0-2]` What is the Page Object Model?
<details><summary>Answer</summary>

The Page Object Model puts the locators and actions for one page or component into a class. Tests call meaningful methods like `todoPage.add('Buy milk')` instead of repeating selectors. When the UI changes, you fix one place. In Playwright, page objects take the `page` in the constructor and keep locators as `readonly` properties. A good page object has no business assertions; it describes what a user can do on that page, and the test decides what to check.

**Follow-up they'll ask:** Why not put `expect` calls in page objects? The failing check becomes hidden in a helper, and the page object becomes tied to one test's expectations.
</details>

### Q19 `[2-4]` Compare Page Object Model, Screenplay and a fixtures-first approach.
<details><summary>Answer</summary>

POM groups locators and actions per page; it is easy to start and widely known, but tends to bloat into huge classes or deep inheritance. Screenplay models actors with abilities (browse the web, call an API) who perform tasks and ask questions; it scales well for many roles and channels, but has more concepts and is heavier for a small team. Fixtures-first is Playwright-native: small page and component objects, API clients and data helpers are provided as fixtures, and tests declare what they need. My default for a Playwright team is thin page or component objects delivered through fixtures. I would consider Screenplay for a large suite that mixes UI, API and several user roles in one scenario.

**Follow-up they'll ask:** Can you mix them? Yes. Fixtures are the delivery mechanism; what they deliver can be page objects or Screenplay actors.
</details>

### Q20 `[4-5]` You inherit a `BasePage` with 1,500 lines that every page extends. What do you do?
<details><summary>Answer</summary>

I would not rewrite it in one go. First I measure: which methods are used and by whom, which contain assertions, data setup or API calls. Unused methods go first, which is a safe and often large cut. Then I extract real components (header, navigation, tables, modals) into component objects that pages compose, and move data setup into fixtures and business assertions back into tests. I keep the base class only for what every page truly needs, like a readiness wait. New code follows the new structure, old pages migrate when they are touched, and `CODEOWNERS` plus review rules keep the base from growing again.

**Follow-up they'll ask:** How do you prove the refactor did not break anything? The suite itself is the safety net: run it before and after each step, plus `tsc` to catch broken references.
</details>

---

## Test data

### Q21 `[0-2]` What is a test data builder?
<details><summary>Answer</summary>

A builder (or factory) is a function or class that creates a valid test object with sensible defaults, and lets the test override only what matters. For example, `anItem({ priceCents: 1 })` returns a complete item with a unique name and a default price, except the price is 1 cent. Tests become shorter and show their intent, and when the data model gets a new required field, you update one builder instead of every test. Builders also generate unique values so parallel tests do not collide.

**Follow-up they'll ask:** Builder vs fixture? The builder makes the object; a fixture sends it to the API and cleans it up. They work together.
</details>

### Q22 `[2-4]` How do you keep test data isolated when tests run in parallel?
<details><summary>Answer</summary>

Every test creates the data it changes, through the API in a fixture, with unique names that include the worker index and a counter or timestamp. Locators and assertions target that test's own records, not "the first row". Tests that change account-level state get their own account, often one per worker. Shared data is read-only reference data only. Cleanup happens in fixture teardown, plus a scheduled sweeper that deletes old records by prefix. In a lab, making names constant and removing cleanup immediately produced strict mode violations from other tests' leftovers.

**Follow-up they'll ask:** What about a database that cannot be reset? Then uniqueness and ownership matter even more; partition by tenant or prefix so tests never read each other's data.
</details>

### Q23 `[4-5]` Design a test data strategy for local, preview, staging and production environments.
<details><summary>Answer</summary>

Locally and in per-pull-request preview environments, data is created from scratch: seed scripts plus API seeding in fixtures, and the environment is thrown away afterwards. Staging is shared, so tests create uniquely named data, clean up in teardown, and a nightly job sweeps leftovers; reference data (catalogue, tax rules) is loaded from version-controlled seed files. In production we only run `@prod-safe` tests: read-only checks or synthetic test accounts flagged in the system so they are excluded from analytics and billing. Personal data from production is never copied into test environments; if realistic volume is needed, we generate synthetic data. I agree test-only endpoints with developers to make seeding fast and safe.

**Follow-up they'll ask:** Who owns the seed data? The teams that own the services, reviewed like code; the test platform provides the tooling.
</details>

---

## Configuration, secrets and reporting

### Q24 `[0-2]` How do you run the same tests against different environments?
<details><summary>Answer</summary>

Tests use relative paths and fixtures, never full URLs. The config reads an environment variable such as `TEST_ENV` and maps it to a `baseURL`, and other values like timeouts. If the value is unknown, the config throws an error immediately with the list of valid values. Credentials come from environment variables, set by the CI secret store or a local `.env` file that is not committed. Some tests are tagged for where they are safe to run, so destructive tests never run against production.

**Follow-up they'll ask:** Why fail fast on a missing variable? A clear error in the first second beats 200 confusing failures ten minutes later.
</details>

### Q25 `[4-5]` Design secrets handling for a test framework.
<details><summary>Answer</summary>

Secrets live in the CI secret store and reach tests only as environment variables; locally they come from an untracked `.env` or a password manager CLI. Nothing secret is in the repo, including saved `storageState` files. I use dedicated test identities with the least privilege needed, short-lived tokens where possible, and rotate them on a schedule and immediately after any leak. Logs mask secrets. I also remember that traces and HTML reports can capture typed passwords, request headers and cookies, so reports from authenticated runs are stored with restricted access and short retention. Pull requests from forks do not get secrets.

**Follow-up they'll ask:** A token was committed. What now? Revoke it first, because it is already exposed; then clean history and add a secret-scanning check to CI.
</details>

### Q26 `[0-2]` Which reporters does Playwright have and when do you use each?
<details><summary>Answer</summary>

`list`, `line` and `dot` print to the console during a run. `html` builds a browsable report with traces, screenshots and videos, good for local debugging and as a CI artifact. `junit` writes XML that CI systems show in their test tabs. `json` is for custom dashboards. `blob` is for sharded runs, merged later into one report. `github` adds annotations to pull requests. You can use several at once, for example `list` plus `html` plus `junit`. Allure is a popular third-party reporter for history and trends.

**Follow-up they'll ask:** What are traces? A recording of each action with DOM snapshots, network requests and console logs, opened with `npx playwright show-trace` or from the HTML report.
</details>

### Q27 `[2-4]` A test failed in CI and the report has no trace. Why, and how do you fix it?
<details><summary>Answer</summary>

The most common reason is `trace: 'on-first-retry'` with no retries, so no retry ever happened and no trace was recorded. The second is artifacts not uploaded: the upload step ran only on success, or uploaded the wrong folder. Third, `test-results/` is emptied at the start of every run, so a second Playwright command in the same job wiped the first run's files. Fourth, in sharded runs nobody merged the blob reports. The fix is to choose `retain-on-failure` or ensure CI retries, upload `test-results/` and `playwright-report/` with an always-run condition, and merge shard reports.

**Follow-up they'll ask:** Why not `trace: 'on'` always? It slows runs and uses storage; record on failure or on retry.
</details>

### Q28 `[4-5]` Design reporting so failures are triaged quickly across many teams.
<details><summary>Answer</summary>

I design for the person who sees a red build. Every failure links to its trace, screenshot and video, and the report shows environment, commit and browser. Tests carry ownership tags (or folder ownership), so failures route to the right team's channel automatically. Failures are grouped by error message, so one broken login shows as one problem, not 200. Results go to a store with history (Allure, a dashboard from JUnit or JSON), so we can see new failures vs known flaky tests and trends in duration and flaky rate. I measure time from red build to assigned owner, and improve the report where that time is long.

**Follow-up they'll ask:** Do you send every failure to Slack? No, that becomes noise. Send summaries and new failures to the owning team; details stay in the report.
</details>

---

## BDD, data-driven tests and anti-patterns

### Q29 `[0-2]` What is Gherkin?
<details><summary>Answer</summary>

Gherkin is a plain-language format for describing behaviour as scenarios with `Given` (starting state), `When` (action) and `Then` (expected outcome), grouped under a `Feature`. Tools like Cucumber map each step line to a code function, called a step definition. The idea comes from BDD, where product, developers and testers agree on examples before building. A scenario like "Given a cart with a Blue Mug, When I apply an expired coupon, Then I see an error" is readable by non-programmers.

**Follow-up they'll ask:** Is BDD the same as Cucumber? No. BDD is the collaboration practice; Cucumber is one tool that can support it.
</details>

### Q30 `[4-5]` A team wants to adopt Cucumber with Playwright. How do you advise them?
<details><summary>Answer</summary>

I ask who will read and write the feature files. If product owners or business analysts will actively collaborate on scenarios before development, Gherkin can become a useful living specification, and I would keep steps at business level and the step layer thin. If only testers will read them, Cucumber adds a layer of regex-matched steps, shared state between steps and harder debugging, with no extra reader. Then I would recommend plain Playwright tests with good names, `test.step()` for readable reports, and fixtures. For Playwright specifically, a community package (`playwright-bdd`) keeps Playwright's runner and fixtures, which is better than a separate Cucumber runner. I would suggest a time-boxed pilot on one feature with a clear success measure.

**Follow-up they'll ask:** What is the most common BDD failure? UI-level steps ("click the button with id submit") that are neither business-readable nor maintainable.
</details>

### Q31 `[0-2]` How do you write data-driven tests in Playwright?
<details><summary>Answer</summary>

I put the cases in an array, or load them from a JSON or CSV file, and loop over it at the top level of the spec file, calling `test()` once per row. Each test gets a title that includes the data, such as `price 999 cents is shown as $9.99`, so the report shows exactly which case failed. I avoid looping inside one test, because the first failure stops the loop and hides the other cases. For variations like role or locale across many tests, I use option fixtures and projects instead.

**Follow-up they'll ask:** Where do the cases come from? From test design: boundary values and equivalence classes, not random volume.
</details>

### Q32 `[2-4]` Name framework anti-patterns you have seen and what you did about them.
<details><summary>Answer</summary>

Tests depending on each other, which breaks with parallelism and retries; fixed by moving setup into fixtures. Hard waits with `waitForTimeout`, replaced with web-first assertions and waiting for specific responses. UI login in every test, replaced with `storageState`. Huge base page objects with assertions inside, split into components with assertions back in tests. Environment `if` statements inside tests, replaced with config and projects. Catch-all `try/catch` that swallowed failures. And retries used as the flakiness strategy. Where possible I turned each into a lint rule or CI check, so the fix does not depend on memory.

**Follow-up they'll ask:** Which one costs the most? Order-dependent tests, because they block parallelism, which is the main lever for speed.
</details>

---

## Scaling to many teams

### Q33 `[4-5]` Tests in a monorepo next to the code, or in a separate test repository?
<details><summary>Answer</summary>

For tests of one service, I prefer them next to the code: the feature and its tests change in the same pull request, developers run them locally, and CI can run only tests affected by the change. A separate repo makes sense for cross-service end-to-end tests that do not belong to any one service, or when a central team owns them. The cost of separate repos is coordination: two pull requests per change, and versions that drift. In a monorepo, `CODEOWNERS` per folder and a shared framework package keep ownership clear. Many companies end up with both: service-level tests in the service repos and a small cross-service suite elsewhere.

**Follow-up they'll ask:** How do you share the framework across repos? Publish it as a versioned internal package with a changelog and a support window.
</details>

### Q34 `[4-5]` How would you scale one Playwright framework to ten product teams?
<details><summary>Answer</summary>

I treat the framework as an internal product. A small platform group owns the core: base config, auth and data fixtures, reporters, lint rules and CI templates. Teams own their tests and team-specific fixtures in their own folders, extend the base config instead of forking it, and are listed in `CODEOWNERS`. I write contributing guidelines with examples, run short onboarding sessions, and keep a changelog with migration notes for breaking changes. Pipelines run each team's tests by tag or path, failures route to the owning team, and I track adoption, suite duration and flaky rate per team. Teams get freedom inside the guardrails.

**Follow-up they'll ask:** A team wants a different tool, say Cypress. Do you allow it? I would ask what need is unmet; if the reason is real and they accept the cost of their own tooling and reporting integration, it can be fine, but shared reporting and quality standards still apply.
</details>

### Q35 `[4-5]` What goes into contributing guidelines and the code review checklist for tests?
<details><summary>Answer</summary>

Guidelines cover folder layout, file and test naming, the allowed tags, how to add a fixture or page object, locator priorities (roles and test ids before CSS), data rules (builders, API seeding, cleanup), and what never to commit (`test.only`, secrets, reports). The review checklist asks: does the test fail when the feature breaks? Can it run alone and in parallel? Is the assertion meaningful and in the test? Does it reuse existing fixtures? Are there hard waits or conditionals? What does it add to runtime, and is this the right level (UI vs API)? Most of these are automated with lint rules and CI checks, so reviewers focus on intent.

**Follow-up they'll ask:** How do you get developers to follow it? Make the right way the easy way: templates, generators, examples, and automated checks rather than long documents.
</details>

### Q36 `[4-5]` How do you measure whether a test framework is successful?
<details><summary>Answer</summary>

I look at signals for each user of the framework. For authors: time for a new joiner to write a first passing test, and how much code a typical new test needs. For pipelines: suite duration, flaky rate, and how often the framework itself breaks a build. For triagers: time from red build to a known cause and owner. For the business: escaped defects in areas the suite covers, and whether teams trust the suite enough to gate merges on it. I avoid vanity numbers like test count or raw coverage percentage on their own. I review these with teams regularly and pick the worst one as the next improvement.

**Follow-up they'll ask:** Is 100% automation a goal? No. The goal is fast, trusted feedback on the risks that matter; some checks are better done by exploration or at lower levels.
</details>
