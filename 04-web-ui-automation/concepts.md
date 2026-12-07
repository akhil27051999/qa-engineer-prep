# Web UI automation: concepts

> How browser automation works under the hood, and how Playwright's locators, waiting, network control, contexts and debugging tools fit together. Weighted to `[2-4]`, with the `[4-5]` trade-off talk in every "senior answer".

Version note: Playwright facts here were checked against Playwright 1.65 (December 2026). Selenium and Cypress facts are stated at the level that has been stable for several major versions; check the release notes before quoting a version number in an interview.

## 1. How a test drives a browser

A test runner cannot click a button by itself. It sends commands to the browser over a **protocol**, a fixed set of messages such as "find element", "click at x,y" or "tell me when a network request starts". There are three protocols worth knowing.

| Protocol | Shape | Who uses it |
|---|---|---|
| **WebDriver (classic)** | W3C standard. Client sends one HTTP request per command to a driver process (`chromedriver`, `geckodriver`, `safaridriver`), which drives the browser. Request, response, done. | Selenium, WebdriverIO, Appium (mobile flavour) |
| **CDP (Chrome DevTools Protocol)** | Chromium's own debugging protocol over a WebSocket. Two-way: the browser pushes events (request started, console message, DOM changed). | Playwright for Chromium, Puppeteer, Chrome DevTools itself |
| **WebDriver BiDi** | Newer W3C standard. Keeps WebDriver's cross-browser goal but adds a WebSocket so the browser can push events, like CDP. | Selenium 4 (for events such as console and network logs), WebdriverIO, Puppeteer for Firefox; support is still growing |

```text
Selenium (classic WebDriver)                  Playwright

test code                                     test code (Node, Python, Java, .NET)
   │ HTTP: POST /session/{id}/element/click       │ one WebSocket / pipe
   ▼                                              ▼
browser driver (chromedriver, geckodriver)    Playwright server (bundled)
   │ browser-specific channel                     │ CDP for Chromium
   ▼                                              │ patched protocols for Firefox and WebKit
browser                                           ▼
                                              browser builds that Playwright downloads
```

**Why it matters on a real team.** The protocol explains behaviour you will debug. Classic WebDriver is request/response, so the client has to poll ("is it visible yet?") and every poll is a round trip. A two-way protocol lets the tool listen for events instead, which is how Playwright can wait for a network response or catch a popup without polling.

**Common misconceptions.**
- "Playwright uses WebDriver." It does not. It talks CDP to Chromium and its own patched protocols to the Firefox and WebKit builds it ships.
- "WebKit in Playwright is Safari." It is the WebKit engine Safari is built on, in Playwright's own build. Close, but not the Safari app your users run. Bugs tied to Safari's shell, extensions or Apple-only features will not show up.
- "BiDi replaces everything now." It is a standard still being filled in. Selenium uses it alongside classic WebDriver, not instead of it.

**What a senior answer adds.** Name the trade-off: a standard protocol (WebDriver) gives you real vendor browsers and a grid ecosystem; a tool-owned protocol (Playwright) gives you speed, events and consistent waiting, at the price of running the tool's browser builds. Then say which one your product's risk needs.

## 2. Playwright, Selenium and Cypress: architecture and honest trade-offs

**Cypress runs inside the browser.** Your test code is loaded into the same browser as the app (the app sits in an iframe next to the test runner), and a Node process acts as a proxy for network traffic. That is why Cypress can read app state directly and has excellent time-travel debugging. It is also why some things are harder: commands are queued rather than awaited (you chain `.then()`, you do not `await`), one test drives one browser tab, and visiting several origins in one test needs `cy.origin()`.

**Selenium is a library plus drivers.** It does not include a test runner. You bring JUnit, TestNG, pytest or Mocha, and Selenium sends WebDriver commands. Recent Selenium versions include Selenium Manager, which downloads a matching driver for you. Selenium Grid spreads tests across machines.

**Playwright is a library plus its own test runner (`@playwright/test`).** The runner gives you fixtures, parallel workers, projects (one per browser or device), retries, tracing and an HTML report out of the box.

