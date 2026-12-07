# Web UI automation: interview questions

> 40 questions on browser automation, Playwright locators, waiting, network control, isolation, debugging and tool choice, with spoken-style answers. Tagged evenly across `[0-2]`, `[2-4]` and `[4-5]`.

Answers are written the way you would say them out loud. Version-specific details refer to Playwright 1.65.

## How browser automation works

### Q1 `[0-2]` How does a test tool actually click a button in a browser?
<details><summary>Answer</summary>

The tool does not move a real mouse. It sends a command to the browser over a protocol. Selenium uses W3C WebDriver: the client sends an HTTP request to a driver like chromedriver, and the driver tells the browser to click. Playwright talks to Chromium over the Chrome DevTools Protocol and to its Firefox and WebKit builds over its own protocols. The browser then fires the same mouse events a real click would, at the element's position.

**Follow-up they'll ask:** Is that the same as a real user click? Close, but not identical: there is no physical hardware, and the tool can, if you force it, click things a user could not reach. That is why Playwright checks actionability first.
</details>

### Q2 `[2-4]` What is the difference between WebDriver, CDP and WebDriver BiDi?
<details><summary>Answer</summary>

WebDriver classic is a W3C standard built on request and response over HTTP: one command, one reply, through a separate driver process. CDP is Chromium's own two-way protocol over a WebSocket; the browser can push events like "request started" or "console message". WebDriver BiDi is the newer W3C standard that brings that two-way, event-driven style to a cross-browser spec. Selenium 4 uses BiDi for features like listening to console logs and network events, alongside classic commands.

**Follow-up they'll ask:** Why does two-way matter? Because the tool can wait for events instead of polling, which is faster and less flaky, and it makes network interception possible.
</details>

### Q3 `[4-5]` Why do Playwright and Selenium behave differently architecturally?
<details><summary>Answer</summary>

Selenium is a client library that speaks a standard protocol to vendor-provided drivers, so it works with real branded browsers and any test runner, but waiting and lifecycle are your job. Playwright bundles its own server and downloads browser builds it has patched or pinned, so it can control everything with one event-driven connection: auto-waiting, network routing, multiple contexts, tracing. Playwright also ships a test runner with fixtures and parallelism. The trade-off is standard protocol and real vendor browsers versus deeper control and an integrated toolchain.

**Follow-up they'll ask:** Does Playwright's WebKit equal Safari? No. It is the WebKit engine in Playwright's build, not the Safari app. Use real Safari, for example on a device cloud, when Safari-specific risk is high.
</details>

### Q4 `[4-5]` How does Cypress's in-browser model change what you can test?
<details><summary>Answer</summary>

Cypress runs your test code inside the browser, next to the app, with a Node process proxying traffic. That gives great debugging: time-travel snapshots and direct access to the app's window. The cost is that commands are queued, not plain promises, a test drives one tab, and visiting a second origin needs `cy.origin()`. Multi-tab flows and two simultaneous users are harder than in Playwright, where each is just another page or context.

**Follow-up they'll ask:** When would you still pick Cypress? A front-end team already fluent in it, heavy use of component testing, and few multi-tab or multi-origin flows.
</details>

### Q5 `[4-5]` Your company has 2,000 Selenium Java tests. A manager wants to move to Playwright. What do you say?
<details><summary>Answer</summary>

I would not start with a rewrite. First I would measure the current pain: run time, flake rate, maintenance hours per week, and which of those Playwright would actually fix. If most flakiness is bad waits, fixing waits in Selenium might be cheaper. If we go ahead, I would run a two-week pilot on the ten most important flows, compare run time and flake rate, then write all new tests in Playwright, and migrate old ones only when they need changing anyway. Playwright has a Java binding, so the team's language can stay. I would delete a Selenium test only when its replacement has been green and catching the same bugs.

**Follow-up they'll ask:** What is the risk? Running two frameworks for a long time, with two sets of helpers and CI setup. Set a deadline and track percent migrated.
</details>

### Q6 `[4-5]` Compare Selenium, Cypress and Playwright honestly.
<details><summary>Answer</summary>

