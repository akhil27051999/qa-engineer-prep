# Programming for QA: interview questions

> 36 questions on TypeScript, async code, Node and npm, OOP, data handling, Python, Git, clean test code and coding rounds. Split evenly: 12 `[0-2]`, 12 `[2-4]`, 12 `[4-5]`.

Answers are written the way you would say them out loud. Practise saying them, then open the block and compare.

---

## TypeScript and types

### Q1 `[0-2]` Why write tests in TypeScript instead of plain JavaScript?
<details><summary>Answer</summary>

TypeScript adds types on top of JavaScript, so many mistakes show up in the editor instead of in a failed run. If an API field is renamed, every test that uses the old name gets a red underline. Autocomplete on page objects and fixtures makes writing tests faster for the whole team. Playwright supports TypeScript out of the box, so there is no extra build step. One thing to know: Playwright and tsx strip the types without checking them, so we also run `tsc --noEmit` in CI to actually catch type errors.

**Follow-up they'll ask:** Does TypeScript check API responses at runtime? No. Types disappear when the code runs. To check a response shape you need a runtime check, like a JSON schema validation.
</details>

### Q2 `[0-2]` What is the difference between `type` and `interface`, and what is a union type?
<details><summary>Answer</summary>

Both describe the shape of an object, and for test data either works. `interface` can be extended and merged; `type` can also describe unions, tuples and other combinations. A union type lists the allowed values, for example `type Role = 'admin' | 'editor' | 'viewer'`. If someone writes `'superuser'`, the compiler rejects it. I use unions for environments, roles and statuses, so typos become compile errors rather than test failures.

**Follow-up they'll ask:** What does `?` mean on a field? The field is optional and may be `undefined`, so you read it with `user.tags?.length ?? 0`.
</details>

### Q3 `[2-4]` What does `const user = (await res.json()) as User` actually guarantee?
<details><summary>Answer</summary>

Nothing at runtime. `as` is a type assertion: it tells the compiler "trust me", but no check happens. If the API drops a field, the test still compiles and then fails somewhere later with `undefined`, far from the real cause. When the shape matters, I validate it at the boundary, with a JSON schema or a schema library, and then the type is backed by a real check. I also assert the status code before parsing, so an HTML error page does not turn into a confusing JSON parse error.

**Follow-up they'll ask:** `unknown` vs `any`? `unknown` forces you to narrow the value before using it; `any` switches the checker off. Prefer `unknown` for data you have not validated.
</details>

### Q4 `[2-4]` Write a small generic helper and explain why it is generic.
<details><summary>Answer</summary>

A typical one is `function firstOrThrow<T>(items: T[], label: string): T`. It throws a clear error if the list is empty and otherwise returns the first item. Because it is generic, if I pass a `User[]` I get a `User` back, with autocomplete, and if I pass `Order[]` I get an `Order`. Without the generic I would write `any` and lose type safety. Other common generic helpers in test code are `retry<T>(fn)` and `api.get<T>(path)`.

**Follow-up they'll ask:** What are `Partial<T>` and `Record<K, V>` for? `Partial<User>` makes every field optional, which is perfect for builder overrides. `Record<string, number>` types a lookup object.
</details>

### Q5 `[4-5]` You inherit an 800-test JavaScript suite. How do you move it to strict TypeScript without stopping delivery?
<details><summary>Answer</summary>

I would do it in stages rather than a big-bang rewrite. First, add `tsconfig.json` with `allowJs` and `checkJs: false`, so TypeScript can live next to JavaScript. Second, convert the shared layer first (fixtures, page objects, API clients), because every test benefits from typed helpers. Third, convert tests folder by folder, and turn on `strict` per folder or with a baseline of known errors so new code is strict from day one. I add `tsc --noEmit` to CI early so the error count can only go down. I measure progress (files converted, `any` count) and keep feature work flowing in parallel.

**Follow-up they'll ask:** How do you stop people adding new `any`? ESLint rule `@typescript-eslint/no-explicit-any` as an error for new files, warnings for old ones.
</details>