| | Playwright | Selenium | Cypress |
|---|---|---|---|
| Where test code runs | Node (or Python/Java/.NET) process, outside the browser | Outside the browser, any major language | Inside the browser, plus a Node proxy |
| Waiting | Auto-waits before actions; retrying assertions | Explicit waits you write (`WebDriverWait`) | Retries queries and assertions |
| Multiple tabs, origins, users | Yes: pages and contexts | Yes: window handles, new sessions | Limited: one tab; `cy.origin()` for other origins |
| Browsers | Chromium, Firefox, WebKit builds; branded Chrome/Edge via `channel` | Real vendor browsers via their drivers, including Safari | Chromium-family, Firefox; WebKit is experimental |
| Languages | TS/JS, Python, Java, .NET | Java, Python, C#, JS, Ruby and more | JS/TS only |
| Built-in runner, parallelism, trace | Yes, free | No; bring a runner and a grid | Runner yes; parallel across machines via Cypress Cloud (a hosted service) or third-party tools |
| Best fit | New web projects, fast feedback, API + UI in one tool | Large existing Java/C# estates, real-browser grids, mobile via Appium | Front-end teams who want component tests and strong in-browser debugging |

**Why it matters on a real team.** Switching tools costs months. The right answer is rarely "X is best"; it is "for this team's language, browsers and existing suite, X costs least and catches most".

**Common misconceptions.**
- "Selenium is slow and flaky." Most Selenium flakiness comes from missing or wrong waits written by people, not the protocol itself. A well-written Selenium suite can be stable.
- "Cypress can't do X" lists are often out of date. Check the current docs before claiming a limit.
- "Playwright tests real Safari." See section 1.

**What a senior answer adds.** Bring a migration plan, not a verdict: run both tools side by side on the top 10 flows, compare run time and flake rate over two weeks, move new tests first, and delete old ones only when the replacement has caught the same bugs.

## 3. Browser, context, page: isolation by design

```text
Browser (one process, expensive to start, shared by a worker)
 ├── BrowserContext A  (like a fresh incognito profile: own cookies, storage, cache)
 │     ├── Page (tab)
 │     └── Page (popup)
 └── BrowserContext B  (a second user, fully separate from A)
       └── Page
```

The Playwright test runner gives every test a **new context** and a page in it. Creating a context takes milliseconds, so every test starts with no cookies and no local storage, without the cost of starting a browser.

**Why it matters on a real team.** Isolation is what makes parallel runs safe. If test A logs in and test B silently uses that session, B passes only when A runs first, and fails when the order changes or tests are sharded across machines.

**Common misconceptions.**
- "Reusing one logged-in page across tests is faster, so it's better." It is faster until the first leak. Use saved storage state (section 10) to skip the login form while keeping a fresh context.
- "`browser.newContext()` ignores my config." Inside a Playwright test, a context you create from the `browser` fixture picks up the project's `use` options such as `baseURL` and viewport (checked on 1.65).

