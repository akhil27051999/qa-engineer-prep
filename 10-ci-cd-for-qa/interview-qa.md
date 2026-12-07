# CI/CD for QA: Interview Q&A

> 36 questions on pipelines, GitHub Actions with Playwright, Docker, environments, quality gates, flaky tests, release testing and branch strategy. Spread evenly across `[0-2]`, `[2-4]` and `[4-5]`.

Say your answer out loud first, then open the block. "In the lab" refers to real runs in [labs.md](labs.md).

---

## Pipeline basics

### Q1 `[0-2]` What is CI/CD, and where do automated tests fit?
<details><summary>Answer</summary>

CI, continuous integration, means developers merge small changes often and a pipeline builds and tests every change automatically. CD means every change that passes can be released (continuous delivery) or is released automatically (continuous deployment). Tests are the safety net that makes this possible: fast checks on each pull request, a smoke test after every deploy, and a bigger regression suite on a schedule. Without reliable tests, CI/CD just ships bugs faster.

**Follow-up they'll ask:** What's the difference between delivery and deployment? Delivery keeps a human button before production; deployment has no button.
</details>

### Q2 `[0-2]` What tests would you run on a pull request versus nightly?
<details><summary>Answer</summary>

On a pull request I want fast, reliable feedback about that change: lint, type checks, unit tests, API tests and a focused set of end-to-end tests for critical journeys, ideally under about 15 minutes. Nightly I run what's too slow or broad for every PR: the full end-to-end regression across browsers, long scenarios, performance load tests. Nightly failures get triaged the next morning by an owner.

**Follow-up they'll ask:** What if a nightly-only test finds a bug? Fix it, then ask whether a faster test could have caught it on the PR, and add that.
</details>

### Q3 `[0-2]` What is a smoke test after deployment?
<details><summary>Answer</summary>

A small set of tests that runs right after a deployment to prove that this deployment works: the app is up, health checks pass, a user can log in, view a product, and start checkout. It runs in minutes against the environment just deployed. If it fails, we roll back. It doesn't try to cover every feature; that's regression's job.

**Follow-up they'll ask:** How do you select smoke tests in Playwright? Tag them, like `@smoke`, and run `npx playwright test --grep @smoke`.
</details>

### Q4 `[0-2]` What is an artifact in CI, and why upload test reports as artifacts?
<details><summary>Answer</summary>

An artifact is a file a job saves so you can download it after the run, like a build output or a test report. I upload the Playwright HTML report and traces so anyone can open a failure, see screenshots, network calls and the DOM at each step, without re-running the test. The upload step must run even when tests fail, which in GitHub Actions means `if: ${{ !cancelled() }}`.

**Follow-up they'll ask:** How long do you keep them? Short for per-shard blobs, a day or so; a couple of weeks for merged reports. Long retention costs storage.
</details>

### Q5 `[2-4]` Why "build once, deploy many"?
<details><summary>Answer</summary>

Because the thing you tested should be the thing you ship. If you rebuild for staging and again for production, the two builds can differ: a dependency resolved differently, a build flag, an environment baked in. Building one artifact (a container image with a version tag) and promoting it through environments means test results on staging are about the exact bits going to production. Environment differences go in configuration, not in the build.

**Follow-up they'll ask:** How do tests know which version they're testing? The app exposes a version or commit SHA on a `/health` or `/version` endpoint, and the pipeline checks it before running.
</details>

### Q6 `[4-5]` How would you design the test stages of a pipeline for a new product team?
<details><summary>Answer</summary>

I'd start from the risks and the feedback time developers will accept. PR stage: lint, types, unit, API and contract tests, plus a small sharded e2e set for critical journeys on a preview environment, target under 15 minutes, all required checks. On merge: build the image once, deploy to staging, run smoke, then regression on that build. Nightly: full cross-browser e2e, performance load test, security scans. Production: post-deploy smoke and synthetic monitoring with rollback rules. Each stage gets an owner and a written response rule, and I measure PR time and flaky rate from day one.

