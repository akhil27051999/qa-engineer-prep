# ShopLite reference framework (Playwright + TypeScript)

> A small, runnable Playwright + TypeScript framework you can read in 20 minutes and explain in an interview. Targets `[0-2]` to `[2-4]`; the design notes at the end are the `[4-5]` talking points.

It tests two public practice targets:

- **UI:** `https://www.saucedemo.com` (login, product list, cart)
- **API:** `https://restful-booker.herokuapp.com` (auth token, booking CRUD)

Plus one fully offline network-mocking spec that serves its own page with `page.route`.

## Last verified run

Run on 2026-12-07 with Playwright 1.65.2, Node 26.7.0, macOS, Chromium only:

```text
$ npx playwright test --project=chromium
  13 passed (5.8s)          # 1 setup + 12 UI tests

$ npx playwright test
  19 passed (7.4s)          # 1 setup + 12 UI + 6 API

$ npx playwright test --repeat-each=3
  55 passed (20.2s)         # flake check: every test 3 times, setup once
```

Both sites are shared public sandboxes. If one is down, its tests fail at the first request; that is the site, not the framework. Check with `curl -s -o /dev/null -w '%{http_code}\n' https://restful-booker.herokuapp.com/ping` (expect `201`).

## Run it

```bash
npm install
npx playwright install chromium     # downloads the browser binary once

npx playwright test                  # everything: setup + chromium UI + API
npx playwright test --project=chromium   # UI only (setup runs first automatically)
npx playwright test --project=api        # API only, no browser needed
npx playwright test --grep @smoke        # only tests tagged @smoke
npx playwright test --ui                 # UI mode: watch, pick and time-travel tests
npx playwright show-report               # open the last HTML report
npm run typecheck                        # tsc --noEmit over config, src and tests
```

Firefox and WebKit are opt-in so a fresh clone needs only one browser:

```bash
npx playwright install firefox webkit
ALL_BROWSERS=1 npx playwright test
```

Those two projects are defined in the config but were not part of the verified run above.

## Layout

```text
playwright-ts/
├── playwright.config.ts      projects: setup, chromium, api (+ firefox/webkit when ALL_BROWSERS=1)
├── tsconfig.json
├── package.json              scripts: test, test:ui, test:api, test:smoke, report, typecheck
├── src/
│   ├── pages/                page objects: LoginPage, InventoryPage, CartPage
│   ├── components/Header.ts  shared header (cart link + badge), composed into pages
│   ├── fixtures/
│   │   ├── test.ts           custom test.extend: loginPage, loggedInPage, inventoryPage, cartPage
│   │   └── auth.ts           path of the saved storage state file
│   └── data/users.ts         test users (env override for the password)
├── tests/
│   ├── auth.setup.ts         logs in once, saves .auth/standard_user.json
│   ├── ui/                   login (data-driven + negatives), inventory, cart, network-mock
│   └── api/booking.spec.ts   restful-booker: auth, create/read, update, 403, delete
└── ci/playwright.yml         example GitHub Actions workflow (copy to .github/workflows/ to use)
```

## What each piece shows

| Piece | Idea it demonstrates |
|---|---|
| `tests/auth.setup.ts` + `setup` project | Log in once per run, not once per test. Other projects declare `dependencies: ['setup']`. |
| `loggedInPage` fixture | A fresh browser context per test, preloaded with the saved cookies. Isolation stays, the login cost goes. |
| `loginPage` fixture | Login tests use the default, logged-out `page`, so the saved session never leaks into negative tests. |
| Page objects | Locators live in one place. Tests read as steps and assertions. Page objects do not assert. |
| `getByRole` / `getByPlaceholder` / `getByTestId` | User-facing locators first; `testIdAttribute: 'data-test'` in the config matches saucedemo's markup. |
| `items.filter({ hasText })` then `getByRole('button')` | Chaining and filtering instead of long CSS paths. |
| Data-driven `for` loop in `login.spec.ts` | One table, one named test per row. Add a case by adding a row. |
| `inventory.spec.ts` sort test | Web-first assertion settles the UI, then a one-shot read is safe. |
| `network-mock.spec.ts` | `page.route` + `route.fulfill` for both the happy path and a 500; no server, no internet. |
| `api/booking.spec.ts` | `request` fixture, token in a `Cookie` header, "schema-ish" checks with `expect.any`, and two real API quirks (200 on bad login, 201 on delete). |
| Tags | `{ tag: '@smoke' }` in the test details; run with `--grep @smoke`. |
| `forbidOnly`, `retries`, `trace: 'on-first-retry'` | CI guardrails: no stray `test.only`, retries only in CI, a trace for every retried failure. |

## Design notes (what to say in an interview)

- **Why a setup project, not `globalSetup`:** the setup project is a normal test. It gets traces, retries and a line in the report, and it shows up in UI mode. `globalSetup` failures are harder to debug.
- **Why the logged-in page is its own context:** each test still starts from clean storage, so tests can run in parallel and in any order. Only the expensive part (the login form) is shared.
- **Session lifetime is a real risk.** saucedemo's `session-username` cookie was saved with an expiry about 10 minutes after login in the verified run. A suite longer than that would start failing mid-run with "You can only access ... when you are logged in". The fix is re-running setup per run (as here), not committing `.auth/` files. `.auth/` is gitignored because it holds a session.
- **API tests share the runner, not the browser.** The `api` project has its own `baseURL` and no browser, so it runs in about a second per test and can gate a deploy before UI tests start.
- **What is missing on purpose:** no custom reporter, no env-config layer, no retry helper. Add them when a second app or environment needs them, not before.
- **Public sandboxes are shared.** restful-booker resets its data on a schedule and other people write to it. Each API test creates its own booking and never relies on fixed IDs.
