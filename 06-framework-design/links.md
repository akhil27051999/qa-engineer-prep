# Framework design: links

> Official documentation and primary sources for building test frameworks with Playwright Test. All levels. Every link was checked and returned HTTP 200 on 2026-12-07.

## Playwright Test core

- [Configuration](https://playwright.dev/docs/test-configuration): every top-level option in `playwright.config.ts`.
- [Test use options](https://playwright.dev/docs/test-use-options): the `use` block: `baseURL`, viewport, locale, timezone, artifacts.
- [Projects](https://playwright.dev/docs/test-projects): browsers, environments and setup projects with `dependencies`.
- [Fixtures](https://playwright.dev/docs/test-fixtures): `test.extend`, worker scope, automatic and option fixtures, teardown order.
- [Parallelism](https://playwright.dev/docs/test-parallel): workers, `fullyParallel`, serial mode, worker index.
- [Sharding](https://playwright.dev/docs/test-sharding): splitting across machines and merging blob reports.
- [Retries](https://playwright.dev/docs/test-retries): retry behaviour, flaky status, serial mode retries.
- [Annotations](https://playwright.dev/docs/test-annotations): tags, `skip`, `fixme`, `slow`, filtering with grep.
- [Parameterize tests](https://playwright.dev/docs/test-parameterize): data-driven tests and option fixtures per project.
- [Global setup and teardown](https://playwright.dev/docs/test-global-setup-teardown): setup projects vs `globalSetup`.
- [Authentication](https://playwright.dev/docs/auth): `storageState` reuse, multiple roles, API login.
- [Web server](https://playwright.dev/docs/test-webserver): starting the app under test from config.
- [API testing](https://playwright.dev/docs/api-testing): the `request` fixture for seeding and API checks.
- [Command line](https://playwright.dev/docs/test-cli): every CLI flag.
- [Best practices](https://playwright.dev/docs/best-practices): official guidance on isolation, locators and CI.
- [TypeScript](https://playwright.dev/docs/test-typescript): how tests are compiled, and why to run `tsc` separately.

## Reporting and debugging

- [Reporters](https://playwright.dev/docs/test-reporters): list, html, junit, json, blob, github and custom reporters.
- [Trace viewer](https://playwright.dev/docs/trace-viewer): recording and reading traces.
- [Videos](https://playwright.dev/docs/videos): video recording options.
- [Continuous integration](https://playwright.dev/docs/ci): running in CI, artifacts, workers.
- [Allure Report for Playwright](https://allurereport.org/docs/playwright/): setting up the Allure reporter.

## Patterns

- [Playwright: Page object models](https://playwright.dev/docs/pom): the official POM example.
- [Martin Fowler: PageObject](https://martinfowler.com/bliki/PageObject.html): the original description and its intent.
- [Serenity/JS: Screenplay Pattern](https://serenity-js.org/handbook/design/screenplay-pattern/): actors, abilities, tasks and questions.
- [Martin Fowler: The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html): what to test at which level, which drives suite design.

## BDD

- [Cucumber: Behaviour-Driven Development](https://cucumber.io/docs/bdd/): BDD as a collaboration practice.
- [Cucumber: Gherkin reference](https://cucumber.io/docs/gherkin/reference/): Feature, Scenario, Given/When/Then, Scenario Outline.

## Config, secrets and ownership

- [The Twelve-Factor App: Config](https://12factor.net/config): keep config in the environment, not in code.
- [GitHub Actions: secrets](https://docs.github.com/en/actions/concepts/security/secrets): how CI secrets are stored and exposed to jobs.
- [GitHub: About code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners): routing reviews of shared framework code.

## Clean test code

- [Software Engineering at Google, chapter 12: Unit Testing](https://abseil.io/resources/swe-book/html/ch12.html): test clarity, DAMP over DRY, testing behaviour not implementation.
