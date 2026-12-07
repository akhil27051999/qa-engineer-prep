# Web UI automation: troubleshooting

> Thirteen problems you will hit in a Playwright UI suite, from a single flaky test to a suite that takes too long. Mostly `[2-4]`: this is the daily work of owning a suite.

Commands assume a Playwright + TypeScript project like the [example framework](../examples/playwright-ts/README.md). Replace `tests/cart.spec.ts` and test titles with your own.

---

## 1. Flaky test caused by a race

**Symptom**
A test fails about 1 run in 10 with `Expected: 3, Received: 0` or `Expected: "Saved", Received: ""`. Re-running it passes. Nobody changed the code.

**First checks**
- `npx playwright test tests/cart.spec.ts --repeat-each=20 --workers=4` : reproduces the flake on demand and shows the failure rate.
- `grep -rn "waitForTimeout\|\.count()\|isVisible()\|textContent()\|allTextContents()" tests/` : finds one-shot reads and sleeps, the usual suspects.
- `npx playwright test tests/cart.spec.ts --repeat-each=20 --trace=retain-on-failure` then `npx playwright show-trace test-results/<folder>/trace.zip` : shows the DOM at the moment of the failing read.

**Likely causes**
1. A one-shot read (`count()`, `textContent()`, `isVisible()`) right after an action, before the page has updated.
2. A `waitForTimeout` that is long enough on a laptop and too short on a loaded CI runner.
3. Shared state between tests: same user, same cart, same database row, so parallel tests interfere.
4. A real app race (double submit, out-of-order responses). This is a bug to file, not a test to fix.

**Fix**
Quick: replace the read with a web-first assertion, e.g. `await expect(items).toHaveCount(3)` instead of `expect(await items.count()).toBe(3)`.
Real: remove every sleep in the file; give each test its own data (unique user or order created in `beforeEach`); if the app itself races, reproduce it manually and file it with the trace attached.

**Prevent**
Lint rule `playwright/no-wait-for-timeout` and `playwright/prefer-web-first-assertions` (from `eslint-plugin-playwright`). Run new or changed tests with `--repeat-each=10` in the pull request job. Track tests marked "flaky" in the report over time.

---

## 2. Strict mode violation

**Symptom**
`Error: locator.click: Error: strict mode violation: getByRole('button', { name: 'Remove' }) resolved to 3 elements`

**First checks**
- Read the error: Playwright lists every match with a suggested unique locator (`aka getByRole('listitem').filter({ hasText: 'buy milk' })...`).
- `npx playwright test tests/cart.spec.ts --debug` : pause on the line and try locators in the Inspector's "Pick locator" tool.
- `npx playwright codegen https://www.saucedemo.com` : click the element to see what locator Playwright would choose.

**Likely causes**
1. The locator describes a kind of element (every "Remove" button) instead of one element.
2. A hidden duplicate: mobile and desktop menus both in the DOM, or a template row.
3. The app really shows two identical controls, which can be an accessibility bug.

**Fix**
Quick: scope it. `cart.items.filter({ hasText: 'Backpack' }).getByRole('button', { name: 'Remove' })`.
Real: if two controls look the same to a user, ask for distinct accessible names. Avoid `.first()` / `.nth()` unless order is the thing you are testing.

**Prevent**
Locator policy in code review: role + name, scoped to a container. Page objects expose methods like `remove(name)` so tests never build ambiguous locators.

---

## 3. Element not found (locator timeout)

**Symptom**
`Error: expect(locator).toBeVisible() failed ... Timeout: 5000ms ... Error: element(s) not found`, or `locator.click: Timeout 30000ms exceeded. waiting for getByRole('button', { name: 'Pay now' })`.

**First checks**
- Open the trace or `error-context.md` next to the failure in `test-results/` : it contains an accessibility snapshot of the page at failure time. Is the element there under another name?
- `npx playwright test -g "pays by card" --headed --debug` : look at the real page at that step.
- In the Inspector console: `playwright.locator('iframe')` : checks whether the content sits in an iframe.

**Likely causes**
1. Wrong page: an earlier step failed silently (login did not happen, redirect went elsewhere).
2. Accessible name differs from visible text (icon button with `aria-label="Pay"`, extra whitespace, different language).
3. The element is in an iframe, a new tab, or a closed shadow root.
4. The app really did not render it (feature flag off, API error).

