# Programming for QA: troubleshooting

> Thirteen code-level problems that make tests wrong, flaky or unrunnable: async mistakes, module errors, type errors, dates, floats, ordering, env vars and tooling. Mostly `[0-2]` and `[2-4]`.

Error texts below were captured on Node 26, TypeScript 7.0, tsx 4 and Playwright 1.65. Wording can differ slightly on other versions; the causes do not.

---

## 1. The test passes but checks nothing (forgotten `await`)

**Symptom.** A test stays green after you break the feature on purpose. Or a *different* test fails with `Target page, context or browser has been closed`, or an error appears after the summary line.

**First checks.**
- `grep -nE "^\s*expect\(.*\)\.(toBe|toHave|toContain)" tests -r | grep -v await` : lists web-first assertions written without `await` (rough filter, review each hit).
- `npx eslint tests --rule '{"@typescript-eslint/no-floating-promises":"error"}'` : flags every promise nobody waits for (needs typescript-eslint set up with type information).
- Break the feature on purpose (wrong expected text) and run the single test: `npx playwright test tests/cart.spec.ts -g "total"` : a correct test must go red.

**Likely causes.**
1. `expect(locator).toHaveText(...)` or `page.click(...)` without `await`.
2. `items.forEach(async (i) => { await ... })`: `forEach` ignores the returned promises.
3. A helper is `async` but its caller does not `await` it.
4. `return fn()` instead of `return await fn()` inside `try`, so the `catch` never runs.

**Fix.** Quick: add the missing `await`; replace `forEach` with `for (const i of items) await ...` or `await Promise.all(items.map(...))`. Real fix: enable `@typescript-eslint/no-floating-promises` and `@typescript-eslint/await-thenable` in CI so the build fails on the next one.