**Follow-up they'll ask:** What would you leave out at first? Visual regression across many browsers and big coverage thresholds; add them once the basics are trusted.
</details>

---

## GitHub Actions and Playwright

### Q7 `[0-2]` What are the basic steps of a GitHub Actions workflow for Playwright?
<details><summary>Answer</summary>

Check out the code, set up Node, run `npm ci`, install browsers with `npx playwright install --with-deps`, run `npx playwright test`, and upload the HTML report as an artifact even on failure. The workflow is a YAML file in `.github/workflows/`, triggered on pull requests and pushes to `main`. I also set a job timeout so a hung run doesn't burn hours.

**Follow-up they'll ask:** What does `--with-deps` do? On Linux it also installs the operating system libraries the browsers need.
</details>

### Q8 `[0-2]` Why does `npm ci` not install the browsers?
<details><summary>Answer</summary>

`npm ci` installs the npm packages, including `@playwright/test`, but the browsers are separate downloads matched to that exact Playwright version. You install them with `npx playwright install`, or you use the official Playwright Docker image, which already has them. If you forget, you get "Executable doesn't exist" with a box telling you to run `npx playwright install`; I reproduced exactly that in the lab.

**Follow-up they'll ask:** Should you install all browsers? Only the ones you test; installing three when you test one wastes time on every run.
</details>

### Q9 `[2-4]` How does sharding work in Playwright, and how do you get one report?
<details><summary>Answer</summary>

`--shard=2/4` tells Playwright to run the second quarter of the tests, so four CI jobs each run a quarter in parallel. With `fullyParallel: true` it splits by individual test; otherwise by file. In CI, each shard uses the `blob` reporter and uploads its blob as an artifact with a unique name. A final job downloads all blobs into one folder and runs `npx playwright merge-reports --reporter html ./all-blob-reports` to produce a single HTML report. I ran this locally with two shards and merged them into one report.

**Follow-up they'll ask:** How does Playwright balance shards? By test count, not duration, so slow tests can bunch up on one shard.
</details>

### Q10 `[2-4]` Should you cache Playwright browsers in CI?
<details><summary>Answer</summary>

The Playwright docs advise against it: restoring the cache takes about as long as downloading the browsers, and on Linux the system dependencies can't be cached anyway. I cache the npm download cache through `setup-node` with `cache: npm`, which helps more. If a team really wants to cache browsers, the cache key must include the Playwright version, or an upgrade restores stale browsers. Another option is running the job in the official Playwright container image, where browsers are already present.

**Follow-up they'll ask:** What's the risk of a bad cache key? A version mismatch that fails with "Executable doesn't exist" right after an upgrade.
</details>

### Q11 `[2-4]` What do `retries`, `trace: 'on-first-retry'` and `forbidOnly` do in a CI config?
<details><summary>Answer</summary>

`retries` re-runs a failed test; if it passes on retry, Playwright reports it as flaky rather than hiding it. `trace: 'on-first-retry'` records a full trace only when a test is retried, so failures come with debugging data but passing runs stay cheap. `forbidOnly` fails the run if someone committed a `test.only`, which would otherwise silently skip the whole suite. I enable all three only when `process.env.CI` is set.

**Follow-up they'll ask:** Doesn't `retries` hide problems? Only if nobody reads the flaky count; I track it and act on it.
</details>

### Q12 `[2-4]` What is a matrix in GitHub Actions and when would you use one?
<details><summary>Answer</summary>

A matrix runs the same job once per combination of values, for example shard indexes 1 to 4, or browsers Chromium, Firefox and WebKit, or operating systems. It's how you get parallel shards or cross-browser coverage without copying jobs. I set `fail-fast: false` so one failing combination doesn't cancel the others, because I want the full picture. Matrix size multiplies cost, so cross-browser matrices usually run nightly, not on every PR.

