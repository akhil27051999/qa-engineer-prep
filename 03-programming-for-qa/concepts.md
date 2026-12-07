# Programming for QA: concepts

> The programming an SDET is judged on: TypeScript for test code, Node, async/await, enough Python for pytest + requests, Git, regex, clean test code and coding-round basics. Weighted to `[0-2]` and `[2-4]`, with the senior angle in every section.

Code in this domain was run on Node 26, TypeScript 7.0 and tsx 4. The language features shown are older than those versions and behave the same on Node 20+ and TypeScript 5.x unless a section says otherwise.

---

## 1. How your TypeScript test actually runs `[0-2]`

**The idea.** Node runs JavaScript, not TypeScript. Something has to remove the types first. There are two very different jobs here, and people mix them up:

```
             your-test.ts
                  |
     +------------+-------------+
     |                          |
 TYPE CHECK                 TRANSPILE (strip types)
 tsc --noEmit               tsx / Playwright's loader / esbuild
 "is this code correct?"    "turn it into JS so Node can run it"
 slow, finds bugs           fast, finds NOTHING
     |                          |
 errors, exit code 1        plain JS --> Node runs it
```

- `npx tsx file.ts` strips the types with esbuild and runs the file. It does **not** type-check.
- `npx playwright test` does the same for test files. The Playwright docs say it does not check types and runs tests even with TypeScript errors.
- `npx tsc --noEmit` type-checks the project using `tsconfig.json` and writes no files. This is the step that catches `'user.email' is possibly 'undefined'`.

**Why it matters on a real team.** A typo like `user.nmae` passes `tsx` and fails only when that line runs, sometimes in a nightly job hours later. A `tsc --noEmit` step in CI (a few seconds) catches it on the pull request.

**Common misconceptions.**
- "My tests ran, so the TypeScript is fine." Running proves the paths you hit work. It proves nothing about types.
- "TypeScript checks the API response shape." Types vanish at runtime. `(await res.json()) as User` is a promise you make to the compiler, not a check. Validate the body if you care (see section 7).

**What a senior answer adds.** Put `tsc --noEmit` and ESLint (with `@typescript-eslint/no-floating-promises`) in the pre-merge pipeline, separate from the test run, so a type error fails in seconds instead of after a 20-minute suite. Mention that `strict: true` in `tsconfig.json` is what makes the checker useful.

---

## 2. Types, interfaces, unions and generics `[0-2]`

**The idea.** Types describe the shape of data so the editor and compiler can catch mistakes before the test runs.

```ts
type Role = 'admin' | 'editor' | 'viewer';      // union of literal values

interface User {                                 // object shape
  id: number;
  email: string;
  role: Role;
  tags?: string[];                               // optional: may be undefined
}

function firstOrThrow<T>(items: T[], label: string): T {   // generic: works for any T
  if (items.length === 0) throw new Error(`no ${label} found`);
  return items[0];
}
```

| Tool | Use it for |
|---|---|
| `type` / `interface` | Shapes of test data, API bodies, config. Either works for objects; teams pick one style. |
| Union `'a' \| 'b'` | A fixed set of values: roles, environments, statuses. Typos become compile errors. |
| Optional `?` and `?.` / `??` | Fields that may be missing. `user.tags?.length ?? 0` is safe. |
| `Partial<T>`, `Pick<T, K>`, `Omit<T, K>`, `Record<K, V>` | Builders (`Partial<User>` overrides), lookup maps, payload variants. |
| Generics `<T>` | Helpers that keep the caller's type: `retry<T>()`, `api.get<Post>()`. |
| `unknown` vs `any` | `unknown` forces you to check before use. `any` turns the checker off. |

**Why it matters on a real team.** Typed test data means a renamed API field breaks the build in one place, not 40 tests at runtime. Typed fixtures in Playwright give autocomplete for every test author.

**Common misconceptions.**
- "`as User` converts the data." It only tells the compiler to trust you. Nothing is checked at runtime.
- "Generics are advanced." For testers they are mostly `Array<T>`, `Promise<T>`, `Record<K, V>` and one-line helpers. That is enough.
- "`any` is fine in tests." Every `any` is a place where a renamed field fails silently.

**What a senior answer adds.** Generate types from the source of truth (an OpenAPI spec) instead of hand-writing them, and validate responses at the boundary with a schema library or JSON Schema, so the type and the runtime check cannot drift apart.

---