### Q6 `[4-5]` Should test types be hand-written or generated from the API spec?
<details><summary>Answer</summary>

When the team has an OpenAPI spec, I prefer generating types from it. Then the tests and the service agree by construction, and a breaking change in the spec breaks the test build immediately. Hand-written types drift: someone renames a field in the service and the test types still compile. The trade-off is tooling: generation needs to run in CI, and a wrong spec produces wrong types. So I pair generated types with runtime schema validation of responses, which catches the case where the service does not match its own spec.

**Follow-up they'll ask:** What if there is no spec? Start with hand-written types for the endpoints you test most, and push for a spec as part of contract testing.
</details>

---

## Async code and promises

### Q7 `[0-2]` What is a Promise, and what does `await` do?
<details><summary>Answer</summary>

A Promise is an object for a value that will be ready later, such as an HTTP response or a browser action. It ends in one of two states: resolved with a value or rejected with an error. `await` pauses the current `async` function until the promise settles and then gives you the value, or throws the error. Almost every Playwright call returns a promise, so almost every line in a test starts with `await`. Only the current function pauses; Node keeps running other work.

**Follow-up they'll ask:** What does an `async` function return? Always a Promise, even if you `return 5`.
</details>

### Q8 `[0-2]` What happens if you forget `await` before a Playwright `expect`?
<details><summary>Answer</summary>

The assertion starts but the test does not wait for it. The test function can finish and report a pass before the check completes. If the check later fails, the error may appear outside the test or be attributed to another test, often as "Target page, context or browser has been closed". So the test passes while checking nothing. The fix is to `await` every web-first assertion, and the guardrail is the ESLint rule `no-floating-promises`. I also make each new test fail once on purpose to prove it can fail.

**Follow-up they'll ask:** Which `expect` calls do not need `await`? Plain value assertions like `expect(count).toBe(3)` are synchronous. Web-first assertions on locators or pages (`toBeVisible`, `toHaveText`) are async and need `await`.
</details>

### Q9 `[2-4]` Why does `items.forEach(async (i) => await api.delete(i))` not work, and what do you use instead?
<details><summary>Answer</summary>

`forEach` calls the callback and ignores what it returns. The callback returns a promise, so all deletes start and `forEach` finishes immediately without waiting. The test or teardown moves on, and some deletes may never finish before the process ends. If I need them in order I write `for (const i of items) await api.delete(i)`. If they can run in parallel I write `await Promise.all(items.map((i) => api.delete(i)))`. For cleanup I prefer `Promise.allSettled` so one failed delete does not abandon the rest.

**Follow-up they'll ask:** When is sequential better? When order matters (delete child before parent) or when the server rate-limits.
</details>

### Q10 `[2-4]` `Promise.all`, `Promise.allSettled`, `Promise.race`: when would you use each in tests?
<details><summary>Answer</summary>

`Promise.all` runs things in parallel and rejects as soon as one fails; I use it for setup where every step must succeed, like creating three users. `Promise.allSettled` waits for all and tells me which succeeded and which failed; it is ideal for cleanup. `Promise.race` settles with whichever finishes first; it is occasionally used for a custom timeout. In Playwright, a common pattern is `Promise.all([page.waitForResponse(...), button.click()])`, or starting `waitForResponse` before the click and awaiting it after, so you do not miss a fast response.

**Follow-up they'll ask:** Why start the wait before the click? If the response arrives before you begin waiting, the wait never sees it and times out.
</details>

### Q11 `[2-4]` A test fails about one run in ten with "Target page, context or browser has been closed". Walk me through it.
<details><summary>Answer</summary>

That message means some code touched the page after the test (and its page) had ended. My first suspect is a missing `await`, so I search the failing test and its helpers for un-awaited Playwright calls and assertions, and run ESLint with `no-floating-promises`. Second, I check for event handlers like `page.on('response', async ...)` that do async work after the test finishes. Third, I look at the trace for the failing run to see which action was still running. I reproduce with `--repeat-each=20` to confirm the fix. Usually it is one missing `await` in a helper used by many tests, which is why the failure moves around.