**Follow-up they'll ask:** How do you get one report from a matrix? Same as shards: blob reports per job, then merge-reports in a final job.
</details>

### Q13 `[4-5]` How do you keep a CI workflow secure?
<details><summary>Answer</summary>

Give the workflow the least `permissions` it needs, pin actions to versions (major tags at least, commit SHAs under a strict policy), and keep secrets in the secret store, never in YAML or logs. Don't use `pull_request_target` together with checking out and running the PR's code, because that runs untrusted code with your secrets. Use environments with required reviewers for production deploys, and review any change to workflow files like code. Tests get test-only credentials that can't touch real customer data.

**Follow-up they'll ask:** How do you debug a secret without printing it? Check presence, like `test -n "$VAR" && echo present`, never the value.
</details>

---

## Docker and environments

### Q14 `[0-2]` Why run Playwright tests in Docker?
<details><summary>Answer</summary>

To get the same operating system, browsers, fonts and libraries everywhere, which removes most "works on my machine" problems. The official image `mcr.microsoft.com/playwright:v<version>-noble` has the browsers and system dependencies; you add your project and run `npm ci`. It matters a lot for screenshot tests, because fonts render differently on macOS and Linux. In the lab I built an image on the official base and all 11 tests, API and UI, passed inside it.

**Follow-up they'll ask:** Which flags do you pass to `docker run`? `--ipc=host` so Chromium doesn't run out of shared memory, and `--init` to avoid zombie processes.
</details>

### Q15 `[2-4]` Why must the Playwright Docker image version match the npm package version?
<details><summary>Answer</summary>

Each Playwright release expects specific browser builds. The image contains the builds for its own version; the package in your lock file looks for the builds for its version. If they differ, Playwright can't find its browser and fails. So I pin both to the exact same version, never use `latest`, and update them in the same PR, ideally with a small CI check that compares the two strings.

**Follow-up they'll ask:** Does the image include `@playwright/test`? No, only browsers and dependencies; you still install the package.
</details>

### Q16 `[0-2]` What is a preview (ephemeral) environment?
<details><summary>Answer</summary>

A short-lived copy of the application deployed for one pull request, with its own URL, and destroyed when the PR closes. End-to-end tests run against it, so they test exactly that change in isolation, without fighting over a shared staging environment. The pipeline waits until it's healthy, passes the URL to the tests as `BASE_URL`, and seeds the data the tests need.

**Follow-up they'll ask:** What's the downside? Cost and start-up time, and the environment may not have every real integration.
</details>

### Q17 `[2-4]` How do you manage test data in CI so parallel tests don't collide?
<details><summary>Answer</summary>

Each test creates the data it needs, through the API because that's fast, with unique values such as an ID including the timestamp and worker index. Reference data like the product catalogue is seeded once per environment by a script. No test relies on data another test created or on hand-made records. Tests clean up after themselves, or the environment is short-lived enough that it doesn't matter. Shared logins become per-worker accounts, so one test logging out doesn't break another.

**Follow-up they'll ask:** How do you log in quickly in every test? Log in once in a setup project, save `storageState`, and reuse it.
</details>

### Q18 `[4-5]` Shared staging is the main source of flaky failures. What do you propose?
<details><summary>Answer</summary>

First I'd show the data: what share of failures trace back to environment problems like others' deploys, broken shared data or a downstream service down. Then I'd move PR e2e tests to ephemeral preview environments with seeded data, so each PR is isolated. Staging stays for integration and release testing, with a deploy schedule and an owner. For third-party dependencies that are flaky, use contract tests and mocks in PR tests and real integrations in a smaller scheduled suite. I'd track environment-caused failures before and after to prove the change.

**Follow-up they'll ask:** What if preview environments are too expensive? Start with the services that change most, share the rest, and shut previews down automatically after inactivity.
</details>

---

## Quality gates, flakiness and selection

### Q19 `[0-2]` What is a quality gate?
<details><summary>Answer</summary>