Selenium: widest language and real-browser support, a huge ecosystem, Grid, and Appium for mobile; but no built-in runner and you write your own waits. Cypress: excellent developer experience and component testing for JavaScript teams; but JS only, one tab, multi-origin needs extra work, and parallel runs across machines need Cypress Cloud or third-party tools. Playwright: fast, auto-waiting, network control, multiple contexts, tracing and a parallel runner included, in four languages; but it tests its own browser builds rather than real Safari, and its mobile support is emulation only. I pick based on the team's language, the browsers our users have, and the suite we already own.

**Follow-up they'll ask:** Which would you choose for a new React app? Playwright by default, because of speed, isolation and API testing in the same tool, unless the team is already productive in Cypress.
</details>

## Locators

### Q7 `[0-2]` Which locator do you use first in Playwright, and why?
<details><summary>Answer</summary>

`getByRole` with an accessible name, for example `getByRole('button', { name: 'Checkout' })`. It finds elements the way users and screen readers see them, so it survives CSS and layout changes. Next I use `getByLabel`, `getByPlaceholder` and `getByText`. Then `getByTestId` for elements without a good role or label. CSS and XPath are the last resort.

**Follow-up they'll ask:** When is a test id better than a role? For things with no stable visible text, like a chart container or an icon-only control the team cannot label yet.
</details>

### Q8 `[0-2]` What is a strict mode violation?
<details><summary>Answer</summary>

When you act on a locator that matches more than one element, Playwright throws instead of picking one. The error lists every match and suggests a unique locator. It protects you from clicking the wrong "Delete" button. The fix is to scope the locator, for example filter the row by text and then find the button inside it.

**Follow-up they'll ask:** Why not just use `.first()`? It silences the error but keeps the ambiguity. If the order changes, you click the wrong thing and the test may still pass.
</details>

### Q9 `[0-2]` What is the difference between a locator and an element handle?
<details><summary>Answer</summary>

A locator is a description of how to find an element; it is resolved again every time you use it. An element handle points to one specific DOM node. If the framework re-renders and replaces that node, the handle is stale. Locators avoid stale-element errors and work with auto-waiting, so Playwright recommends them over handles.

**Follow-up they'll ask:** What is the Selenium equivalent problem? `StaleElementReferenceException`, when a found `WebElement` is replaced in the DOM.
</details>

### Q10 `[2-4]` How do you click the "Remove" button in the row for "Backpack" in a table of 20 rows?
<details><summary>Answer</summary>

Filter the rows, then chain:

```ts
await page.getByRole('row').filter({ hasText: 'Backpack' }).getByRole('button', { name: 'Remove' }).click();
```

The filter narrows to one row by its visible text, and the chained locator only searches inside that row. In a page object I would expose `removeItem(name)` so tests never build this by hand.

**Follow-up they'll ask:** What if two rows contain "Backpack" (Backpack and Backpack Pro)? Filter on a more exact cell, for example `filter({ has: page.getByRole('cell', { name: 'Backpack', exact: true }) })`.
</details>

### Q11 `[2-4]` What are the gotchas with `filter({ has })` and `getByRole` names?
<details><summary>Answer</summary>

`has` and `hasNot` match **descendants**, not the element itself, so you cannot use them to check the element's own class. Role names match as a case-insensitive substring by default, so `{ name: 'Save' }` also matches "Save draft"; pass `exact: true` when that matters. And text matching normalizes whitespace, so extra spaces rarely matter, but different wording does.

**Follow-up they'll ask:** How do you see an element's accessible name? The accessibility snapshot in the trace or `error-context.md`, the Inspector's pick-locator tool, or the browser DevTools Accessibility pane.
</details>

### Q12 `[4-5]` How would you set a locator strategy for a team of 15 engineers?
<details><summary>Answer</summary>

Write it down and make it reviewable: roles and labels first, test ids second with one attribute name (`data-testid`), no XPath or layout-based CSS without a comment. Locators live only in page objects or components, never in test bodies. Developers own adding test ids and accessible names as part of "done". I would back it with lint rules and a short review checklist. A side benefit: when a role-based locator is impossible, that usually reveals an accessibility bug, so I route those to the developer.

**Follow-up they'll ask:** Developers say test ids clutter the markup. Some teams strip them in production builds; but if roles and labels are good, you need very few test ids in the first place.
</details>