**Follow-up they'll ask:** Would retries fix it? Retries would hide it. The code is wrong; a retry only makes the report green.
</details>

### Q12 `[4-5]` Explain the event loop and how it relates to flaky tests.
<details><summary>Answer</summary>

Node runs JavaScript on one thread. When it finishes the current piece of code, it first runs all microtasks (promise callbacks and `await` continuations), then takes the next macrotask (a timer, an I/O callback) and repeats. Network and browser work happen outside that thread and come back as callbacks. Flakiness comes from code that assumes an order that is not guaranteed: for example, a test that assumes a response handler ran before the next line, or a fixed `setTimeout` that is long enough on a laptop and too short on a loaded CI runner. The cure is to wait for the condition (a response, a locator state), never for time. And because Playwright workers are separate processes, module-level state is not shared between them, which explains "passes alone, fails in parallel" bugs.

**Follow-up they'll ask:** Does `await` block other tests? No. Other workers are separate processes, and inside one worker only the current async function pauses.
</details>

---

## Error handling

### Q13 `[2-4]` When should test code catch an error?
<details><summary>Answer</summary>

Rarely. An uncaught error fails the test, and that is usually what you want. I catch only when I can do something useful: add context and rethrow, retry an error I have classified as transient, or treat a specific expected error as part of the test (for example, a 404 after deletion). I narrow the error with `instanceof` before reading its fields, because `catch (err)` gives `unknown`. I never write an empty `catch {}`, which turns a bug into a green test. Cleanup belongs in `finally` or fixture teardown, not in a catch.

**Follow-up they'll ask:** How do you add context without try/catch? Use the message argument: `expect(total, 'cart total after coupon').toBe(1250)`, or `test.step('apply coupon', ...)` so the report shows where it failed.
</details>

### Q14 `[4-5]` Design a retry policy for the API helpers in a shared framework.
<details><summary>Answer</summary>

I would retry only at the HTTP helper level, never around assertions. Retry only idempotent requests (GET, PUT, DELETE) by default, and only on transient signals: connection resets, timeouts, 502/503/504, and 429 with a `Retry-After`. Use a small number of attempts with backoff and jitter, and log every retry with the URL and status, so a growing retry rate is visible as a signal about the environment. POSTs are not retried unless the API supports idempotency keys. Test-level retries in Playwright stay low and every "flaky" result is tracked, because a retry that passes still means something is wrong.

**Follow-up they'll ask:** Why not just retry everything three times? It hides real defects, triples the time to fail, and can create duplicate data on non-idempotent calls.
</details>

---

## Node, npm and modules

### Q15 `[0-2]` What is the difference between `npm install` and `npm ci`, and why commit the lockfile?
<details><summary>Answer</summary>

`package.json` lists dependencies with version ranges. `package-lock.json` records the exact versions that were installed. `npm install` can update the lockfile; `npm ci` installs exactly what the lockfile says, removes any existing `node_modules` first, and fails if `package.json` and the lockfile disagree. So pipelines use `npm ci`, which gives every run the same versions. Committing the lockfile is what makes "works on my machine" and "works in CI" the same thing.

**Follow-up they'll ask:** `dependencies` vs `devDependencies`? Test tools such as `@playwright/test`, `typescript` and `tsx` go in `devDependencies` because they are not needed to run the product.
</details>

### Q16 `[2-4]` Tests pass on your Mac but CI fails with `Cannot find module './pages/LoginPage'`. What do you check?
<details><summary>Answer</summary>