An automatic pass/fail rule in the pipeline that a change must meet to move forward, like "all unit tests pass", "no failed e2e tests", or "no new critical vulnerabilities". In GitHub you make it a required status check in branch protection, so a PR can't merge while it's red. In the lab I wrote a small script that reads the Playwright JSON report and fails if any test failed or the flaky count is over budget.

**Follow-up they'll ask:** Can a gate be too strict? Yes; slow or flaky gates get bypassed and stop being trusted.
</details>

### Q20 `[4-5]` What should block a merge, and what shouldn't?
<details><summary>Answer</summary>

Block on checks that are fast, reliable and about this change: build, lint, types, unit, API and contract tests, a focused e2e set, and security findings above an agreed severity. Don't block on the full cross-browser regression, long performance tests, quarantined flaky tests or visual diffs that need a human decision; those run but report. Every blocking check has to be trusted; if people routinely re-run it to get green, it shouldn't block until fixed.

**Follow-up they'll ask:** Coverage thresholds? Coverage on changed lines can work if the team agrees; total coverage thresholds tend to get gamed.
</details>

### Q21 `[2-4]` A test fails 1 in 10 runs in CI. What do you do?
<details><summary>Answer</summary>

First I make it reproducible: `--repeat-each=20` locally and in the CI image, and I open the trace from a failed run to see what the page showed. Common causes are a wait on time instead of state, shared data with another test, order dependence, or a real race in the app. If it can't be fixed today and it's blocking others, I tag it `@quarantine` with a ticket, an owner and a due date, so the PR gate skips it but a separate job keeps running it. Then I fix the cause, verify with repeats, and remove the tag.

**Follow-up they'll ask:** Would you just add a retry? Retries are already on in CI; they keep merges moving but the flaky report still flags it, and I act on that.
</details>

### Q22 `[2-4]` How do you detect flaky tests systematically?
<details><summary>Answer</summary>

Retries in CI make Playwright mark a test as flaky when it fails then passes; the HTML and JSON reports list them. I collect the JSON or JUnit results from every run, on `main` and nightly especially, into a dashboard or even a spreadsheet, and track flaky rate per test over time. `--fail-on-flaky-tests` can turn flakes into failures for a strict job. New tests get a `--repeat-each` run before merge to catch flakiness early.

**Follow-up they'll ask:** Which runs give the cleanest flake signal? Runs on `main` and nightly, because the code didn't change between attempts.
</details>

### Q23 `[4-5]` Write a flaky-test quarantine policy for a team of 30 engineers.
<details><summary>Answer</summary>

A test that flakes more than an agreed number of times in a week on `main` or nightly is quarantined within a day: tagged `@quarantine`, excluded from the PR gate, still run in a non-blocking job. Each quarantined test gets a ticket with an owner from the team that owns the feature and a due date, say two weeks. Past the due date it's fixed, rewritten, or deleted with a note on what coverage was lost. The quarantine list size and age are reported weekly, with a cap; if the cap is hit, the team spends time on fixes before new tests. A test can only leave quarantine after a clean `--repeat-each` run.

**Follow-up they'll ask:** Who decides a flake is a product bug? The test owner investigates; if it's a real race in the app, it becomes a product bug with normal priority.
</details>

### Q24 `[2-4]` How can you run fewer tests on a PR without losing safety?
<details><summary>Answer</summary>

Path filters on the workflow trigger so e2e runs only when app or test code changed. Tags like `@smoke` or `@checkout` to pick relevant groups. Playwright's `--only-changed=origin/main` runs test files changed since that ref, plus test files that import changed files; it needs full Git history, so `fetch-depth: 0` on checkout. Coverage-based test impact analysis maps tests to source files. Whatever selection I use, the full suite still runs on `main` or nightly to catch what selection misses.

**Follow-up they'll ask:** What does `--only-changed` miss? Changes outside the import graph: config, test data, backend services, environment.
</details>