**Prevent.** Lint rule in the pull request pipeline; review checklist item "every Playwright call and web-first assertion is awaited"; a habit of seeing each new test fail once before trusting it. See [Lab 1](./labs.md#lab-1-find-the-forgotten-await).

---

## 2. `Error: Cannot find module './pages/LoginPage'`

**Symptom.** The suite runs locally but CI fails with `Error: Cannot find module './pages/LoginPage'`, or the same error appears after you moved a file.

**First checks.**
- `ls -la tests/pages/` : compare the real file name and case with the import string.
- `git ls-files | grep -i loginpage` : shows the name Git actually stored (case changes are easy to lose on macOS).
- `grep -n '"type"' package.json` and `grep -n moduleResolution tsconfig.json` : tells you if the project is ESM and whether imports need file extensions.
- `npm ls <package-name>` : for a package import, shows whether it is installed and at which version.

**Likely causes.**
1. Case mismatch: `./pages/LoginPage` vs `login-page.ts`. macOS file systems are usually case-insensitive, Linux CI runners are case-sensitive.
2. Wrong relative path after moving a file (`../` vs `./`).
3. The package is not installed in CI: it is missing from `package.json` (installed by hand locally) or the lockfile is stale.
4. ESM with `moduleResolution: NodeNext` requires explicit extensions on relative imports in plain Node.

**Fix.** Quick: correct the import path or case; on macOS rename in two steps with `git mv Login.ts tmp.ts && git mv tmp.ts login.ts`. Real fix: install missing packages with `npm i -D <pkg>` so they land in `package.json` and the lockfile; use `npm ci` in CI.

**Prevent.** Run the suite in a Linux container or CI before merging; adopt one file naming style (kebab-case); add `tsc --noEmit` to CI, which reports unresolved imports as `TS2307`.

---

## 3. TypeScript compile errors that "don't matter" locally

**Symptom.** Tests pass with `npx playwright test`, but the CI type-check step fails:

```text
c.ts(3,13): error TS18048: 'u.email' is possibly 'undefined'.
c.ts(4,7): error TS2322: Type 'string' is not assignable to type 'number'.
c.ts(5,15): error TS2339: Property 'nmae' does not exist on type 'User'.
c.ts(7,7): error TS2322: Type 'Promise<number>' is not assignable to type 'number'.
```

**First checks.**
- `npx tsc -p . --noEmit` : runs the same check CI runs; Playwright and tsx never type-check.
- `npx tsc --showConfig` : prints the effective config, including whether `strict` is on.
- Read the error code: `TS2339` unknown property (typo or wrong type), `TS18048` value may be undefined, `TS2322` wrong type (often a missing `await`).

**Likely causes.**
1. Nobody runs `tsc` locally; Playwright strips types without checking.
2. A missing `await` (`Promise<number>` where `number` was expected).
3. Optional fields used without `?.` or a guard.
4. A different TypeScript version in CI than in the editor.

**Fix.** Quick: fix the reported line; for "possibly undefined", add a real guard (`if (!user.email) throw new Error(...)`) instead of `!`. Real fix: add `"typecheck": "tsc --noEmit"` to `package.json` scripts and run it in CI before tests. With TypeScript 7, `tsc file.ts` in a folder that has a `tsconfig.json` errors with `TS5112`; run `tsc -p .` instead.

**Prevent.** `strict: true`, typecheck as the first CI step, editor using the workspace TypeScript version.

---

## 4. `Cannot use import statement outside a module` (and other ESM/CJS errors)

**Symptom.** One of these:

```text
SyntaxError: Cannot use import statement outside a module
ReferenceError: require is not defined in ES module scope, you can use import instead
ERROR: Top-level await is currently not supported with the "cjs" output format
```

**First checks.**
- `grep -n '"type"' package.json` : `"module"` means ESM, `"commonjs"` or missing means CommonJS for `.js` files.
- `ls tests | grep -E '\.(mjs|cjs|mts|cts)$'` : these extensions force one module system whatever `type` says.
- `node --version` : older Node versions have fewer ESM conveniences.

**Likely causes.**
1. `import` syntax in a `.js` file in a CommonJS project.
2. `require()` in an ESM project.
3. Top-level `await` in a script compiled as CommonJS.
4. Copy-pasted snippets from docs written for the other module system.

**Fix.** Quick: wrap top-level code in `async function main() { ... } main();`, or rename the file to `.mts` / `.mjs`. Real fix: pick one module system for the test package, set `"type"` explicitly, and match `module`/`moduleResolution` in `tsconfig.json`.

**Prevent.** A project template with module settings already decided; write test helpers in TypeScript with `import` only.

---

## 5. Date assertion passes locally, fails in CI

**Symptom.** `Expected: "01 Mar 2025" Received: "28 Feb 2025"`, or a "today" check fails only between midnight and early morning, or only on the CI runner.

**First checks.**
- `node -e 'console.log(Intl.DateTimeFormat().resolvedOptions().timeZone)'` : run locally and in CI; different answers explain the bug.
- `TZ=UTC npx playwright test -g "date"` then `TZ=America/New_York npx playwright test -g "date"` : reproduces timezone-dependence on demand.
- Check how the string is parsed: `new Date('2025-03-01')` is UTC; `new Date('2025-03-01T00:00:00')` is local time.

**Likely causes.**
1. Local machine and CI runner in different timezones (CI is usually UTC).
2. Mixing local getters (`getDate`) with UTC-parsed dates.
3. Browser timezone differs from Node's (Playwright's browser uses the OS timezone unless `timezoneId` is set).
4. "Today" computed in the test at a different moment than the app computed it, crossing midnight.
5. Month off by one: `new Date(2025, 1, 1)` is 1 February.

**Fix.** Quick: run with `TZ=UTC`, and set `use: { timezoneId: 'UTC' }` in `playwright.config.ts` so the browser agrees. Real fix: compare in UTC or with full ISO strings ending in `Z`; freeze time for date-dependent UI with `page.clock` (Playwright 1.45+).