## 3. Async/await and promises: the #1 source of Playwright bugs `[0-2]` `[2-4]`

**The idea.** Almost everything in Playwright and HTTP code is asynchronous. A function like `page.click()` returns a **Promise**: a value that will be ready later. `await` pauses *your* function until it settles (resolves with a value or rejects with an error).

```
main()                          event loop                     browser / network
  |  createOrder() -----------> timer / socket started ------> work happens
  |  (no await) keeps going
  |  console.log(order)  -->  prints Promise { <pending> }
  |  test function returns --> test "passes" while work is still running
  |                              ...later... promise rejects --> error lands
  |                                                              outside the test
```

Rules that cover most bugs:

1. **Await every Playwright action and every web-first assertion.** `await page.click(...)`, `await expect(locator).toBeVisible()`. A missing `await` on `expect(locator)...` means the assertion runs after the test already finished, or not at all.
2. **`async` functions always return a Promise.** `const n: number = getCount()` without `await` is a type error under `strict`, which is your friend.
3. **`forEach` does not wait.** `items.forEach(async (i) => await api.delete(i))` fires everything and moves on. Use `for (const i of items) await ...` (in order) or `await Promise.all(items.map(...))` (in parallel).
4. **`return await` inside `try`.** In a `try/catch`, `return fn()` hands back the promise and the `catch` never sees its rejection. `return await fn()` does.
5. **`Promise.all` fails fast; `Promise.allSettled` waits for all.** Use `allSettled` for cleanup, where one failed delete should not stop the rest.
6. **Top-level `await`** works only in ES modules. In a CommonJS project tsx fails with `Top-level await is currently not supported with the "cjs" output format`. Wrap the code in `async function main()`.

**Why it matters on a real team.** Missing `await` produces the worst kind of failure: tests that pass when they should fail, or fail with errors pointing at the wrong test ("Target page, context or browser has been closed"). These are often misfiled as "flaky".

**Common misconceptions.**
- "`await` makes the code synchronous." It pauses only the current async function. Other work keeps running.
- "`waitForTimeout(2000)` fixes timing." It hides a missing wait for the real condition and makes the suite slower and still flaky. Await a condition instead (`expect(...).toBeVisible()`, `waitForResponse`).
- "If nothing errors, the promise was awaited." A floating promise can reject after the test ends, and the error shows up in a different test or not at all.

**What a senior answer adds.** Turn the rule into a guardrail: enable `@typescript-eslint/no-floating-promises` and `@typescript-eslint/await-thenable` in CI. Know the event loop well enough to explain why a `setTimeout(0)` callback runs after already-resolved promise callbacks (microtasks run before the next macrotask).

---

## 4. Error handling `[2-4]`

**The idea.** In tests, most errors should fail the test loudly. Catch an error only when you will do something useful with it: add context, retry a known-transient failure, or clean up.

```ts
class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

try {
  await client.get('/orders/42');
} catch (err) {
  if (err instanceof HttpError && err.status === 404) {
    // expected in this test: carry on
  } else {
    throw err; // anything else is a real failure
  }
}
```

- `catch (err)` gives `unknown` under strict settings. Narrow it with `instanceof` before reading fields.
- `finally` runs whether the block passed or failed: use it (or a fixture teardown) for cleanup.
- Custom error classes carry data (`status`, `url`) that makes the report readable.
- Retry only errors you have classified as transient (5xx, connection reset), never assertion failures.

**Why it matters on a real team.** A `try { ... } catch {}` that swallows errors turns a real bug into a green test. A clear error message (`GET /orders/42 -> 503`) saves the next person 20 minutes of digging.

**Common misconceptions.**
- "Wrap the test in try/catch so it doesn't crash." The crash is the signal.
- "Retry everything to reduce flakiness." Retrying an assertion hides product bugs and real race conditions.

**What a senior answer adds.** Separate *test failures* (product wrong), *test errors* (test code or environment broken) and *infrastructure errors* in reporting, so triage goes to the right team. Add context with `expect(value, 'order total after coupon').toBe(...)` messages instead of catch-and-rethrow.

---

## 5. Modules, npm, package.json and tsconfig `[0-2]` `[2-4]`

**The idea.** A Node project is a folder with `package.json`. It lists dependencies, scripts and the module system.

```
qa-tests/
  package.json        name, scripts, devDependencies, "type"
  package-lock.json   exact resolved versions: commit it
  tsconfig.json       compiler settings: strict, target, module
  node_modules/       installed packages: never commit it
  tests/...
```