**Fix**
Quick: correct the locator from the accessibility snapshot. Use `frameLocator()` for iframes, `waitForEvent('popup')` for tabs.
Real: add an assertion after each navigation step (`await expect(page).toHaveURL(/checkout/)`), so the test fails at the real cause, not three steps later.

**Prevent**
Assert page identity at each page-object boundary. Agree test ids for elements without a good role or label.

---

## 4. Passes locally, fails in CI

**Symptom**
Green on your laptop, red in the pipeline: missing elements, wrong text like dates or prices, visual diffs, or timeouts.

**First checks**
- Download the CI `playwright-report` / `test-results` artifact and run `npx playwright show-trace <trace.zip>` : compare the CI DOM with what you see locally.
- `CI=1 npx playwright test --project=chromium` : runs with your CI settings (retries, workers, reporter) locally.
- `npx playwright test --workers=2` : fewer workers, like a small CI runner (headless is already the default).
- `TZ=UTC LANG=en_US.UTF-8 npx playwright test` : copies a typical CI time zone and locale.

**Likely causes**
1. Time zone, locale or clock: "Today" vs a date, `1,234.50` vs `1.234,50`.
2. Different viewport or headless mode: responsive layout hides a menu behind a hamburger button.
3. Slower, shared CPU: races from problem 1 that a fast laptop hides.
4. Missing fonts or OS packages, which change layout and screenshots.
5. Different data or environment: CI points at a stage that lacks the seed data.

**Fix**
Quick: pin what the test depends on in the config: `timezoneId: 'UTC'`, `locale: 'en-US'`, an explicit `viewport`. Use `page.clock.setFixedTime()` for date-dependent screens.
Real: run CI in the official image `mcr.microsoft.com/playwright:v1.65.2-noble` (match your Playwright version) and generate visual baselines in the same image.

**Prevent**
One `playwright.config.ts` used both locally and in CI, with only retries and workers varying on `process.env.CI`. Traces on first retry in CI, uploaded as artifacts.

---

## 5. Test passes but the feature is broken

**Symptom**
A bug reaches production in a flow that has a green test. Reading the test, it never checks the outcome that broke.

**First checks**
- Open the test and list its `expect` lines. Ask: which of these would fail if the feature did nothing?
- Break the app on purpose (feature flag off, mock the API to 500 with `page.route`) and run the test : if it still passes, the assertion is too weak.
- `grep -rn "toBeTruthy\|toBeDefined\|not.toBeNull" tests/` : finds vague assertions.

**Likely causes**
1. Asserting that something happened (a toast appeared), not what happened (order total is right, item is in the list).
2. Negative assertions that pass for the wrong reason: `toBeHidden()` on a badge passes on a logged-out page too.
3. Mocked responses that no longer match the real API.
4. A `try/catch` or `.catch(() => {})` that swallows a failure.

**Fix**
Quick: add an assertion on the user-visible outcome and on one negative ("the error is not shown").
Real: for each test, pair a negative assertion with a positive one that proves you are on the right page (Lab 6 shows a "cart is empty" test passing while logged out).

**Prevent**
Code review question: "what would make this test fail?". Occasional mutation-style checks: break the feature, confirm the test goes red. Contract tests to keep mocks honest.

---

## 6. Test timeout exceeded

**Symptom**
`Test timeout of 30000ms exceeded.` and often `Error: page.goto: Test timeout of 30000ms exceeded` or a pending `locator.click`.

**First checks**
- Read which call was pending in the error and the trace's action list : it names the step that ate the time.
- `npx playwright test -g "<title>" --trace on` then check the trace's network tab : finds slow or hanging requests.
- `curl -s -o /dev/null -w '%{http_code} %{time_total}s\n' https://<your-app>/` : checks whether the environment itself is slow or down.

**Likely causes**
1. Waiting for something that will never happen: wrong locator, element in an iframe, popup never awaited.
2. A slow environment or a cold start (first request after deploy).
3. Too much work in one test (long end-to-end flow plus setup through the UI).
4. `waitForLoadState('networkidle')` on a page that polls forever.

**Fix**
Quick: if the step is legitimately slow, raise the limit for that test only: `test.slow()` (triples the timeout) or `test.setTimeout(60_000)`.
Real: fix the wait target; move setup to API calls; split the long flow.

**Prevent**
Keep the global timeout default. Alert on tests whose duration grows release to release (the JSON or HTML report has durations).

---

## 7. Element detached from the DOM

**Symptom**
`Error: elementHandle.click: Element is not attached to the DOM`, or the call log shows `element was detached from the DOM, retrying`, ending in a timeout. In Selenium the same problem is `StaleElementReferenceException`.