**Prevent.** Set `TZ` and `timezoneId` explicitly in config; add a test run in a second timezone for date-heavy features. See [Lab 8](./labs.md#lab-8-floating-point-timezones-and-ordering-traps).

---

## 6. Money total off by a tiny amount

**Symptom.** `Expected: 0.3 Received: 0.30000000000000004`, or a UI shows `$10.01` where your test computed `$10.00`.

**First checks.**
- `node -e 'console.log(0.1 + 0.2, (1.005).toFixed(2))'` : prints `0.30000000000000004 1.00`; shows binary floating point at work.
- Check whether the API returns money as integer cents, decimal strings or floats.
- Check which rounding the product uses (half-up, banker's) and where (per line or on the total).

**Likely causes.**
1. Adding floats in the test.
2. Different rounding rule or rounding step in the test than in the product.
3. `toFixed` rounding the binary value, not the decimal you typed.

**Fix.** Quick: `expect(total).toBeCloseTo(0.3, 2)` for computed values. Real fix: compute expected values in integer cents and compare formatted strings that the user sees (`'$12.50'`).

**Prevent.** A shared `money` helper in the framework; ask product for the rounding rule and write it down as a test case.

---

## 7. Assertion on a list or object fails "randomly"

**Symptom.** `toEqual(['red', 'blue'])` fails one run in five with the same items in a different order; snapshot of an object changes key order; a Set comparison fails in one runner.

**First checks.**
- Run the request three times: `for i in 1 2 3; do curl -s <url> | jq -c '[.[].id]'; done` : shows whether the API itself returns a stable order.
- Check whether the API or query has an explicit sort (`ORDER BY`, `?sort=`).
- `node -e 'console.log(Object.keys({b:1, 10:1, a:1, 2:1}))'` : prints `[ '2', '10', 'b', 'a' ]`; integer-like keys move first.

**Likely causes.**
1. The API or database does not guarantee order and the test assumes it does.
2. Parallel test data creation inserts rows in a different order each run.
3. Comparing serialized JSON strings, where key order matters.
4. Order really is a requirement, and there is a real bug.

**Fix.** Quick: if order is not a requirement, compare sorted copies or `new Set(...)`, or use `expect.arrayContaining`. Real fix: ask whether order is part of the contract; if yes, request a deterministic sort in the API and assert it explicitly.

**Prevent.** Decide "is order a requirement?" during test design; avoid string comparison of JSON; review rule against asserting incidental order.

---

## 8. Environment variable "is set" but the code ignores it

**Symptom.** `HEADLESS=false` still runs headless; `BASE_URL` is `undefined` in CI; a secret works locally but CI logs `Missing env var API_TOKEN`.

**First checks.**
- `node -e 'console.log(JSON.stringify(process.env.HEADLESS), Boolean(process.env.HEADLESS))'` : shows `"false" true`; the string `'false'` is truthy.
- `env | grep -E '^(BASE_URL|TEST_ENV)='` : confirms the variable is exported in this shell (not just set as a shell variable).
- In CI, print the variable *name* and whether it is set (`[ -n "$API_TOKEN" ] && echo set`), never the value.

**Likely causes.**
1. Treating env strings as booleans or numbers without converting.
2. Variable set without `export`, so child processes do not see it.
3. CI secret exists but is not mapped into the job's `env:` block, or is not available to pull requests from forks.
4. `.env` file never loaded (Node does not read it unless told to: `node --env-file=.env` or a loader in config).

**Fix.** Quick: compare explicitly: `process.env.HEADLESS === 'false'`. Real fix: one config module that reads every variable, converts types, and throws a clear error when a required one is missing.

**Prevent.** Typed config with validation at startup; a documented list of required variables per environment. See [Lab 4](./labs.md#lab-4-json-config-files-and-environment-variables).

---

## 9. `SyntaxError: Unexpected token '<', "<!DOCTYPE "... is not valid JSON`

**Symptom.** `await res.json()` throws that error, or `Unexpected end of JSON input`.

**First checks.**
- Log status and content type before parsing: `console.log(res.status, res.headers.get('content-type'))` : HTML or an empty body is the clue.
- `curl -i <url>` : shows the raw status, headers and body the server sent.
- Check the URL your code built (double slash, missing `/api`, wrong base URL for this environment).

**Likely causes.**
1. The server returned an HTML error page (404, 502 from a proxy, login redirect) instead of JSON.
2. Wrong base URL or path, so you hit the web app instead of the API.
3. An empty body (204 No Content) parsed as JSON.
4. Expired or missing auth redirecting to a login page.

**Fix.** Quick: assert the status first (`expect(res.status()).toBe(200)`) so the failure says "got 502" rather than a parse error. Real fix: an API helper that checks `ok` and content type and includes the response text in the error message.

**Prevent.** Always assert status before body; log the URL and status on failure; health-check the environment before the suite.

---

## 10. `npm ci` fails in CI but `npm install` works locally

**Symptom.** CI fails at install with a message that `npm ci` can only install packages when `package.json` and `package-lock.json` are in sync, or with peer-dependency errors.

**First checks.**
- `git status package-lock.json` : shows whether you changed `package.json` without committing the updated lockfile.
- `npm ci` locally in a clean clone : reproduces exactly what CI does.
- `node --version && npm --version` locally and in CI : different npm major versions can rewrite the lockfile differently.

**Likely causes.**
1. A dependency was added or bumped in `package.json` and the lockfile was not committed.
2. Different npm versions between laptop and CI.
3. Someone deleted and regenerated the lockfile, pulling in new versions.

**Fix.** Quick: run `npm install`, commit the updated `package-lock.json`. Real fix: pin Node and npm versions (`.nvmrc`, `engines`, CI setup action) so everyone produces the same lockfile.

**Prevent.** CI uses `npm ci` only; lockfile changes reviewed in pull requests; dependency bumps through Renovate or Dependabot.

---

## 11. Cleanup "ran" but test data keeps piling up

**Symptom.** Hundreds of `test-user-...` records in staging; later tests see leftovers; teardown logs show no errors.

**First checks.**
- Search teardown code: `grep -rn "forEach(async" tests fixtures` : async callbacks inside `forEach` are not awaited.
- Add a log after cleanup (`console.log('deleted', ids.length)`) and check it prints the expected count.
- Count leftovers through the API or database before and after one test run.

**Likely causes.**
1. `forEach(async ...)` or missing `await` in teardown, so the process ends before deletes finish.
2. Cleanup placed at the end of the test body, so it is skipped when an assertion fails.
3. `Promise.all` rejecting on the first failed delete and abandoning the rest.

**Fix.** Quick: `for (const id of ids) await api.delete(id)`. Real fix: move cleanup into fixture teardown (code after `await use(...)`), which runs even when the test fails; use `Promise.allSettled` so one failed delete does not stop the others.

**Prevent.** Tests create data through fixtures that own cleanup; unique, prefixed names so a scheduled job can sweep leftovers. See [06 framework design](../06-framework-design/concepts.md).

---

## 12. Regex check returns `true`, then `false`, on the same input

**Symptom.** A validation helper passes for the first item in a loop and fails for the second identical one, or alternates.

**First checks.**
- `node -e 'const r=/ok/g; console.log(r.test("ok"), r.test("ok"))'` : prints `true false`; the `g` flag keeps state in `lastIndex`.
- `grep -rnE "new RegExp|/[gimsuy]*g[gimsuy]*\." tests helpers` : find shared regexes with the `g` flag (rough filter).

**Likely causes.**
1. A module-level regex with the `g` (or `y`) flag reused with `.test()` or `.exec()`.
2. Unescaped user text in `new RegExp(text)` (a `+` or `(` changes the meaning).
3. Missing `^`/`$` anchors, so the pattern matches part of the string.

**Fix.** Quick: drop the `g` flag when you only need yes/no, or reset `re.lastIndex = 0`. Real fix: use `str.match` / `matchAll` for extraction and anchored patterns for validation; escape dynamic text.

**Prevent.** Unit tests for regex helpers with positive and negative cases. See [Lab 6](./labs.md#lab-6-regular-expressions-a-tester-uses).

---

## 13. Python check hangs forever or `ModuleNotFoundError: No module named 'pytest'`

**Symptom.** A pytest API job runs until the CI timeout kills it, or fails at start with `ModuleNotFoundError`.

**First checks.**
- `which python3 && python3 -m pip list | grep -iE "pytest|requests"` : shows which interpreter runs and whether the packages are installed in *that* environment.
- `grep -rn "requests\.\(get\|post\|put\|delete\)(" tests | grep -v timeout` : finds calls with no `timeout`.
- `pytest -v --durations=10` : lists the slowest tests and setup steps.

**Likely causes.**
1. `requests` has no default timeout, so a stuck server blocks forever.
2. Virtual environment not activated, or packages installed for a different Python.
3. Running `pytest` from a global install that cannot see the project's packages.

**Fix.** Quick: add `timeout=10` to every call; run `python3 -m pytest` from the activated venv. Real fix: a shared `requests.Session` fixture with a timeout wrapper, and a `requirements.txt` (or `pyproject.toml`) installed in CI.

**Prevent.** Lint or review rule "every request has a timeout"; job-level timeout in CI so a hang fails fast; pinned dependencies.