| Concept | What to know |
|---|---|
| `npm install` vs `npm ci` | `install` may update the lockfile. `ci` installs exactly what the lockfile says and fails if it is out of sync. Use `ci` in pipelines. |
| `dependencies` vs `devDependencies` | Test tools (`@playwright/test`, `typescript`, `tsx`) are dev dependencies. |
| Semver `^1.4.0` | Allows `1.x.y` updates at or above 1.4.0. `~1.4.0` allows `1.4.x`. Exact pins avoid surprise upgrades of the browser runner. |
| `scripts` | `"test": "playwright test"`, `"typecheck": "tsc --noEmit"`. Run with `npm test` or `npm run typecheck`. |
| `npx <tool>` | Runs the tool from `node_modules/.bin`, or downloads it if missing. |
| ESM vs CommonJS | `"type": "module"` means `.js` files use `import`/`export`. `"type": "commonjs"` (or no field) means `require`. Mixing them gives `Cannot use import statement outside a module` or `require is not defined`. |
| `tsconfig.json` | `strict: true` is the setting that matters most. `module` / `moduleResolution` must match how Node loads your code. |

**Why it matters on a real team.** "Works on my machine" is often a different package version. A committed lockfile plus `npm ci` makes every laptop and CI agent run the same code.

**Common misconceptions.**
- "Delete `package-lock.json` to fix install errors." That throws away the record of what worked. Fix the conflict instead.
- "`Cannot find module` means the package is not installed." It can also be a wrong relative path, a missing file extension under ESM, or a case mismatch (`./Pages/login` vs `./pages/login`) that works on macOS and fails on Linux CI.

**What a senior answer adds.** Pin the Playwright version and upgrade on purpose (browsers change with it), use Renovate or Dependabot for controlled bumps, and keep one `tsconfig` per test package so editor and CI agree.

---

## 6. Classes and the four OOP pillars, with test examples `[0-2]` `[2-4]`

**The idea.** Classes group data and behaviour. Interviewers ask the four pillars and want *test* examples, not "Animal and Dog".

| Pillar | Plain meaning | Test-code example |
|---|---|---|
| Encapsulation | Hide internals, expose a small API | A page object keeps locators private and exposes `login(user)` |
| Abstraction | Callers use *what*, not *how* | `api.createOrder(data)` hides headers, URL building, retries |
| Inheritance | Reuse by extending a base class | `TokenClient extends ApiClient` reuses `get()` |
| Polymorphism | Same call, different behaviour per type | Each client overrides `headers()`; the runner calls `get()` on any of them |

```ts
abstract class ApiClient {
  constructor(private readonly baseUrl: string) {}
  protected abstract headers(): Record<string, string>;
  async get<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, { headers: this.headers() });
    if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
    return (await res.json()) as T;
  }
}
```

Useful TypeScript class features: `private` / `protected` / `readonly`, parameter properties (`constructor(private page: Page)`), `abstract` methods, and `this` return types for chainable builders.

**Why it matters on a real team.** Page objects and API clients are classes. Knowing when *not* to inherit keeps them maintainable.

**Common misconceptions.**
- "A `BasePage` that every page extends is good design." Deep inheritance chains become a dumping ground. Prefer composition: a page *has* a header component, it does not *extend* one.
- "OOP is required for a framework." Playwright's fixtures are functions; many good suites use plain functions plus a few classes.

**What a senior answer adds.** Name the trade-off: inheritance couples every child to the base; composition plus fixtures keeps pieces swappable. Mention SOLID only with a concrete example, such as single responsibility: a page object should not also seed test data.

---

## 7. Arrays, objects, strings, Maps, Sets and JSON `[0-2]`

**The idea.** Most test logic is reshaping data: filter a response, count items, compare lists, build a payload.

| Need | Method |
|---|---|
| Transform each item | `map` |
| Keep some items | `filter` |
| One item | `find` (first match or `undefined`), `findIndex` |
| Yes/no over the list | `some`, `every`, `includes` |
| Aggregate | `reduce` |
| Sort | `[...arr].sort((a, b) => a - b)` (copy first; numbers need a compare function) |
| Unique values | `[...new Set(arr)]` |
| Count / lookup | `Map` (any key type, keeps insertion order) |
| Object to pairs and back | `Object.entries`, `Object.fromEntries` |
| Strings | `trim`, `toLowerCase`, `split`, `includes`, `startsWith`, `replace(/re/g, ...)`, `padStart` |
| JSON | `JSON.parse(text)` (throws on bad JSON), `JSON.stringify(obj, null, 2)` |

