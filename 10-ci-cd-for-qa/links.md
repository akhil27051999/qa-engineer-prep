# CI/CD for QA: Links

> Official docs and primary sources for running tests in pipelines: Playwright in CI, GitHub Actions, Docker, quality gates, flaky tests and release practices. Useful at all levels; the delivery and SRE sources matter most at `[4-5]`.

Every link below returned HTTP 200 when checked on 2026-12-07.

## Playwright in CI

- [Continuous Integration](https://playwright.dev/docs/ci): official CI guide, including the workers advice, container jobs and why browser caching is not recommended.
- [Setting up CI (intro)](https://playwright.dev/docs/ci-intro): the starter GitHub Actions workflow, step by step.
- [Sharding](https://playwright.dev/docs/test-sharding): `--shard`, blob reports, `merge-reports` and how `fullyParallel` affects balance.
- [Parallelism](https://playwright.dev/docs/test-parallel): workers, `fullyParallel`, serial mode and worker isolation.
- [Retries](https://playwright.dev/docs/test-retries): how retries work and how Playwright labels flaky tests.
- [Reporters](https://playwright.dev/docs/test-reporters): blob, html, json, junit, github and the environment variables for output files.
- [Trace viewer](https://playwright.dev/docs/trace-viewer): recording and reading traces from CI failures.
- [Docker](https://playwright.dev/docs/docker): the official image, `--ipc=host`, `--init`, root vs `pwuser`.
- [Browsers](https://playwright.dev/docs/browsers): installing browsers and system dependencies, and where binaries live.
- [Command line](https://playwright.dev/docs/test-cli): every CLI flag, including `--only-changed`, `--last-failed` and `--fail-on-flaky-tests`.
- [Annotations and tags](https://playwright.dev/docs/test-annotations): tagging tests (`@smoke`, `@quarantine`) and `skip`/`fixme`.
- [Timeouts](https://playwright.dev/docs/test-timeouts): test, expect and global timeouts, and why to set `globalTimeout` in CI.
- [Authentication](https://playwright.dev/docs/auth): logging in once with `storageState` to speed up suites.
- [Global setup and teardown](https://playwright.dev/docs/test-global-setup-teardown): setup projects for seeding and login.
- [Emulation](https://playwright.dev/docs/emulation): `timezoneId`, `locale`, viewport and other environment settings.
- [Clock](https://playwright.dev/docs/clock): controlling time in tests to avoid date and timer flakiness.
- [Official Playwright image on Microsoft Artifact Registry](https://mcr.microsoft.com/en-us/product/playwright/about): available tags for `mcr.microsoft.com/playwright`.

## GitHub Actions

- [GitHub Actions documentation](https://docs.github.com/en/actions): home page for everything below.
- [Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax): every key in a workflow file.
- [Events that trigger workflows](https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows): `pull_request`, `pull_request_target`, `schedule`, path filters, and fork behaviour.
- [Using a matrix](https://docs.github.com/en/actions/using-jobs/using-a-matrix-for-your-jobs): matrix strategy, `fail-fast` and limits.
- [Expressions](https://docs.github.com/en/actions/learn-github-actions/expressions): status functions such as `cancelled()`, `always()` and `success()`.
- [Concurrency](https://docs.github.com/en/actions/using-jobs/using-concurrency): cancelling superseded runs.
- [Storing workflow data as artifacts](https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts): uploading reports and retention.
- [Caching dependencies](https://docs.github.com/en/actions/using-workflows/caching-dependencies-to-speed-up-workflows): how the cache works and how keys are matched.
- [Using secrets](https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions): storing secrets and when they are not passed to workflows.
- [Security hardening for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions): least-privilege tokens, pinning actions, untrusted input.
- [About GitHub-hosted runners](https://docs.github.com/en/actions/using-github-hosted-runners/using-github-hosted-runners/about-github-hosted-runners): runner sizes and software, so you size workers correctly.
- [Billing for GitHub Actions](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions): how minutes are counted, for parallelism cost discussions.
- [About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches): required status checks, the mechanism behind quality gates.
- [Managing a merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue): preventing "green PR, red main".
- [gh run](https://cli.github.com/manual/gh_run): GitHub CLI commands for viewing logs, downloading artifacts and re-running jobs.
- [actions/checkout](https://github.com/actions/checkout): inputs such as `fetch-depth`.
- [actions/setup-node](https://github.com/actions/setup-node): Node version selection and npm caching.
- [actions/upload-artifact](https://github.com/actions/upload-artifact): inputs, unique-name rules and changes between major versions.
- [actions/download-artifact](https://github.com/actions/download-artifact): `pattern` and `merge-multiple` for merging shard reports.
- [actionlint](https://github.com/rhysd/actionlint): a static checker for workflow files that catches more than a YAML parser.

## Docker

- [docker container run reference](https://docs.docker.com/reference/cli/docker/container/run/): `--ipc`, `--init`, `--add-host` and the other flags used in the labs.

## Delivery practices

- [Continuous Integration (Martin Fowler)](https://martinfowler.com/articles/continuousIntegration.html): the classic description of CI practices and why they work.
- [The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html): which tests belong at which level, and why fast suites need few e2e tests.
- [Feature Toggles (Pete Hodgson on martinfowler.com)](https://martinfowler.com/articles/feature-toggles.html): kinds of flags and how they affect testing.
- [Feature Toggle (bliki)](https://martinfowler.com/bliki/FeatureToggle.html): the short definition.
- [Canary Release](https://martinfowler.com/bliki/CanaryRelease.html): gradual rollout to a subset of users.
- [Blue Green Deployment](https://martinfowler.com/bliki/BlueGreenDeployment.html): switching traffic between two environments.
- [Google SRE workbook: Canarying releases](https://sre.google/workbook/canarying-releases/): how to evaluate a canary with metrics.
- [Trunk Based Development](https://trunkbaseddevelopment.com/): the branching model and its effect on CI.
- [Continuous Delivery (Jez Humble)](https://continuousdelivery.com/): principles behind deployment pipelines and "build once".
- [DORA](https://dora.dev/): research on delivery performance metrics (deployment frequency, lead time, change failure rate, recovery time).
- [Flaky Tests at Google and How We Mitigate Them](https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html): a primary source on flakiness at scale and quarantine-style mitigations.