### Q25 `[4-5]` Workers or shards: how do you decide, and how do you think about cost?
<details><summary>Answer</summary>

Workers run in parallel on one machine and cost nothing extra until CPU or memory runs out; beyond that, tests slow down and time out. The Playwright docs suggest one worker per CI job for stability and sharding for scale. Shards add machines: wall-clock time drops, but each shard repeats setup and is billed separately. I track PR feedback time and total runner minutes, add shards while setup is a small share of each shard's time and shards are balanced, and remove slow, low-value tests before buying more machines.

**Follow-up they'll ask:** How do you spot diminishing returns? When the slowest shard barely improves as you add shards, or setup dominates each job.
</details>

---

## Reporting, release and production

### Q26 `[0-2]` How do you report CI test results to the team?
<details><summary>Answer</summary>

In the PR, the `github` reporter annotates failing lines and the HTML report is attached as an artifact. For `main`, nightly and post-deploy smoke, a short chat message on failure with counts (passed, failed, flaky), a link to the report and who's looking. Trends go to a dashboard: pass rate, flaky rate and duration over time. I avoid posting every run, because noisy channels get muted.

**Follow-up they'll ask:** Where does the webhook URL live? In the CI secret store, passed as an environment variable.
</details>

### Q27 `[4-5]` What is a canary release and what does QA check during one?
<details><summary>Answer</summary>

A canary sends a small share of real traffic to the new version while most users stay on the old one, then increases the share in steps if things look good. QA makes sure smoke tests passed against the canary, and with SRE compares error rate, latency and key business metrics, like checkout success, between canary and the old version. Rollback criteria are agreed in advance. If metrics degrade, traffic goes back to the old version automatically or by decision.

**Follow-up they'll ask:** How is it different from blue-green? Blue-green switches all traffic at once between two full environments; canary shifts gradually.
</details>

### Q28 `[2-4]` How do feature flags affect testing?
<details><summary>Answer</summary>

Flags split deploying code from releasing it, so code can be in production but off. Testing must cover both states of any flag that will be switched on later, because both will be live at some point. In Playwright I set the flag through a test-only mechanism, like a header or cookie the app honours in test environments, or by mocking the flag service response with `page.route()`. I also push to remove flags after rollout, since each live flag multiplies the states to test.

**Follow-up they'll ask:** What's the risk of old flags? Dead code paths that nobody tests anymore but can still be switched on by accident.
</details>

### Q29 `[0-2]` What is testing in production, and is it safe?
<details><summary>Answer</summary>

It's running checks against the real production system: post-deploy smoke tests, synthetic monitoring that runs key journeys every few minutes, and gradual rollouts behind flags. It's safe if done carefully: read-only checks or dedicated test accounts that are excluded from billing and analytics, no load tests, and clear ownership. It adds to pre-production testing; it doesn't replace it.

**Follow-up they'll ask:** What can only production show? Real config, real traffic patterns, real third-party behaviour and real data volume.
</details>

### Q30 `[4-5]` You're asked to sign off a release. What evidence do you need?
<details><summary>Answer</summary>

I need to know the release candidate is a single tagged build and which commits it contains. Then: regression results on that exact build with failures explained, flaky tests and quarantined areas listed as known risks, results of exploratory testing on the riskiest changes, performance and security checks where relevant, and open bugs with severity and an agreed decision for each. I also check the rollback plan and smoke suite are ready. My sign-off states the residual risks plainly; the release decision is shared with product and engineering.

**Follow-up they'll ask:** What if regression has two unexplained failures on release day? Investigate them first; ship only with an explanation and an agreed risk decision, never "it's probably flaky".
</details>

### Q31 `[4-5]` How do you measure whether your CI test stages are healthy?
<details><summary>Answer</summary>