Gotchas that break assertions:

- `[10, 9, 1, 100].sort()` gives `[1, 10, 100, 9]`: the default sort compares strings.
- Object keys are always strings. `Object.entries({ 5: 12 })` gives `[['5', 12]]`.
- Integer-like keys are ordered numerically before other keys, whatever order you inserted them.
- `toEqual` in Playwright/Jest compares deeply; `toBe` compares identity (for objects) or value (for primitives).

**Why it matters on a real team.** Clear data checks ("every product in the response has a positive price") catch bugs that one hard-coded assertion misses.

**Common misconceptions.**
- "`JSON.parse` validates the shape." It only checks syntax.
- "Two lists with the same items are equal." Not if order differs. Sort both, or compare as Sets, when order is not part of the requirement.

**What a senior answer adds.** Decide whether order is a requirement before writing the assertion. Use schema validation for structure and targeted assertions for business rules.

---

## 8. Reading files, env vars and config `[2-4]`

**The idea.** Tests need configuration (base URL, timeouts, feature flags) and secrets (tokens). Keep config in files per environment and secrets in environment variables.

```ts
import { readFileSync } from 'node:fs';
const env = process.env.TEST_ENV;                       // always string | undefined
if (!env) throw new Error('Set TEST_ENV, for example TEST_ENV=staging');
const cfg = JSON.parse(readFileSync(`config/${env}.json`, 'utf8'));
const timeout = Number(process.env.TIMEOUT_MS ?? cfg.timeoutMs);   // env vars are strings
```

- `process.env.X` is `string | undefined`. `'false'` is truthy. Convert explicitly.
- Fail fast with a clear message when a required variable is missing.
- Never print secrets. Mask them in logs (`'***'`).
- Relative paths resolve from the current working directory, not the file. Run from the project root or build paths from a known base.
- Node 20.6+ can load a `.env` file with `node --env-file=.env`. Keep `.env` in `.gitignore`.

**Why it matters on a real team.** The same suite must run against local, staging and a preview environment without code changes. A missing variable should fail in the first second with a helpful message, not after 10 minutes with `Cannot read properties of undefined`.

**Common misconceptions.**
- "Put the staging password in the config file, it's only staging." Repos get cloned, forked and leaked. Secrets go in the CI secret store.
- "`if (process.env.HEADLESS)` disables headless when set to `false`." The string `'false'` is truthy.

**What a senior answer adds.** One typed config module, validated at startup, that every test imports; secrets injected by CI and never logged; and a short README table of the variables each environment needs. See [06 framework design](../06-framework-design/concepts.md) for per-environment config in Playwright.

---

## 9. Node runtime basics `[2-4]`

**The idea.** Node runs your tests in a single JavaScript thread with an event loop. I/O (network, files, browser commands) happens in the background and calls back when ready.

```
call stack (your code)  <--  microtask queue (resolved promises, await continuations)
                         <--  macrotask queue (timers, I/O callbacks)
order: run current code -> drain ALL microtasks -> next macrotask -> repeat
```

- Playwright runs each **worker** as a separate Node process. Module-level variables are per worker, not shared across the suite.
- `process.exitCode = 1` marks failure without cutting off pending output; `process.exit(1)` stops immediately.
- Unhandled promise rejections crash the process by default (Node 15+).
- Use `node --version` and an `.nvmrc` or `engines` field so CI and laptops match.

**Why it matters on a real team.** "It passed alone but fails in the full run" is often a worker or module-state issue. Knowing that workers are processes explains why a global counter is not shared.

**Common misconceptions.**
- "Node is multi-threaded so tests run in parallel inside one file." Parallelism comes from multiple worker processes.
- "A long synchronous loop is fine in a test." It blocks the event loop, so timers and network callbacks wait.

**What a senior answer adds.** Explain parallelism at the right level: workers are processes, so state must come from fixtures or external systems, and anything shared (a test account, a database row) needs isolation per worker.

---

## 10. Enough Python for pytest + requests `[0-2]` `[2-4]`

**The idea.** Many teams use Python for data checks, backend API tests or scripts. You should read and write a basic pytest file.

