# Web UI automation: links

> Official docs and primary sources for browser automation, Playwright, Selenium and Cypress. For all levels. Every link returned HTTP 200 on 2026-12-07.

## Playwright: core

- [Getting started](https://playwright.dev/docs/intro): install, first test, project layout.
- [Locators](https://playwright.dev/docs/locators): `getByRole` and friends, filtering, chaining, strictness. Read this one twice.
- [Other locators](https://playwright.dev/docs/other-locators): CSS, XPath, shadow DOM rules, and why they are the last resort.
- [Actionability checks](https://playwright.dev/docs/actionability): exactly which checks each action waits for.
- [Assertions](https://playwright.dev/docs/test-assertions): the full list of web-first assertions, `expect.poll`, `toPass`, soft assertions.
- [Best practices](https://playwright.dev/docs/best-practices): the official stance on locators, isolation and what not to test.
- [Timeouts](https://playwright.dev/docs/test-timeouts): test, expect, action and navigation timeouts and their defaults.
- [Browser contexts](https://playwright.dev/docs/browser-contexts): isolation model and multi-user tests.
- [Fixtures](https://playwright.dev/docs/test-fixtures): `test.extend`, scopes, auto fixtures; the basis of a framework.

## Playwright: network, pages, files, auth

- [Network](https://playwright.dev/docs/network): `route`, `fulfill`, `abort`, `waitForResponse`, websockets.
- [Mock APIs](https://playwright.dev/docs/mock): mocking, patching real responses, HAR record and replay.
- [Pages](https://playwright.dev/docs/pages): multiple pages, popups and new tabs.
- [Frames](https://playwright.dev/docs/frames): `frameLocator` and frame objects.
- [Dialogs](https://playwright.dev/docs/dialogs): alert, confirm, prompt, beforeunload and the auto-dismiss default.
- [Actions / input](https://playwright.dev/docs/input): fill, click, keyboard, file upload, drag and drop.
- [Downloads](https://playwright.dev/docs/downloads): waiting for and saving downloads.
- [Authentication](https://playwright.dev/docs/auth): setup projects and `storageState`, one or many roles.
- [Clock](https://playwright.dev/docs/clock): freezing and moving time for date-dependent UI.

## Playwright: debugging, visual, running at scale

- [Trace viewer](https://playwright.dev/docs/trace-viewer): recording and reading traces, the main CI debugging tool.
- [UI mode](https://playwright.dev/docs/test-ui-mode): watch mode, time travel and pick-locator.
- [Debugging](https://playwright.dev/docs/debug): Inspector, `--debug`, `page.pause()`, VS Code.
- [Codegen](https://playwright.dev/docs/codegen): recording a draft test and generating locators.
- [Visual comparisons](https://playwright.dev/docs/test-snapshots): `toHaveScreenshot`, baselines, thresholds, masking.
- [Projects](https://playwright.dev/docs/test-projects): cross-browser and setup projects, dependencies.
- [Emulation](https://playwright.dev/docs/emulation): devices, viewport, locale, time zone, geolocation, color scheme.
- [Retries](https://playwright.dev/docs/test-retries): how retries work and how "flaky" is reported.
- [Sharding](https://playwright.dev/docs/test-sharding): splitting a suite across machines and merging reports.
- [Continuous integration](https://playwright.dev/docs/ci): CI setup for GitHub Actions and others.
- [Docker](https://playwright.dev/docs/docker): official images, useful for matching CI locally and for visual baselines.
- [Release notes](https://playwright.dev/docs/release-notes): check here before quoting when a feature arrived.
- [Playwright on GitHub](https://github.com/microsoft/playwright): source, issues and discussions.
- [eslint-plugin-playwright](https://github.com/playwright-community/eslint-plugin-playwright): lint rules such as `no-wait-for-timeout` and `prefer-web-first-assertions`.

## Protocols and standards

- [W3C WebDriver](https://www.w3.org/TR/webdriver2/): the classic WebDriver standard Selenium speaks.
- [W3C WebDriver BiDi](https://www.w3.org/TR/webdriver-bidi/): the bidirectional, event-based successor being built now.
- [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/): the protocol Playwright and Puppeteer use for Chromium.
- [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/): the roles behind `getByRole`.
- [Accessible Name and Description Computation 1.2](https://www.w3.org/TR/accname-1.2/): how an element's accessible name (the `name` in `getByRole`) is worked out.
- [MDN: Using shadow DOM](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM): open vs closed shadow roots.

## Selenium and Cypress (for comparison)

- [Selenium documentation](https://www.selenium.dev/documentation/): official guide to WebDriver, Grid and the language bindings.
- [Selenium waits](https://www.selenium.dev/documentation/webdriver/waits/): implicit vs explicit waits, the Selenium side of the "why sleep is wrong" story.
- [Selenium BiDi](https://www.selenium.dev/documentation/webdriver/bidi/): what Selenium supports over WebDriver BiDi today.
- [Selenium Manager](https://www.selenium.dev/documentation/selenium_manager/): automatic driver and browser management.
- [Cypress: why Cypress](https://docs.cypress.io/app/get-started/why-cypress): Cypress's own description of its model and strengths.
- [Cypress: trade-offs](https://docs.cypress.io/app/references/trade-offs): Cypress's own list of permanent and temporary limits. Honest and worth quoting.

## Background reading

- [Testing Library: query priority](https://testing-library.com/docs/queries/about/): the "query like a user" priority that Playwright's locators follow.
- [Martin Fowler: PageObject](https://martinfowler.com/bliki/PageObject.html): the original description of the page object pattern.
- [Google Testing Blog: Flaky tests at Google and how we mitigate them](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html): a primary source on flakiness at scale.