**First checks**
- `grep -rn "page.\$(\|page.\$\$(\|elementHandle\|waitForSelector" tests/ src/` : finds element handles, which point at one specific node and can go stale.
- Look at the trace around the failing step : you will usually see the list re-render (after a fetch, a sort or a framework update).

**Likely causes**
1. Code that grabs an element handle, then the framework replaces the node (React/Vue re-render).
2. A locator resolved by hand into a list (`await locator.all()`) and used after the list changed.
3. Constant re-rendering (a timer updates the component every second), so the element never stays stable.

**Fix**
Quick: use locators instead of handles; they resolve again on each action.
Real: wait for the state that ends the re-render (`await expect(list).toHaveCount(5)`) before acting; for a component that re-renders forever, raise it with developers: it is a performance smell too.

**Prevent**
Ban `page.$` / `page.$$` / `ElementHandle` in the framework (lint or review). Page objects store `Locator`s, never handles.

---

## 8. Saved auth state expired

**Symptom**
Tests that use `storageState` suddenly land on the login page: `Expected: "Products" ... element(s) not found`, or a 401 in the network tab. Often only on long runs, or the morning after.

**First checks**
- `node -e "const s=require('./.auth/user.json'); for (const c of s.cookies) console.log(c.name, new Date(c.expires*1000).toISOString())"` : prints when each saved cookie expires (`-1` means a session cookie).
- `ls -l .auth/` : shows when the file was written. An old file from yesterday is the usual cause.
- `npx playwright test --project=setup` : re-creates the file; if tests pass after, it was stale.