## Waiting, flakiness and assertions

### Q13 `[0-2]` Why is `sleep` (`waitForTimeout`) a bad idea?
<details><summary>Answer</summary>

It is a guess about how fast the app is. If the app is faster, you waste time on every run. If the app is slower, for example on a busy CI machine, the test fails. People then raise the sleep, and the suite gets slower and still flaky. Wait for a real signal instead: an element's state, a URL, a network response.

**Follow-up they'll ask:** Is there ever a valid use? Rarely, for example when demonstrating a race in a lab or waiting out a known third-party delay you cannot observe. Comment why.
</details>

### Q14 `[0-2]` What does Playwright's auto-waiting do?
<details><summary>Answer</summary>

Before an action like click or fill, Playwright waits until the element is actionable. For a click that means visible, stable (not animating), able to receive events (nothing covering it) and enabled. For fill it also has to be editable. If it does not become actionable within the timeout, the action fails and the call log says which check never passed.

**Follow-up they'll ask:** Does `textContent()` auto-wait? It waits for the element to exist, but returns whatever text is there at that moment. It does not wait for the text you expect. Use `expect(locator).toHaveText()` for that.
</details>

### Q15 `[0-2]` What is a web-first assertion?
<details><summary>Answer</summary>

An assertion on a locator that retries until it passes or times out, like `await expect(locator).toBeVisible()` or `toHaveText('Saved')`. The default `expect` timeout is 5 seconds. Compare `expect(await locator.isVisible()).toBe(true)`, which reads once and fails if the element appears 50 ms later. Web-first assertions remove most timing flakiness.

**Follow-up they'll ask:** How do you retry something that isn't a locator, like an API value? `expect.poll(() => fetchStatus()).toBe('done')`, or `expect(async () => { ... }).toPass()` for a block of steps.
</details>

### Q16 `[2-4]` A test fails 1 in 10 runs. Walk me through what you do.
<details><summary>Answer</summary>

First I reproduce it on demand with `--repeat-each=20 --workers=4` and turn on traces for failures. I compare a failing trace with a passing one to find the step where they diverge. Then I check the usual causes in order: a one-shot read or sleep, shared data with another test, an environment or third-party dependency, and finally a real race in the app. If it is the test, I fix the wait or isolate the data. If it is the app, I file a bug with the trace. Meanwhile I quarantine it visibly (tag it, track it) rather than adding blind retries.

**Follow-up they'll ask:** Why not just set `retries: 2`? Retries keep the pipeline moving, but they hide real intermittent bugs. Use them in CI, but watch the "flaky" count in the report and fix what it shows.
</details>

### Q17 `[2-4]` Is `waitForLoadState('networkidle')` a good way to make tests stable?
<details><summary>Answer</summary>

Usually not. It waits until there have been no network connections for 500 ms, which may never happen on pages with polling, analytics or websockets, and when it does happen it says nothing about whether the element you need is ready. Playwright's own docs discourage it for testing. Wait for the specific thing you are about to assert or click.

**Follow-up they'll ask:** What do you wait on after submitting a form? The visible result (`toHaveURL`, a success message), or `waitForResponse` on the specific API call if the UI does not change.
</details>

### Q18 `[2-4]` What is the difference between test timeout, expect timeout and action timeout?
<details><summary>Answer</summary>

The test timeout (30 s by default) caps the whole test, including fixtures and hooks. The expect timeout (5 s by default) is how long each web-first assertion retries. Actions and navigations have no separate limit by default; they are bounded by the test timeout unless you set `actionTimeout` or `navigationTimeout`. For one slow test I use `test.slow()` or `test.setTimeout()`, not a global increase.

**Follow-up they'll ask:** Why set an `actionTimeout` at all? So a stuck click fails in, say, 10 s with a clear call log, instead of eating the whole 30 s test budget.
</details>

### Q19 `[2-4]` A test passed, but the feature was broken in production. How does that happen?
<details><summary>Answer</summary>

The test checked that something happened, not the right thing. Common versions: asserting a toast appeared but not the saved value, a negative assertion that passes on the wrong page (a hidden cart badge is also hidden on the login page), mocks that no longer match the real API, or a swallowed error in a try/catch. I fix it by asserting the business outcome, pairing negatives with a positive check of where we are, and occasionally breaking the feature on purpose to confirm the test goes red.