First, file name case. macOS file systems are usually case-insensitive and Linux CI runners are case-sensitive, so `LoginPage` vs `loginPage.ts` works locally and fails in CI. I check with `git ls-files | grep -i loginpage` to see what Git actually stored. Second, the relative path after a recent move. Third, whether a package was installed by hand locally but never added to `package.json`. Fourth, ESM settings: with `NodeNext` resolution, plain Node needs file extensions on relative imports. To prevent it, I run `tsc --noEmit` in CI, which reports unresolved imports, and use one naming style.

**Follow-up they'll ask:** How do you rename only the case on macOS? Two steps: `git mv LoginPage.ts tmp.ts && git mv tmp.ts login-page.ts`.
</details>

### Q17 `[4-5]` How do you manage Playwright and other dependency upgrades for a framework used by many teams?
<details><summary>Answer</summary>

Pin exact versions of the runner, because a Playwright upgrade also changes the bundled browsers and can change behaviour. Upgrades go through an automated bot (Renovate or Dependabot) into a branch that runs the full suite, and I read the release notes for breaking changes. If the framework is a shared package, I version it with semver and write a changelog, so teams can upgrade on their own schedule within a support window. I keep the number of shared dependencies small, since every one is an upgrade cost for every team. A canary team upgrades first before everyone else.

**Follow-up they'll ask:** What if one team cannot upgrade? Support the previous minor version for a fixed period, then help them migrate; do not fork the framework.
</details>

---

## Classes and OOP

### Q18 `[0-2]` Explain the four OOP pillars with test-code examples.
<details><summary>Answer</summary>

Encapsulation: a page object keeps its locators private and exposes actions like `login(user)`, so tests do not depend on selectors. Abstraction: an API client offers `createOrder(data)` and hides headers, URLs and retries. Inheritance: a `TokenClient` extends a base `ApiClient` and reuses its `get` method. Polymorphism: different clients override `headers()`, and code that calls `client.get()` works with any of them. In interviews I always give test examples rather than animals and shapes, because it shows I have used them.

**Follow-up they'll ask:** Is inheritance always good for page objects? No, deep chains become hard to change; composition is usually better. That is the next question.
</details>

### Q19 `[0-2]` What do `private`, `protected` and `readonly` do, and why use them in a page object?
<details><summary>Answer</summary>

`private` means only the class itself can use the member. `protected` means the class and its subclasses can. `readonly` means the value cannot be reassigned after construction. In a page object I make locators `readonly` and keep internal helpers `private`, so tests use the public actions and do not reach into selectors. That way, when the UI changes, I fix one class instead of many tests. TypeScript parameter properties make this short: `constructor(private readonly page: Page) {}`.

**Follow-up they'll ask:** Are these checks enforced at runtime? No, they are compile-time only in TypeScript. JavaScript `#private` fields are enforced at runtime.
</details>

### Q20 `[2-4]` Inheritance or composition for page objects?
<details><summary>Answer</summary>

I default to composition. A `CheckoutPage` *has* a `Header` and a `CartSummary` component, rather than extending a `BasePage` that keeps growing. Inheritance couples every page to the base class: a change to `BasePage` touches every page, and the base becomes a dumping ground for unrelated helpers. Composition matches how the UI is built from components, and components can be reused on any page. A thin base class is fine for truly shared things, like a `goto()` that waits for the page to be ready. In Playwright, fixtures make composition easy, because each test asks only for the pieces it needs.

**Follow-up they'll ask:** Signs your base page is too big? It has methods only one page uses, or it imports test data and API clients.
</details>

### Q21 `[4-5]` Which SOLID principles actually matter in test code?
<details><summary>Answer</summary>

Single responsibility matters most: a page object models a page, an API client talks to an API, a builder makes data, and none of them asserts business rules or seeds data on the side. Dependency inversion shows up as fixtures: tests depend on an injected `apiClient`, not on a concrete URL or a global, so the same test runs against local and staging. Open/closed appears when you add a new environment or reporter through config without changing tests. Liskov and interface segregation matter less day to day. I would rather show one concrete example than recite all five.

**Follow-up they'll ask:** Can you over-engineer a framework with SOLID? Yes. Interfaces for everything and factories for one implementation make tests harder to read. Abstraction should follow a real second use.
</details>