**Likely causes**
1. The session lifetime is shorter than the run (saucedemo's cookie lasts about 10 minutes).
2. Running a single project with `--no-deps` or from an IDE that skips the setup project, so an old file is reused.
3. The server revoked the session: password reset, logout in another test using the same user, deploy that rotated keys.

**Fix**
Quick: delete `.auth/` and re-run with dependencies.
Real: run the setup project on every run; use a dedicated user per role that no test logs out; if the app supports it, log in through the API in setup, which is faster and less fragile.

**Prevent**
Gitignore `.auth/`. Make the setup test fail loudly if login did not work (assert a logged-in-only element before saving). Never call "logout" on the shared user; use a separate user for logout tests.

---

## 9. Element inside an iframe not found

**Symptom**
The element is clearly on screen (a card form, an embedded editor, a chat widget) but every locator times out.

**First checks**
- Right-click the element in the headed browser, "Inspect": check whether it sits under an `<iframe>`.
- `npx playwright test -g "<title>" --debug`, then use "Pick locator" on the element : the Inspector produces a `frameLocator(...)` chain if it is in a frame.
- `page.frames().map(f => f.url())` in a `console.log` : lists every frame and its URL.

**Likely causes**
1. Locator built against `page` instead of the frame.
2. The iframe loads later, or reloads, after a step.
3. Nested iframes (a frame inside a frame).
4. Cross-origin third-party widget whose markup changes without notice.

**Fix**
Quick: `page.frameLocator('iframe[title="Secure card payment"]').getByLabel('Card number')`. For nested frames, chain `frameLocator` twice.
Real: wrap the frame in a page-object component, and pick the iframe by a stable attribute (`title`, `name`) not its position.

**Prevent**
Test third-party widgets only at your boundary (loads, callback handled). Use the provider's test mode and their documented test values.

---

## 10. Click is intercepted by another element

**Symptom**
`locator.click: Timeout 30000ms exceeded.` with a call log repeating `<div class="cookie-banner">…</div> intercepts pointer events, retrying click action`.

**First checks**
- Read the call log line: it names the element that covers the target.
- Take a screenshot at that step (`--trace on`, or `await page.screenshot({ path: 'debug.png' })`) : shows the overlay, spinner or sticky header.
- `npx playwright test -g "<title>" --headed` with a smaller viewport : checks whether a sticky header only overlaps on small screens.

**Likely causes**
1. A cookie banner, chat bubble or promo modal.
2. A loading overlay that is still fading out.
3. A sticky header or footer covering the element at the current scroll position.
4. A real bug: the control is unusable for a user too.

**Fix**
Quick: close the banner in a fixture or `beforeEach`; for consent banners, set the consent cookie in the storage state. Use `page.addLocatorHandler()` for overlays that appear at random times.
Real: wait for the overlay to go (`await expect(spinner).toBeHidden()`). Report the sticky-header overlap as a bug if a user hits it too.

**Prevent**
Avoid `force: true`: it would click through the overlay and hide a real usability bug. Handle known overlays in one shared fixture.

---

## 11. Visual comparison fails only in CI

**Symptom**
`expect(page).toHaveScreenshot(expected) failed ... 11428 pixels (ratio 0.02 of all image pixels) are different`, or `A snapshot doesn't exist at ...-chromium-linux.png` on CI while the macOS baseline exists.

**First checks**
- Open the `-diff.png` in `test-results/` (or the HTML report's image comparison slider) : shows exactly which pixels changed.
- `ls tests/*-snapshots/` : baselines carry the OS in the name (`-darwin`, `-linux`). A missing `-linux` file means CI has no baseline.
- `docker run --rm -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v1.65.2-noble npx playwright test --update-snapshots` : regenerates baselines on the CI OS.

**Likely causes**
1. Baselines made on a different OS (fonts and anti-aliasing differ).
2. Dynamic content: dates, ads, avatars, animations, carousels.
3. Viewport or device scale factor differs between runs.
4. A real UI regression.

**Fix**
Quick: mask the dynamic region (`mask: [locator]`), disable animations (`animations: 'disabled'` is the default for `toHaveScreenshot`), generate Linux baselines in Docker.
Real: screenshot components instead of full pages; freeze time with `page.clock`.

**Prevent**
Generate and compare baselines in the same container. Review baseline changes in the pull request like code.

---

## 12. Popup or download event missed

**Symptom**
`page.waitForEvent: Timeout 30000ms exceeded while waiting for event "popup"` (or `"download"`), even though the new tab clearly opened.

**First checks**
- Look at the order in the code: is `waitForEvent` called **after** `click()` has been awaited?
- `npx playwright test -g "<title>" --headed` : confirm whether it is a popup, a same-tab navigation, or a download.

**Likely causes**
1. Listening after the click. The event can fire before the listener exists. On a fast page this often still works (it did 3 runs out of 3 on the-internet's `/windows` page with Playwright 1.65), which is exactly why it shows up as an occasional flake rather than a constant failure.
2. The link opens in the same tab (no `target="_blank"`), so there is no popup event.
3. The "download" is served inline (`Content-Disposition: inline`), so the browser displays it instead of downloading.

**Fix**
Quick: create the promise first, then click, then await:
`const p = page.waitForEvent('popup'); await link.click(); const popup = await p;`
Real: for same-tab links, assert `toHaveURL`; for inline files, fetch the URL with the `request` fixture and check the body.

**Prevent**
A page-object helper (`openInvoiceInNewTab()`) that owns the promise-then-click pattern, so tests cannot get the order wrong.

---

## 13. The suite is too slow

**Symptom**
The UI suite takes 40 minutes, developers stop waiting for it, and failures are found hours later.

**First checks**
- `npx playwright test --reporter=json > results.json` then `node -e "const r=require('./results.json');const t=[];const w=s=>{for(const x of s.suites||[])w(x);for(const sp of s.specs||[])for(const tt of sp.tests)t.push([tt.results.at(-1)?.duration||0,sp.title])};r.suites.forEach(w);t.sort((a,b)=>b[0]-a[0]).slice(0,15).forEach(x=>console.log(x[0],'ms',x[1]))"` : lists the 15 slowest tests.
- `grep -rn "waitForTimeout" tests/ | wc -l` : counts sleeps, which are pure waste.
- Check `workers` and `fullyParallel` in `playwright.config.ts` : a suite running with 1 worker uses one CPU core.

**Likely causes**
1. Login and data setup through the UI in every test.
2. Sleeps.
3. No parallelism (`workers: 1`, or `fullyParallel` off with a few huge files).
4. Too many end-to-end UI tests for logic that could be tested at the API or unit level.
5. Running the full browser matrix on every pull request.

**Fix**
Quick: storage state for login, API calls for test data, remove sleeps, turn on `fullyParallel`.
Real: shard across machines (`--shard=1/4`, `--shard=2/4`, `--shard=3/4`, `--shard=4/4` on four runners, with `--reporter=blob`, then `npx playwright merge-reports --reporter=html ./all-blob-reports`); move checks down the pyramid; run a `@smoke` subset per pull request and everything nightly.

**Prevent**
A time budget for the pull-request suite (for example, "under 10 minutes"), a dashboard of the slowest tests, and a review rule that a new UI test must say why it cannot be an API test.