**Follow-up they'll ask:** How would you find more of these? Review assertions with "what would make this fail?", and use mutation-style checks: flip a feature flag or mock an error and see which tests stay green.
</details>

### Q20 `[4-5]` How do you bring a suite's flake rate down across a whole team?
<details><summary>Answer</summary>

Measure first: record each test's pass, fail and flaky status per run, from the JSON or blob report, and show the top offenders on a dashboard. Make the rules cheap to follow: lint rules against sleeps and one-shot assertions, a framework where data is created per test, and storage state instead of shared logins. Run new and changed tests with `--repeat-each` in the pull request. Quarantine flaky tests with an owner and a deadline, so they do not block others but also do not rot. Report the trend, not a single number, to the team.

**Follow-up they'll ask:** What is an acceptable flake rate? There is no universal number; agree a target with the team, and treat any test that flakes repeatedly as a bug with an owner.
</details>

## Network, mocking and data

### Q21 `[0-2]` What does `page.route` do?
<details><summary>Answer</summary>

It intercepts requests whose URL matches a pattern. You can let them continue, block them with `route.abort()`, answer them yourself with `route.fulfill()`, or fetch the real response and change it before the page sees it. It is how you mock an API in a UI test.

**Follow-up they'll ask:** Where must the route be registered? Before the navigation or action that sends the request, otherwise the request is already gone.
</details>

### Q22 `[2-4]` When would you mock the backend in a UI test and when not?
<details><summary>Answer</summary>

I mock to reach states that are hard or slow to create for real: empty lists, error responses, a slow payment service, unusual data. I also mock third-party services we do not own. I do not mock in the few end-to-end tests whose whole point is that frontend and backend work together. And I pair mocks with API contract tests, because a mock stays green even when the real API changes shape.

**Follow-up they'll ask:** How do you keep mocks realistic? Record real responses (HAR or saved JSON), refresh them on a schedule, and validate them against the API schema in a separate test.
</details>

### Q23 `[4-5]` What is HAR replay in Playwright and when is it useful?
<details><summary>Answer</summary>

A HAR file is a recording of HTTP requests and responses. `page.routeFromHAR(file, { update: true })` records real traffic into the file; later runs with `update: false` serve responses from it. It is useful when a page makes many API calls and hand-writing mocks would take too long, for example a dashboard. I limit it with the `url` option so only the API is replayed, not every image and font.

**Follow-up they'll ask:** Downsides? Recordings go stale and can contain tokens or personal data. Review them before committing and re-record regularly.
</details>

### Q24 `[4-5]` How would you test that the UI handles a slow or failing payment API?
<details><summary>Answer</summary>

Route the payment call and control it: fulfill with a 500 and assert the error message and that the order was not marked paid; fulfill after a delay and assert the spinner, the disabled pay button and that a second click does not send a second request; abort the request to simulate a network drop. I would count requests with `page.on('request')` to catch double submits. These go in the UI suite; the payment provider's real behaviour is tested in its sandbox at the API level.

**Follow-up they'll ask:** How do you delay a mocked response? Await a timer inside the route handler before calling `route.fulfill()`, or `route.fetch()` and then wait.
</details>

## Isolation, auth and multiple pages

### Q25 `[0-2]` What is a browser context?
<details><summary>Answer</summary>

A context is like a fresh incognito profile inside one browser: its own cookies, local storage and cache. Playwright's test runner gives every test a new context, so tests do not share login or data, and creating one is very fast compared with starting a browser. One context can have several pages, for example a popup.

**Follow-up they'll ask:** How do you test two users chatting? Two contexts in one test, one per user, both open at once.
</details>

### Q26 `[0-2]` How do you handle a JavaScript alert or confirm dialog?
<details><summary>Answer</summary>

Register a handler before the action that opens it: `page.once('dialog', d => d.accept())`, or `d.accept('text')` for a prompt, or `d.dismiss()`. Without a handler, Playwright dismisses the dialog automatically, which means a confirm is answered "Cancel" and a prompt returns null. That can make a test silently take the wrong branch.

