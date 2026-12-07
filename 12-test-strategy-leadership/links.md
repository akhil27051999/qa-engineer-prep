# Test strategy and leadership: links

> Primary sources for test strategy, metrics, agile testing, release practices and team leadership. All levels; the books and SRE chapters matter most at `[4-5]`. Every link returned HTTP 200 when checked on 2026-12-07.

## Syllabi and strategy models

- [ISTQB Foundation Level (CTFL v4.0)](https://www.istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/): standard vocabulary for test plans, entry/exit criteria and risk-based testing; download the syllabus here.
- [ISTQB Advanced Test Management (CTAL-TM v3.0)](https://www.istqb.org/certifications/certified-tester-advanced-level-test-management-ctal-tm-v3-0/): the test manager's view of strategy, estimation, metrics and stakeholder reporting.
- [Heuristic Test Strategy Model (James Bach)](https://www.satisfice.com/download/heuristic-test-strategy-model): a checklist of product elements, quality criteria and techniques for building a test strategy quickly.

## Test levels and automation strategy

- [The Practical Test Pyramid (Martin Fowler site)](https://martinfowler.com/articles/practical-test-pyramid.html): long worked explanation of which tests to write at which level.
- [TestPyramid (Martin Fowler bliki)](https://martinfowler.com/bliki/TestPyramid.html): the short original idea, good for a one-minute interview answer.
- [Just Say No to More End-to-End Tests (Google Testing Blog)](https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html): the argument for fewer E2E tests and faster feedback.
- [Software Engineering at Google, ch. 11: Testing Overview](https://abseil.io/resources/swe-book/html/ch11.html): how a large org thinks about test size, scope and developer-owned testing.
- [Software Engineering at Google, ch. 14: Larger Testing](https://abseil.io/resources/swe-book/html/ch14.html): when and how to use end-to-end and other large tests.
- [Agile Testing Quadrants (Lisa Crispin)](https://lisacrispin.com/2011/11/08/using-the-agile-testing-quadrants/): a map of test types used to spot gaps in a team's testing.

## Metrics

- [DORA metrics guide](https://dora.dev/guides/dora-metrics-four-keys/): official definitions of the delivery metrics (lead time, deployment frequency, change failure rate, recovery time); check here for the current set.
- [DORA research home](https://dora.dev/): the research programme and yearly reports behind the metrics.
- [TestCoverage (Martin Fowler bliki)](https://martinfowler.com/bliki/TestCoverage.html): why coverage is useful for finding untested code and harmful as a target.

## Flaky tests and regression suites

- [Flaky Tests at Google and How We Mitigate Them](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html): primary source on flakiness causes and handling at scale.
- [Eradicating Non-Determinism in Tests (Martin Fowler)](https://martinfowler.com/articles/nonDeterminism.html): causes of flaky tests and the quarantine approach.
- [Playwright: retries](https://playwright.dev/docs/test-retries): how retries work and how Playwright labels flaky tests.
- [Playwright: annotations and tags](https://playwright.dev/docs/test-annotations): tagging tests (`@smoke`, `@quarantine`) and skip/fixme.
- [Playwright: reporters](https://playwright.dev/docs/test-reporters): JSON and other reporters used to compute suite metrics.
- [Playwright: command line](https://playwright.dev/docs/test-cli): `--grep`, `--shard`, `--repeat-each`, `--fail-on-flaky-tests` and other flags.
- [GitHub CLI: gh run list](https://cli.github.com/manual/gh_run_list): listing CI runs with `--json` for pass/fail trends.

## Agile, shift-left and requirements

- [The Scrum Guide](https://scrumguides.org/scrum-guide.html): the official definition of Scrum roles, events and the Definition of Done.
- [Three Amigos (Agile Alliance glossary)](https://www.agilealliance.org/glossary/three-amigos/): definition of the business-dev-test conversation.
- [Given-When-Then (Agile Alliance glossary)](https://www.agilealliance.org/glossary/gwt/): the template for testable acceptance criteria.
- [Behaviour-Driven Development (Cucumber docs)](https://cucumber.io/docs/bdd/): discovery, formulation and automation of examples.

## Release, production and incidents

- [Feature Toggles (Martin Fowler site)](https://martinfowler.com/articles/feature-toggles.html): types of flags, their testing cost and flag debt.
- [CanaryRelease (Martin Fowler bliki)](https://martinfowler.com/bliki/CanaryRelease.html): short definition of canary releases.
- [Canarying Releases (Google SRE Workbook)](https://sre.google/workbook/canarying-releases/): how to run and evaluate a canary in practice.
- [Testing for Reliability (Google SRE Book)](https://sre.google/sre-book/testing-reliability/): testing from an operations angle, including production probes.
- [Postmortem Culture (Google SRE Book)](https://sre.google/sre-book/postmortem-culture/): blameless postmortems, the model for escaped-bug retros.
- [PagerDuty Postmortem Guide](https://postmortems.pagerduty.com/): a practical, step-by-step postmortem process and templates.

## Books

- [Agile Testing and More Agile Testing (Crispin and Gregory)](https://agiletester.ca/): the standard books on the tester's role in agile teams.
- [Accelerate (Forsgren, Humble, Kim)](https://itrevolution.com/product/accelerate/): the research behind the DORA metrics and what drives delivery performance.
- [Explore It! (Elisabeth Hendrickson)](https://pragprog.com/titles/ehxta/explore-it/): exploratory testing with charters, the human side of a test strategy.
- [Specification by Example (Gojko Adzic)](https://gojko.net/books/specification-by-example/): turning requirements into concrete, testable examples.