**What a senior answer adds.** Use two contexts in one test for multi-user flows (buyer and seller, admin approves user's request). That is the clean way to test permissions and real-time features, and it is a strong interview example.

## 4. Locators: find elements the way a user does

A **locator** is a recipe for finding an element, not the element itself. It is resolved again every time you act on it, so it never goes stale.

Priority, most robust first:

1. `getByRole('button', { name: 'Checkout' })`: role plus accessible name. Matches what users and screen readers see.
2. `getByLabel('Email')`, `getByPlaceholder('Search')`, `getByText('Order placed')`, `getByAltText`, `getByTitle`.
3. `getByTestId('cart-badge')`: a `data-testid` attribute you agree with developers. Stable, but invisible to users, so it does not prove the element is usable. Change the attribute name with `testIdAttribute` in the config.
4. CSS or XPath: last resort, for markup you do not control.

**Strictness.** An action on a locator that matches more than one element throws a *strict mode violation* instead of guessing. Narrow it:

```ts
const row = page.getByRole('row').filter({ hasText: 'Order 1001' });   // filter a list
await row.getByRole('button', { name: 'Refund' }).click();              // chain inside it
page.getByRole('listitem').filter({ has: page.getByRole('img') });      // filter by a child
page.getByRole('button', { name: 'Save' }).and(page.getByTitle('Save draft'));  // both must match
page.getByRole('button', { name: 'New' }).or(page.getByRole('button', { name: 'Create' }));
```

`filter({ has })` and `filter({ hasNot })` look at **descendants**. They do not check the element's own class or attributes. Lab 1 shows the mistake this causes.

**Why it matters on a real team.** Locators are the most-changed code in a UI suite. Role-based locators survive CSS refactors and double as a cheap accessibility check: if you cannot find the button by role and name, a screen reader user cannot either.

**Common misconceptions.**
- "`.first()` fixes strict mode." It hides the problem. If the page shows two Save buttons, the test should say which one.
- "XPath is more powerful, so it's better." It is more powerful and more brittle. Long paths break on any layout change.
- "Test IDs are always best." They are stable, but they let a test pass on an element a user cannot reach or understand.

**What a senior answer adds.** Agree a locator policy with developers (roles and labels first, a `data-testid` convention for the rest), add it to code review, and use the strict-mode error as a design signal: duplicate names often mean an accessibility bug.

## 5. Auto-waiting and actionability

Before an action, Playwright waits until the element passes **actionability checks**. For `click()` they are:

| Check | Meaning |
|---|---|
| Visible | Has a non-empty box and is not `visibility: hidden` |
| Stable | Not moving (same position for two animation frames) |
| Receives events | Not covered by another element at the click point |
| Enabled | Not `disabled` |

`fill()` checks visible, enabled and **editable** (not `readonly`). If the checks do not pass within the timeout, the action fails, and the call log says which check never passed, for example `<div class="overlay"> intercepts pointer events`.

**Why it matters on a real team.** Most "element not clickable" bugs in older suites were the tool clicking too early. Auto-waiting removes that class of flake without any code from you.

**Common misconceptions.**
- "Auto-wait means I never need to think about timing." Actions wait. One-shot reads do not: `locator.count()`, `isVisible()`, `textContent()` and `allTextContents()` return what is there **right now**.
- "`force: true` fixes a click that won't happen." It skips the checks. If a real user could not click it because a modal covers it, `force` hides a bug.

**What a senior answer adds.** Read the call log before changing code. It tells you which check failed, which points straight at the cause: an overlay, an animation, a disabled button waiting on validation.

## 6. Web-first assertions, and why `sleep` is wrong

A **web-first assertion** retries until the condition is true or the timeout runs out (5 seconds by default):

```ts
await expect(page.getByRole('alert')).toHaveText('Saved');   // retries
expect(await page.getByRole('alert').textContent()).toBe('Saved');   // reads once, no retry
```

The second line is the most common source of flaky Playwright tests. It passes when the app is fast and fails when it is slow.

**Why `sleep` (`waitForTimeout`) is wrong.** A fixed wait is a guess about how fast the app is.

```text
sleep(2000) when the app takes 300 ms  -> 1.7 s wasted, every run, in every test
sleep(2000) when CI takes 2.5 s        -> fails, and someone raises it to 5000
web-first assertion                     -> continues 300 ms in, or waits up to the timeout
```

Default timeouts in `@playwright/test`: 30 s per test, 5 s per `expect`, no separate limit on actions and navigations (they are bounded by the test timeout) unless you set `actionTimeout` or `navigationTimeout`.

Other waits that are real signals, not guesses: `page.waitForResponse(url)`, `page.waitForURL(url)`, `page.waitForEvent('download')`, `expect.poll(fn)` for a value that is not on the page, and `expect(fn).toPass()` to retry a block.

**Why it matters on a real team.** Sleeps make a suite slow and flaky at the same time. Removing them is usually the single highest-value clean-up on an inherited suite.

**Common misconceptions.**
- "`waitForLoadState('networkidle')` makes tests stable." Pages with polling, analytics or websockets may never go idle, and "idle" says nothing about the element you need. Wait for the thing you assert on.
- "Raising the global timeout fixes flakiness." It hides it and makes real failures slower to report.

**What a senior answer adds.** Ban `waitForTimeout` with a lint rule (for example `eslint-plugin-playwright`'s `no-wait-for-timeout`), allow it only with a comment that explains why, and track how many remain.

## 7. Network interception and mocking

Playwright can see and change every request the page makes.

```ts
await page.route('**/api/cart', (route) => route.fulfill({ json: { items: [] } }));   // mock
await page.route('**/*.{png,jpg}', (route) => route.abort());                         // block
await page.route('**/api/price', async (route) => {                                   // patch a real response
  const response = await route.fetch();
  const json = await response.json();
  await route.fulfill({ response, json: { ...json, discount: 50 } });
});
const resp = await page.waitForResponse('**/api/checkout');                          // observe
await page.routeFromHAR('hars/cart.har', { url: '**/api/**', update: false });         // replay a recording
```

**HAR** (HTTP Archive) is a JSON recording of requests and responses. Record once with `update: true`, commit the file, and replay it so the test runs without the real backend.

**Why it matters on a real team.** Mocks let you test states that are hard to produce on a shared environment: empty lists, a 500 from the payment service, a 30-second timeout, a price with 12 decimal places. They also make UI tests independent of backend data.

**Common misconceptions.**
- "If everything is mocked, the test proves the feature works." It proves the UI handles the response you invented. If the real API changes shape, the mocked test still passes. Pair mocks with API contract tests or a few unmocked end-to-end tests.
- "Register the route after `goto`." Requests made during page load will already be gone. Register routes before the navigation that triggers them.

**What a senior answer adds.** Decide per layer: UI tests mock the edges they don't own, a thin set of end-to-end tests runs unmocked, and contract tests keep the mocks honest. Keep HAR files small (filter with `url`) and refresh them on a schedule.

## 8. Tabs, popups, frames, dialogs and shadow DOM

```ts
const popupPromise = page.waitForEvent('popup');           // 1. start waiting
await page.getByRole('link', { name: 'Open invoice' }).click();   // 2. trigger
const popup = await popupPromise;                           // 3. use it

const frame = page.frameLocator('#payment-iframe');         // iframe content
await frame.getByLabel('Card number').fill('4242424242424242');

page.once('dialog', (d) => d.accept());                     // alert / confirm / prompt
await page.getByRole('button', { name: 'Delete' }).click();
```

- **Popups and new tabs:** start `waitForEvent('popup')` (or `context.waitForEvent('page')`) **before** the click, or the event may fire before you listen.
- **Frames:** an iframe is a separate document. `page.getByText()` does not look inside it; scope with `frameLocator()` (or `locator('iframe').contentFrame()`).
- **Dialogs:** Playwright dismisses `alert`, `confirm` and `prompt` automatically unless you add a handler. A handler must accept or dismiss, or the page hangs.
- **Shadow DOM:** web components hide their markup in a shadow root. Playwright's locators pierce **open** shadow roots automatically. `document.querySelector` does not, and **closed** shadow roots are not pierced at all. XPath does not pierce shadow roots.

**Why it matters on a real team.** Payment forms (iframes), "open in new tab" links, SSO popups and design-system web components are where suites written for simple pages break.

**Common misconceptions.** "The element isn't found, so the locator is wrong." Check first whether it lives in an iframe or a new tab.

**What a senior answer adds.** For third-party iframes such as payment providers, test your side of the contract (correct iframe loads, success and failure callbacks handled) and use the provider's test mode; do not try to regression-test their widget.

## 9. File upload and download

```ts
await page.getByLabel('Receipt').setInputFiles('fixtures/receipt.pdf');   // from disk
await page.getByLabel('Receipt').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });

const downloadPromise = page.waitForEvent('download');
await page.getByRole('button', { name: 'Export CSV' }).click();
const download = await downloadPromise;
await download.saveAs(testInfo.outputPath(download.suggestedFilename()));
```

For a custom upload button that opens the OS file picker, wait for `page.waitForEvent('filechooser')` and call `fileChooser.setFiles()`.

**Why it matters.** Upload and export are business features (invoices, reports) that are often untested because people assume a browser test cannot touch files.

**Common misconception.** "Checking the file name is enough." Open the saved file and check its content, at least row count and headers.

**What a senior answer adds.** Generate test files in code (buffers) rather than committing large binaries, and test the size and type limits on the API, where they are enforced, with one UI test for the error message.

## 10. Authentication with storage state

Logging in through the form in every test is slow and repeats the same steps hundreds of times. Instead:

```text
setup project:  log in once  ──►  context.storageState({ path: '.auth/user.json' })
                                          │ cookies + localStorage (+ IndexedDB if asked)
test projects:  use: { storageState: '.auth/user.json' }   ──►  each test: new context, already logged in
```

```ts
// playwright.config.ts
projects: [
  { name: 'setup', testMatch: /.*\.setup\.ts/ },
  { name: 'chromium', use: { ...devices['Desktop Chrome'], storageState: '.auth/user.json' }, dependencies: ['setup'] },
]
```

**Why it matters on a real team.** It cuts minutes off every run and removes the login page as a single point of failure for the whole suite. The login form still gets its own dedicated tests.

**Common misconceptions.**
- "Commit the `.auth` file to save time." It contains a live session. It also expires. Generate it per run and gitignore it.
- "Storage state covers everything." It saves cookies and local storage (IndexedDB only if you pass `indexedDB: true`). Session storage is not saved.

**What a senior answer adds.** One state file per role (admin, buyer, read-only), created by API calls rather than the UI where the app allows it, and a check that the session lasts longer than the suite. The [example framework](../examples/playwright-ts/README.md) shows this pattern.

## 11. Visual comparison

```ts
await expect(page).toHaveScreenshot('checkout.png', { mask: [page.getByTestId('order-date')], maxDiffPixelRatio: 0.01 });
```

The first run writes a baseline and fails. Later runs compare pixel by pixel. Baselines are named per project and OS (for example `checkout-chromium-darwin.png`), because fonts and anti-aliasing differ between machines.

**Why it matters.** Functional assertions miss layout bugs: overlapping text, a button pushed off screen, a broken theme.

**Common misconceptions.**
- "Visual tests replace assertions." They catch different bugs, and a big diff tells you something changed, not what is wrong.
- "Make the tolerance generous so it stops failing." Then a real regression smaller than the tolerance passes. Lab 8 shows a style change that slips under a 1% tolerance.

**What a senior answer adds.** Generate and compare baselines in the same Docker image CI uses (for example `mcr.microsoft.com/playwright:v1.65.2-noble`), mask dynamic regions, screenshot components rather than whole pages, and require a human review for baseline updates.

## 12. Debugging tools: trace viewer, UI mode, codegen, inspector

| Tool | Command | Use it for |
|---|---|---|
| Trace viewer | `trace: 'on-first-retry'` in config, then `npx playwright show-trace trace.zip` | A CI failure you can't reproduce: DOM snapshot before and after each action, network, console, source |
| UI mode | `npx playwright test --ui` | Local work: watch mode, pick tests, time-travel through steps |
| Inspector / debug | `npx playwright test --debug` or `await page.pause()` | Step through a test line by line |
| Codegen | `npx playwright codegen <url>` | Record actions to get a first draft of locators |
| HTML report | `npx playwright show-report` | Overview of a run, with traces and screenshots attached |

**Why it matters.** A trace turns "fails in CI, passes for me" from a day of guessing into ten minutes of reading.

**Common misconception.** "Codegen writes my tests." It writes a draft. It has no assertions worth keeping, no page objects and no test data strategy.

**What a senior answer adds.** Make traces on retry the default in CI and upload `test-results/` as an artifact, so every failure arrives with its evidence.

## 13. Cross-browser projects and mobile emulation

```ts
projects: [
  { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
]
```

A **project** is the same tests with different settings. Device descriptors set viewport, user agent, device scale factor, `isMobile` and `hasTouch`. They do **not** give you a real phone: no real mobile browser, no real touch hardware, no mobile network or OS. See [07-mobile-testing](../07-mobile-testing/concepts.md) for where emulation stops.

**Why it matters.** Running everything on every browser multiplies run time. Most teams run all tests on one browser per pull request and the full browser matrix nightly or before release.

**Common misconception.** "Chromium passing means Chrome and Edge pass." Usually true for logic, not guaranteed for branded-browser features (codecs, enterprise policies). Use `channel: 'chrome'` or `channel: 'msedge'` when that matters.

**What a senior answer adds.** Choose the matrix from real usage data (analytics: which browsers and screen sizes your users have), tag a smoke subset to run everywhere, and say out loud which risks remain untested.