```python
import pytest
import requests

BASE_URL = "https://jsonplaceholder.typicode.com"

@pytest.fixture(scope="session")
def api():
    with requests.Session() as session:
        session.headers.update({"Accept": "application/json"})
        yield session                      # code after yield is teardown

@pytest.mark.parametrize("post_id", [1, 50, 100])
def test_existing_posts(api, post_id):
    resp = api.get(f"{BASE_URL}/posts/{post_id}", timeout=10)
    assert resp.status_code == 200
    assert resp.json()["id"] == post_id
```

| TypeScript / Playwright | Python / pytest |
|---|---|
| `test('name', async () => {})` | `def test_name():` (discovered by the `test_` prefix) |
| `expect(x).toBe(y)` | `assert x == y` (pytest rewrites it to show both values) |
| fixtures via `test.extend` | `@pytest.fixture` with `yield` for teardown |
| worker-scoped fixture | `scope="session"` or `scope="module"` |
| `for` loop generating tests | `@pytest.mark.parametrize` |
| tags + `--grep` | `@pytest.mark.smoke` + `pytest -m smoke` |
| `request.get()` | `requests.get(url, timeout=10)` |

**Why it matters on a real team.** Data validation, ETL checks and many backend suites are in Python. Reading it lets you review those tests and reuse their helpers.

**Common misconceptions.**
- "`requests` has a default timeout." It waits forever unless you pass `timeout=`.
- "pytest fixtures are like `beforeEach`." They are closer to Playwright fixtures: requested by name, scoped, with teardown after `yield`.

**What a senior answer adds.** Pick the language per job (Python for data and backend checks, TypeScript for UI with Playwright) and share contracts (OpenAPI) rather than duplicating helpers in two languages.

---

## 11. Git for testers `[0-2]` `[2-4]`

**The idea.** Test code is code. You branch, commit, open pull requests, resolve conflicts and use history to find when something broke.

| Task | Command |
|---|---|
| Start work | `git switch -c test/checkout-coupon` |
| See what changed | `git status`, `git diff`, `git diff --staged` |
| Commit | `git add -p` (review hunks) then `git commit -m "test: cover expired coupon"` |
| Update your branch | `git fetch origin` then `git rebase origin/main` (or merge, per team rule) |
| Who changed this line | `git log -p -- path/file.ts`, `git blame path/file.ts` |
| Find the commit that broke a test | `git bisect start <bad> <good>` then `git bisect run <test command>` |
| Undo safely on a shared branch | `git revert <sha>` (new commit), not `reset --hard` + force push |
| Park work | `git stash push -m "wip"`, `git stash pop` |

**Why it matters on a real team.** "Which commit made this test fail?" is a question QA answers weekly. `git bisect run` with your test as the check answers it in a few minutes.

**Common misconceptions.**
- "Rebase and merge are interchangeable." Rebase rewrites your branch's commits; never rebase a branch others have pulled.
- "Commit `test-results/` and `playwright-report/` so others can see them." Artifacts belong in CI storage, not Git. Add them to `.gitignore`.

**What a senior answer adds.** Keep test changes in the same pull request as the feature when possible, require tests in review, and use `CODEOWNERS` so the right people review shared fixtures.

---

## 12. Regular expressions `[0-2]` `[2-4]`

**The idea.** A regex is a pattern for text. Testers use it to extract IDs from messages, check formats and match dynamic text in assertions.

| Piece | Meaning |
|---|---|
| `\d` `\w` `\s` | digit, word char, whitespace |
| `.` | any char except newline |
| `*` `+` `?` `{3}` `{2,5}` | repeat 0+, 1+, 0-1, exactly 3, 2 to 5 |
| `*?` `+?` | lazy: match as little as possible |
| `^` `$` | start and end (of line with the `m` flag) |
| `[abc]` `[^abc]` | one of, none of |
| `( )` `(?<name> )` | capture group, named group |
| `i` `g` `m` | ignore case, global (all matches), multiline |

```ts
await expect(page.getByText(/Order ORD-\d{4}-\d{6} confirmed/)).toBeVisible();
const id = message.match(/ORD-\d{4}-\d{6}/)?.[0];
```

**Why it matters on a real team.** Dynamic text (order numbers, timestamps, counts) is everywhere. A tight regex keeps the assertion meaningful without hard-coding values.