**Follow-up they'll ask:** How do you check the dialog's text? `d.message()` inside the handler, with an `expect`.
</details>

### Q27 `[0-2]` How do you work with an element inside an iframe?
<details><summary>Answer</summary>

An iframe is a separate document, so page-level locators do not look inside it. Use `page.frameLocator('iframe[title="Payment"]')` and build locators from that, for example `.getByLabel('Card number')`. For nested iframes, chain `frameLocator` again. Pick the iframe by a stable attribute, not its position.

**Follow-up they'll ask:** How do you know the element is in an iframe? Inspect it in DevTools, or use the Inspector's pick-locator tool, which generates the frame chain for you.
</details>

### Q28 `[2-4]` How do you avoid logging in through the UI in every test?
<details><summary>Answer</summary>

A setup project logs in once and saves the session with `context.storageState({ path })`. The test projects depend on it and set `storageState` in `use`, so each test gets a fresh context that already has the cookies and local storage. The login page keeps its own dedicated tests. I gitignore the state file because it is a live session, and I re-create it each run because sessions expire.

**Follow-up they'll ask:** What if you need several roles? One setup test and one state file per role, and a fixture or project per role.
</details>

### Q29 `[2-4]` How do you handle a link that opens a new tab?
<details><summary>Answer</summary>

Start waiting for the popup before clicking, then await it: `const p = page.waitForEvent('popup'); await link.click(); const popup = await p;`. Then use `popup` like any page. Listening after the click is a race: it often works on fast pages, which is why it turns into an occasional flake.

**Follow-up they'll ask:** And a download? Same pattern with `waitForEvent('download')`, then `download.saveAs()` and check the file content.
</details>

### Q30 `[4-5]` How do you test role-based permissions in the UI without a slow suite?
<details><summary>Answer</summary>

Most permission checks belong at the API: for each role and endpoint, call it with that role's token and assert allowed or forbidden. That is fast and complete. In the UI I test that the controls follow the role (an admin sees "Delete", a viewer does not, and a viewer who forces the URL gets a proper error), using one storage state per role created by a setup project, ideally via API login. For approval flows, two contexts in one test: one user requests, the other approves.

**Follow-up they'll ask:** Why not only test the UI? Hiding a button is not security. The server must refuse the action, and only an API test proves that.
</details>

## Debugging, visual and tooling

### Q31 `[0-2]` What is the Playwright trace viewer?
<details><summary>Answer</summary>

A recording of a test run: every action with DOM snapshots before and after, network requests, console logs and the source line. You turn it on with the `trace` option (commonly `on-first-retry` in CI) and open it with `npx playwright show-trace trace.zip` or from the HTML report. It lets you debug a CI failure without reproducing it locally.

**Follow-up they'll ask:** What else helps locally? UI mode (`--ui`) for watch mode and time travel, and `--debug` or `page.pause()` to step through.
</details>

### Q32 `[0-2]` What is codegen good for, and what isn't it good for?
<details><summary>Answer</summary>

`npx playwright codegen <url>` records your clicks and typing as test code. It is good for finding a robust locator quickly and for learning the API. It is not a test: it has few meaningful assertions, no page objects, no data setup, and it records whatever you did, including detours. I use it as a draft and rewrite.

**Follow-up they'll ask:** How do you get a locator without recording a whole flow? The Inspector's "Pick locator" button, in `--debug` or UI mode.
</details>

### Q33 `[2-4]` How does `toHaveScreenshot` work, and why do visual tests fail in CI when they pass locally?
<details><summary>Answer</summary>

The first run saves a baseline image; later runs compare pixels and fail beyond a tolerance, producing actual, expected and diff images. Baselines include the browser and OS in the name, because fonts and anti-aliasing differ between macOS and Linux. So a Mac baseline will not match a Linux CI run. I generate baselines in the same Docker image CI uses, mask dynamic areas like dates, and screenshot components rather than whole pages.

**Follow-up they'll ask:** How do you choose the tolerance? Per screenshot, and small. A generous global tolerance lets real changes through.
</details>

### Q34 `[2-4]` A test passes locally and fails in CI. What do you check?
<details><summary>Answer</summary>