I watch a few numbers. PR feedback time (median and slowest), flaky rate and size and age of the quarantine list, how often people re-run jobs or bypass gates, escaped defects that a test should have caught, and total runner minutes. Trends matter more than single values. If PR time creeps up, I look for slow tests to push down the pyramid; if re-runs rise, flakiness is eroding trust and gets priority.

**Follow-up they'll ask:** Which single number would you pick? Re-run rate, because it shows directly whether people trust the pipeline.
</details>

---

## Branch strategy and troubleshooting scenarios

### Q32 `[0-2]` What is trunk-based development and how does it affect testing?
<details><summary>Answer</summary>

Developers work on very short-lived branches, hours to a day or two, and merge into `main` often; unfinished features hide behind flags. `main` must always be releasable, so PR checks must be fast and trustworthy, and flags need tests in both states. Compared with long-lived branches, problems surface earlier and in smaller pieces, which makes them easier to find.

**Follow-up they'll ask:** What happens to testing with long-lived feature branches? Integration happens late, in a big batch, and failures are harder to pin to a cause.
</details>

### Q33 `[4-5]` All PRs were green, yet `main` is red after two merges. Why, and how do you prevent it?
<details><summary>Answer</summary>

Each PR was tested against the `main` it branched from, not against the other PR, so the combination was never tested. Shared test data changes can do the same. Short term, revert or fix forward fast. To prevent it, use a merge queue, which tests each PR merged with the latest `main` plus anything queued ahead of it, or require branches to be up to date before merging. Post-merge tests on `main` with an owner catch what slips through.

**Follow-up they'll ask:** Why not just require up-to-date branches? On busy repos it causes constant rebasing; a merge queue automates that.
</details>

### Q34 `[2-4]` Tests pass locally but fail in CI. Walk me through your debugging.
<details><summary>Answer</summary>

I start with the evidence CI already has: the failed log with `gh run view --log-failed`, then the HTML report and trace from the artifacts, which show what the page looked like when it failed. Then I reproduce CI conditions locally: `CI=1` so the config switches to CI settings, one worker, and ideally the same Docker image. Usual causes are timing on a slower machine, missing or shared test data, test order and parallelism, environment differences like time zone, locale or flags, and missing secrets. In the lab, a date test passed under UTC and failed under Asia/Kolkata with `Received: "2027-01-01"`, which is exactly this class of bug.

**Follow-up they'll ask:** How do you stop it recurring? Pin `timezoneId` and `locale` in config, run locally in the CI image, and fix the test to assert on state instead of timing.
</details>

### Q35 `[4-5]` Contributors' fork PRs always fail e2e because secrets are missing. What's your approach?
<details><summary>Answer</summary>

That's GitHub protecting the secrets: `pull_request` runs from forks don't receive repository secrets. I wouldn't work around it with `pull_request_target` plus checking out the fork's code, because that runs untrusted code with our secrets. Instead, I'd make PR tests need no real secrets: ephemeral environments with generated test credentials, or mocks for third parties. Tests that truly need secrets run only when the PR comes from the same repo, or after a maintainer approves, with a clear skip message otherwise. I'd document this in the contributing guide.

**Follow-up they'll ask:** What about Dependabot PRs? They also don't get repository secrets; they use a separate Dependabot secret store.
</details>

### Q36 `[4-5]` The e2e stage takes 45 minutes and developers want to make it optional. How do you respond?
<details><summary>Answer</summary>

I'd agree the problem is real, but making it optional usually means it stops being run or read. I'd look at the job timeline and report: how much is setup, which tests are slowest, which UI tests duplicate checks an API test could do. Quick wins: cancel outdated runs, install one browser, reuse login with `storageState`, shard. Bigger moves: push broad suites to nightly, keep a focused critical-path set on PRs, use path filters or `--only-changed`, delete low-value tests. I'd agree a time budget, say 15 minutes, and report progress against it each week.

**Follow-up they'll ask:** What if after all that it's still 25 minutes? Then the PR set is still too broad; cut it to the journeys that would cause an incident if broken, and move the rest to post-merge.
</details>