---

## Data, JSON, regex and traps

### Q22 `[0-2]` Given a JSON list of products, how would you check that all prices are positive and count products per category?
<details><summary>Answer</summary>

For "all positive" I use `every`: `expect(products.every((p) => p.price > 0)).toBe(true)`, or better, find the offenders with `filter` and assert that list is empty, so the failure message shows which products are wrong. For counts per category I use `reduce` into an object or a `Map`: for each product, increment the count for its category. `map` extracts one field, `find` gets the first match, `some` answers "is there any". I would also check the list is not empty, because `every` on an empty list returns `true`.

**Follow-up they'll ask:** Why does `[10, 9, 1, 100].sort()` return `[1, 10, 100, 9]`? The default sort compares values as strings. Numbers need `sort((a, b) => a - b)`, and sort a copy so you do not mutate the original.
</details>

### Q23 `[2-4]` Write a regex to check an order confirmation like `Order ORD-2024-000123 confirmed`. What are the pitfalls?
<details><summary>Answer</summary>

`/^Order ORD-\d{4}-\d{6} confirmed$/` checks the exact format. In Playwright I can pass the regex directly: `await expect(page.getByTestId('status')).toHaveText(/ORD-\d{4}-\d{6}/)`. Pitfalls: without `^` and `$`, a pattern matches any string that contains it. `.*` is greedy and can match too much; use `.*?` or a narrower class. A regex with the `g` flag remembers `lastIndex`, so calling `.test()` twice on the same string can give `true` then `false`. And when building a regex from user text, escape special characters like `+` and `(`.

**Follow-up they'll ask:** How do you extract the ID? `text.match(/ORD-\d{4}-\d{6}/)?.[0]`, or a named group `(?<id>...)` and read `match.groups.id`.
</details>

### Q24 `[4-5]` Your suite has date and money assertions failing intermittently across regions. How do you make it robust?
<details><summary>Answer</summary>

For dates, I make time explicit. I set `TZ=UTC` for the Node process and `timezoneId` and `locale` in the Playwright config, so laptops and CI agree. Tests compare dates in UTC or ISO strings with `Z`, and date-dependent UI uses `page.clock` to freeze time instead of relying on "today". I add one extra run in a non-UTC timezone for date-heavy features to catch real product bugs. For money, expected values are computed in integer cents, compared as the formatted string the user sees, and the rounding rule is agreed with product and written as a test. I put both into shared helpers so individual tests cannot get it wrong.

**Follow-up they'll ask:** Should the tests really run in UTC if users are in India? Run most tests in a fixed zone for stability, and have targeted tests for user-timezone behaviour, because that is a feature to test, not noise.
</details>

---

## Python

### Q25 `[0-2]` Read this pytest test: what are the fixture and `parametrize` doing?
<details><summary>Answer</summary>

Given a fixture `api` with `scope="session"` that creates a `requests.Session` and `yield`s it, and a test decorated with `@pytest.mark.parametrize("post_id", [1, 50, 100])`: the fixture is created once for the whole run, injected into any test that names `api` as a parameter, and closed after the `yield` when the run ends. `parametrize` turns one test function into three test cases, one per value, and the report names each one (`test_existing_posts[50]`). pytest finds tests by the `test_` prefix. Plain `assert` works because pytest rewrites it to show both values on failure.

**Follow-up they'll ask:** What is the Playwright equivalent of a session-scoped fixture? A worker-scoped fixture, created once per worker process.
</details>

### Q26 `[2-4]` What mistakes do people make with `requests` in API tests?
<details><summary>Answer</summary>

The biggest is no timeout: `requests` waits forever by default, so one stuck server hangs the CI job. I always pass `timeout=`. Second, creating a new connection for every call instead of using a `Session`, which is slower and repeats headers. Third, parsing JSON before checking the status code, which turns a 502 HTML page into a confusing decode error. Fourth, using `data=` instead of `json=` for JSON bodies, which sends form-encoded data. Fifth, hard-coding tokens in the test file instead of reading them from environment variables.