I start from the CI trace, not from guesses. Then the usual differences: viewport and headless mode (a menu collapses into a hamburger), time zone and locale (dates, number formats), slower CPU exposing races, missing fonts, and different test data or environment URL. I pin `timezoneId`, `locale` and `viewport` in the config, run CI in the official Playwright Docker image, and use one config for both with only retries and workers depending on `CI`.

**Follow-up they'll ask:** How do you reproduce CI locally? Run the same Docker image with the repo mounted, with `CI=1`.
</details>

### Q35 `[4-5]` How do you make debugging failures cheap for a whole team?
<details><summary>Answer</summary>

Every CI failure should arrive with its evidence: traces on first retry, screenshots on failure, the HTML report and `test-results` uploaded as artifacts, linked from the pull request. Test titles describe behaviour so the report reads well. Page objects keep steps readable in the trace. I would also add a short runbook for the top failure types (auth expired, environment down, visual baseline) so whoever is on rotation can triage in minutes.

**Follow-up they'll ask:** Storage cost of traces? Keep them only on retry or failure, and set a short artifact retention.
</details>

## Cross-browser, mobile and strategy

### Q36 `[0-2]` What is a project in the Playwright config?
<details><summary>Answer</summary>

A named set of settings the same tests run with: browser, device, base URL, storage state, which files to run. Typical projects are chromium, firefox, webkit and a mobile device. You pick one with `--project=chromium`. Projects can depend on others, like a setup project that logs in first.

**Follow-up they'll ask:** Can a project run only some tests? Yes, with `testMatch`, `testIgnore` or `grep` per project.
</details>

### Q37 `[2-4]` What does Playwright's mobile emulation give you and what doesn't it?
<details><summary>Answer</summary>

A device descriptor like `devices['Pixel 7']` sets the viewport, user agent, device scale factor, `isMobile` and touch support, so responsive layouts and touch handlers can be tested. It does not give you a real mobile browser or OS: the engine is still desktop Chromium or Playwright's WebKit, there is no real hardware, keyboard, network or OS behaviour, and native apps are out of scope. For those you need real devices or a device cloud, and for native apps, Appium or platform tools.

**Follow-up they'll ask:** So is it worth running? Yes, for layout and responsive bugs, which are most mobile-web bugs, at almost no cost.
</details>

### Q38 `[2-4]` How do you test a component that uses shadow DOM?
<details><summary>Answer</summary>

Playwright's locators pierce open shadow roots automatically, so `getByRole` and CSS locators find elements inside web components without special syntax. Two exceptions: XPath does not pierce shadow roots, and closed shadow roots cannot be reached. `document.querySelector` inside `page.evaluate` also does not pierce. If a component uses a closed root, I ask developers for an accessible API (roles, labels) on the host or test it at the component level.

**Follow-up they'll ask:** How is that different in Selenium? Selenium 4 has `getShadowRoot()` on an element; you step into each shadow root explicitly.
</details>

### Q39 `[4-5]` Which browsers and devices would you run, and how often?
<details><summary>Answer</summary>

I decide from real usage data, not habit: analytics tell me the browser and screen-size mix. Typically a fast pull-request run on one browser with the full suite or a smoke subset, then the full matrix of Chromium, Firefox, WebKit and one or two mobile viewports nightly or before release. Real Safari and real devices on a device cloud for the few flows where they matter, like payments. And I say clearly which combinations are not covered, so the risk is a decision, not an accident.

**Follow-up they'll ask:** How do you keep the matrix affordable? Shard across machines, tag smoke tests for the wide matrix, and push logic checks down to API and unit tests.
</details>

### Q40 `[4-5]` How would you design the UI test suite for a new checkout feature?
<details><summary>Answer</summary>

I would start from the risks: wrong totals, payment failures, double charges, broken on mobile. Most combinations (tax rules, discount codes, currencies) go to API and unit tests. The UI suite gets a few end-to-end flows: happy path, declined card, and a mocked slow or failing payment call to check error handling and double submit. I use storage state for login and API calls for cart setup, role-based locators in page objects, one visual check on the summary component, and a mobile viewport project for the layout. Each test asserts the business outcome, not just "a page loaded".

**Follow-up they'll ask:** How many UI tests? As few as cover the user-visible risks; I would rather have 8 stable ones than 40 that overlap and flake.
</details>