**Common misconceptions.**
- "`/\d+/` validates a number field." Without `^` and `$` it matches `abc123def`.
- "A `g` regex can be reused safely with `.test()`." The `g` flag makes the regex remember `lastIndex`, so the second call on the same string can return `false`.
- "`.*` is fine." It is greedy and will match across more than you intended.

**What a senior answer adds.** Prefer exact assertions when the value is known, and anchored, narrow patterns when it is not. Escape user-provided text before building a `RegExp` from it.

---

## 13. Clean code for tests: DRY vs DAMP `[2-4]` `[4-5]`

**The idea.** Production code favours **DRY** (Don't Repeat Yourself). Test code favours **DAMP** (Descriptive And Meaningful Phrases): a reader should understand a test without opening five helper files.

```
TOO DRY                                 DAMP
runScenario(cfg[7])                     const user = aUser().withRole('admin').build();
  -> what does cfg[7] do?               await loginAs(user);
                                        await cart.add('Blue Mug');
                                        await expect(cart.total).toHaveText('$12.50');
```

Guidelines:

- One behaviour per test, named after the behaviour: `rejects expired coupon`, not `test3`.
- Arrange, Act, Assert. Keep the assertion in the test, not hidden in a helper.
- Extract *mechanics* (login, API seeding, locators) into helpers and fixtures. Keep *intent* (the values that matter, the check) in the test.
- No logic in tests: no `if` on the environment, no loops that hide which case failed (generate one test per case instead).
- Magic values get names: `const EXPIRED_COUPON = 'SUMMER20'`.

**Why it matters on a real team.** A failing test is read by someone who did not write it, under time pressure. Readable tests get fixed; unreadable ones get skipped.

**Common misconceptions.**
- "Duplication in tests is always bad." Some repetition makes each test self-explanatory. Remove duplication of *how*, keep repetition of *what*.
- "Helpers that assert are convenient." They hide which check failed and why.

**What a senior answer adds.** Turn this into review rules and lint rules (no `test.only`, no `waitForTimeout`, no conditionals in tests), and point to the "DAMP, not DRY" discussion in *Software Engineering at Google*, chapter 12 ([links](./links.md)).

---

## 14. What SDET coding rounds ask `[0-2]` `[2-4]` `[4-5]`

**The idea.** Most SDET coding rounds are easier than software-engineer rounds but care more about **edge cases and testing your own code**. Typical asks:

| Category | Examples |
|---|---|
| Strings | reverse, palindrome, anagram, first non-repeating char, count vowels, compress `aaabb` to `a3b2` |
| Arrays | second largest, duplicates, remove duplicates, two-sum, merge two sorted lists, is it sorted |
| Maps / Sets | frequency count, group by, intersection of two lists |
| Simple algorithms | binary search, FizzBuzz, bracket matching with a stack |
| Test-flavoured | "write tests for this function", "parse this log and count errors", "validate this API response" |

Complexity at the level asked (Big-O describes how work grows with input size `n`):

| Big-O | Meaning | Example |
|---|---|---|
| O(1) | same work for any size | `map.get(key)` |
| O(log n) | halves each step | binary search |
| O(n) | one pass | counting with a Map |
| O(n log n) | sort | `arr.sort()` |
| O(n^2) | nested loop over the same data | comparing every pair |

How to run the round: restate the problem, ask about edge cases (empty input, one item, duplicates, negatives, Unicode), write the simple solution first, test it out loud with those cases, then improve complexity if asked.

**Why it matters on a real team.** The same skills are used daily: parsing logs, comparing data sets, writing helpers that do not take minutes on large responses.

**Common misconceptions.**
- "I need dynamic programming and graphs." For 0-5 year SDET roles, strings, arrays, maps and clear tests cover most rounds. Prepare the basics deeply.
- "Optimal first." A correct, tested O(n^2) beats an untested clever answer.

**What a senior answer adds.** Write the test cases before the code, name the trade-off (memory for speed with a Map), and say how you would test the function in a real suite (table-driven cases). Practise in [lab 7](./labs.md#lab-7-coding-round-warm-ups) and the [coding](../coding/) folder.

---

## Where to go next

- Hands-on: [labs.md](./labs.md)
- When things break: [troubleshooting.md](./troubleshooting.md)
- Interview drill: [interview-qa.md](./interview-qa.md)
- Framework-level use of these skills: [06 framework design](../06-framework-design/concepts.md)
- Runnable reference project: [examples/playwright-ts](../examples/playwright-ts/)