**Follow-up they'll ask:** What does `resp.raise_for_status()` do? It raises an `HTTPError` for 4xx and 5xx responses; fine in helpers, but in tests an explicit status assertion gives a clearer message.
</details>

### Q27 `[4-5]` When would you choose Python over TypeScript for a test suite?
<details><summary>Answer</summary>

I choose the language that fits the system under test and the people who will maintain it. For browser UI with Playwright, TypeScript has the most complete ecosystem and matches the front-end team. For data pipelines, ETL checks and backend services written in Python, pytest fits better: the data libraries are there and backend engineers can review and contribute. Running two languages has a cost: two sets of helpers, two CI setups, two skill sets. So I avoid splitting without a clear reason, and I share contracts (OpenAPI specs, test data definitions) instead of duplicating helper code across languages.

**Follow-up they'll ask:** Would you rewrite a working Python suite in TypeScript for consistency? Not by default. Only if maintenance cost or hiring is a real problem, and then gradually.
</details>

---

## Git

### Q28 `[0-2]` Walk me through adding a new test with Git.
<details><summary>Answer</summary>

I update main with `git switch main && git pull`, then create a branch: `git switch -c test/coupon-expiry`. I write the test, run it locally, and check `git status` and `git diff` to make sure only intended files changed, with no reports, traces or `.env` files. I stage with `git add -p` to review each change, commit with a clear message like `test: cover expired coupon at checkout`, push, and open a pull request. CI runs the suite and a reviewer approves before merge. If main moved, I rebase or merge per the team's rule and rerun the tests.

**Follow-up they'll ask:** You committed a secret by mistake. Now what? Rotate the secret first, because it is already exposed. Then remove it from history and add the file to `.gitignore`.
</details>

### Q29 `[2-4]` A test started failing sometime in the last 200 commits. How do you find the cause quickly?
<details><summary>Answer</summary>

I use `git bisect`. I mark the current commit bad and a known passing commit good: `git bisect start HEAD <good-sha>`. Then `git bisect run <command>` runs my test at each step; exit code 0 means good, non-zero means bad. Git halves the range each time, so 200 commits need about 8 runs. The test must be deterministic, otherwise bisect points at the wrong commit. I finish with `git bisect reset` and share the commit with its author.

**Follow-up they'll ask:** What if the test file did not exist in older commits? Keep the check script outside the tracked files (untracked or in another folder) so it survives checkouts.
</details>

### Q30 `[4-5]` What rules would you set for how test code is changed and reviewed?
<details><summary>Answer</summary>

Tests ship in the same pull request as the feature when possible, so the change and its proof are reviewed together. Shared framework code (fixtures, config, page objects used by many teams) has owners through `CODEOWNERS`, so changes there get reviewed by people who understand the impact. CI blocks merge on typecheck, lint and the relevant test stage; `forbidOnly` stops a stray `test.only`. Reviewers look at test intent, isolation and flakiness risk, not only style. I keep history clean with small commits and descriptive messages so bisect and blame stay useful.

**Follow-up they'll ask:** Who reviews tests written by developers? Both a developer and someone with testing focus for risky areas; the goal is shared ownership, not a QA gate.
</details>

---

## Clean test code

### Q31 `[2-4]` DRY or DAMP for test code?
<details><summary>Answer</summary>

DRY means "don't repeat yourself"; DAMP means "descriptive and meaningful phrases". For tests I lean DAMP: a reader should understand what a test does and why it failed without opening five helper files. I extract mechanics (login, data seeding, locators) into fixtures and page objects, because those change together. I keep intent in the test: the important input values and the assertion. A test that calls `runScenario(cfg[7])` is perfectly DRY and useless when it fails at 2 a.m.

**Follow-up they'll ask:** Should assertions live in page objects? Mostly no. Keep business assertions in the test so the failing check is visible; simple "page is loaded" waits in the page object are fine.
</details>

### Q32 `[4-5]` A junior's tests are full of `waitForTimeout`, un-awaited calls and `if` statements. How do you raise the bar for the whole team?
<details><summary>Answer</summary>

I start with a conversation, not a rejected pull request: I pair on one test, show why `waitForTimeout(3000)` is both slow and flaky, and replace it with a web-first assertion. Then I make the standard automatic so nobody has to remember it: ESLint rules for floating promises, a ban on `waitForTimeout` and conditionals in tests, `forbidOnly` in CI. I write a short "how we write tests" page with good and bad examples from our own code. In review I point to the guideline instead of personal preference. I track flaky-test counts so the team sees the effect.

**Follow-up they'll ask:** What if the `if` handles a real difference between environments? Make it explicit with config or a separate project, or `test.skip(condition, 'reason')`, rather than branching inside the test.
</details>

---

## Coding rounds

### Q33 `[0-2]` What is Big-O? Give an O(n) and an O(n^2) example.
<details><summary>Answer</summary>

Big-O describes how the work grows as the input grows, ignoring constant factors. O(n) means one pass: counting characters in a string with a `Map`. O(n^2) means a nested loop over the same data: checking for duplicates by comparing every pair. For 10 items it does not matter; for 100,000 rows in a data check, O(n^2) is about 10 billion comparisons and O(n) is 100,000. Map and Set lookups are O(1) on average, which is why they turn many O(n^2) solutions into O(n). Sorting is O(n log n).

**Follow-up they'll ask:** What is the space cost of the Map solution? O(n) extra memory; you trade memory for speed.
</details>

### Q34 `[0-2]` Find the first non-repeating character in a string. Talk through it.
<details><summary>Answer</summary>

I ask about edge cases first: empty string, all repeating, case sensitivity, spaces. Then two passes: first count every character in a `Map`; second, walk the string (or the Map, which keeps insertion order) and return the first character with count 1, or `null`. That is O(n) time and O(k) space for k distinct characters. I test it out loud: `'swiss'` gives `'w'`, `'aabb'` gives `null`, `''` gives `null`. The naive version checks each character against all others, which is O(n^2).

**Follow-up they'll ask:** How would you test this function in a real suite? A table of input/expected pairs covering empty, one character, all same, mixed case and Unicode, run as one test per row.
</details>

### Q35 `[4-5]` You need to verify that a 1-million-row export matches the database. How do you approach it?
<details><summary>Answer</summary>

Comparing every row against every other row is O(n^2) and not an option. I would load one side into a `Map` keyed by the primary key (O(n) time and memory), then stream the other side and look each row up in O(1), collecting missing, extra and mismatched rows. If memory is tight, I sort both sides by key and walk them together, a merge-style comparison in O(n log n). For a quick first signal I compare counts and a checksum per column or per key range, then drill into the ranges that differ. I report a summary plus a sample of mismatches rather than a million lines.

**Follow-up they'll ask:** Floats and timestamps differ slightly between systems. Now what? Normalise before comparing: round to the agreed precision, convert times to UTC, trim strings, and document each normalisation.
</details>

### Q36 `[4-5]` You are on the hiring panel for an SDET. How would you assess coding skill?
<details><summary>Answer</summary>

I want to see the coding an SDET does daily, not puzzle speed. A good exercise is a small, realistic task: parse a log and count errors per endpoint, or write a helper plus its tests, then extend it with a new requirement. I look for clarifying questions, edge cases named before coding, readable names, tests they write unprompted, and how they react when I point out a bug. I keep the bar for algorithms at strings, arrays, maps and basic complexity. A short review of a flawed test (missing await, hard wait, hidden assertion) is one of the best signals, because it tests judgment as well as syntax.

**Follow-up they'll ask:** Take-home or live? Short live sessions with a realistic task respect the candidate's time; if take-home, keep it under two hours and discuss it together afterwards.
</details>
