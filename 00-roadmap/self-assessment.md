# Self-assessment

> Tick what you can already do, score each domain, and follow the link next to each gap to the file that closes it. All levels; do the `[0-2]` items even if you are senior.

## How to use this

1. Copy this file somewhere you can edit it (or fork the repo).
2. Tick a box **only if you could do it in an interview right now**: out loud, without notes, and answer one follow-up. "I have read about it" is not a tick.
3. Score each domain with the guide below.
4. Sort domains by score, lowest first, weighted by what your target job ads mention. That is your study order.
5. Redo it at the end of each study block. Rising scores are the only progress that counts.

## Scoring guide

Per domain, count ticks in your target level and below.

| Ticks at your level and below | Score | Meaning | Action |
|---|---|---|---|
| All, plus some above your level | 4 | Strong | Light review only. Use this domain for stories |
| All | 3 | Ready | Review the cheatsheet and interview questions the week before |
| More than half | 2 | Gaps | Do the labs for the unticked items, then the interview questions |
| Half or fewer | 1 | Weak | Full pass: concepts, labs, troubleshooting, interview questions |
| None | 0 | New | Start with concepts; plan a full week for it |

Rule of thumb: any **score below 2 in domains 01, 04, 05 or 06** is a priority for an automation-first role, because almost every loop tests them. Domains 07 and 08 matter only if the job asks for them.

---

## 01 Testing fundamentals

- [ ] `[0-2]` Explain verification vs validation with an example → [concepts](../01-testing-fundamentals/concepts.md)
- [ ] `[0-2]` Explain severity vs priority, and give a high-severity, low-priority bug → [interview-qa](../01-testing-fundamentals/interview-qa.md)
- [ ] `[0-2]` Name the test levels (unit, integration, system, acceptance) and what each catches → [concepts](../01-testing-fundamentals/concepts.md)
- [ ] `[0-2]` Apply equivalence partitioning and boundary values to an age field that accepts 18–65 → [labs](../01-testing-fundamentals/labs.md)
- [ ] `[0-2]` Walk through the bug life cycle and who owns each state → [concepts](../01-testing-fundamentals/concepts.md)
- [ ] `[0-2]` Explain smoke vs sanity vs regression testing → [cheatsheet](../01-testing-fundamentals/cheatsheet.md)
- [ ] `[2-4]` Build a decision table for a discount rule with three conditions → [labs](../01-testing-fundamentals/labs.md)
- [ ] `[2-4]` Draw a state-transition diagram for an order (placed, paid, shipped, cancelled) and derive tests → [labs](../01-testing-fundamentals/labs.md)
- [ ] `[2-4]` Explain the test pyramid and one case where a team should break it → [concepts](../01-testing-fundamentals/concepts.md)
- [ ] `[2-4]` Explain pairwise testing and when it saves real time → [concepts](../01-testing-fundamentals/concepts.md)
- [ ] `[4-5]` Explain risk-based testing and rank five features by risk with reasons → [concepts](../01-testing-fundamentals/concepts.md)
- [ ] `[4-5]` Answer "how do you know when to stop testing?" with exit criteria, not "when time runs out" → [interview-qa](../01-testing-fundamentals/interview-qa.md)

## 02 Manual and exploratory

- [ ] `[0-2]` Write a bug report another person can reproduce on the first try → [concepts](../02-manual-exploratory/concepts.md)
- [ ] `[0-2]` List 10 tests for a login page in two minutes, including negative and security cases → [labs](../02-manual-exploratory/labs.md)
- [ ] `[0-2]` Collect evidence: screenshot, browser console, network tab request and response → [labs](../02-manual-exploratory/labs.md)
- [ ] `[0-2]` Explain exploratory testing and how it differs from ad hoc testing → [concepts](../02-manual-exploratory/concepts.md)
- [ ] `[0-2]` Explain what you do when a bug cannot be reproduced → [troubleshooting](../02-manual-exploratory/troubleshooting.md)
- [ ] `[2-4]` Write an exploratory charter and run a 45-minute session with notes → [labs](../02-manual-exploratory/labs.md)
- [ ] `[2-4]` Use heuristics (for example boundaries, interruptions, data types) to find bugs quickly → [cheatsheet](../02-manual-exploratory/cheatsheet.md)
- [ ] `[2-4]` Decide which tests stay manual and which get automated, with reasons → [concepts](../02-manual-exploratory/concepts.md)
- [ ] `[2-4]` Test the same feature across browsers and screen sizes efficiently → [labs](../02-manual-exploratory/labs.md)
- [ ] `[4-5]` Turn exploratory findings into a risk list that shapes the automation plan → [concepts](../02-manual-exploratory/concepts.md)
- [ ] `[4-5]` Coach a new tester through their first exploratory session → [interview-qa](../02-manual-exploratory/interview-qa.md)

## 03 Programming for QA

- [ ] `[0-2]` Write TypeScript functions with typed parameters and return values → [labs](../03-programming-for-qa/labs.md)
- [ ] `[0-2]` Use arrays, objects, `map`, `filter` and `find` without looking them up → [cheatsheet](../03-programming-for-qa/cheatsheet.md)
- [ ] `[0-2]` Explain what `async`/`await` does and what happens if you forget `await` → [concepts](../03-programming-for-qa/concepts.md)
- [ ] `[0-2]` Use Git daily: branch, commit, pull, resolve a simple conflict, open a pull request → [cheatsheet](../03-programming-for-qa/cheatsheet.md)
- [ ] `[0-2]` Read a stack trace and find the line that failed → [troubleshooting](../03-programming-for-qa/troubleshooting.md)
- [ ] `[2-4]` Write a class with constructor, private fields and methods, and explain when a plain function is better → [concepts](../03-programming-for-qa/concepts.md)
- [ ] `[2-4]` Handle errors with `try`/`catch` and write a retry helper with a limit → [labs](../03-programming-for-qa/labs.md)
- [ ] `[2-4]` Run promises in parallel with `Promise.all` and explain the failure behaviour → [concepts](../03-programming-for-qa/concepts.md)
- [ ] `[2-4]` Use interfaces and union types to type test data → [labs](../03-programming-for-qa/labs.md)
- [ ] `[2-4]` Solve an easy coding problem (reverse words, count characters, find duplicates) in 20 minutes → [coding](../coding/)
- [ ] `[4-5]` Review a teammate's test code and give specific, kind, actionable comments → [interview-qa](../03-programming-for-qa/interview-qa.md)
- [ ] `[4-5]` Set linting and formatting rules for a test codebase and explain why each matters → [concepts](../03-programming-for-qa/concepts.md)

## 04 Web UI automation

- [ ] `[0-2]` Install Playwright and run the example tests headed and headless → [labs](../04-web-ui-automation/labs.md)
- [ ] `[0-2]` Choose locators in the right order: role, label, test id, then CSS → [concepts](../04-web-ui-automation/concepts.md)
- [ ] `[0-2]` Explain auto-waiting and web-first assertions, and why `waitForTimeout` is a smell → [concepts](../04-web-ui-automation/concepts.md)
- [ ] `[0-2]` Write a test that logs in to saucedemo and checks the cart count → [labs](../04-web-ui-automation/labs.md)
- [ ] `[0-2]` Open a trace and find why a test failed → [troubleshooting](../04-web-ui-automation/troubleshooting.md)
- [ ] `[2-4]` Write a page object and explain what should and should not go in it → [concepts](../04-web-ui-automation/concepts.md)
- [ ] `[2-4]` Save and reuse authenticated state so tests do not log in through the UI every time → [labs](../04-web-ui-automation/labs.md)
- [ ] `[2-4]` Handle frames, alerts, file uploads and new tabs → [labs](../04-web-ui-automation/labs.md)
- [ ] `[2-4]` Mock or intercept a network request with `page.route` → [cheatsheet](../04-web-ui-automation/cheatsheet.md)
- [ ] `[2-4]` Find the root cause of a test that fails 1 run in 10 → [troubleshooting](../04-web-ui-automation/troubleshooting.md)
- [ ] `[4-5]` Compare Playwright, Cypress and Selenium with trade-offs for a specific team → [concepts](../04-web-ui-automation/concepts.md)
- [ ] `[4-5]` Cut a slow UI suite's run time without losing coverage, and explain the levers → [interview-qa](../04-web-ui-automation/interview-qa.md)

## 05 API testing

- [ ] `[0-2]` Explain GET, POST, PUT, PATCH, DELETE and which are idempotent → [concepts](../05-api-testing/concepts.md)
- [ ] `[0-2]` Know what 200, 201, 204, 400, 401, 403, 404, 409, 500 and 503 mean → [cheatsheet](../05-api-testing/cheatsheet.md)
- [ ] `[0-2]` Send requests to restful-booker with curl or Postman and read the response → [labs](../05-api-testing/labs.md)
- [ ] `[0-2]` List negative tests for a create-user endpoint → [interview-qa](../05-api-testing/interview-qa.md)
- [ ] `[2-4]` Write Playwright `request` tests for a full CRUD flow with auth → [labs](../05-api-testing/labs.md)
- [ ] `[2-4]` Validate a response against a JSON schema → [labs](../05-api-testing/labs.md)
- [ ] `[2-4]` Use API calls to create test data before a UI test → [concepts](../05-api-testing/concepts.md)
- [ ] `[2-4]` Test authorisation: user A cannot read or change user B's data → [concepts](../05-api-testing/concepts.md)
- [ ] `[2-4]` Debug an API test that passes locally and fails in CI → [troubleshooting](../05-api-testing/troubleshooting.md)
- [ ] `[4-5]` Explain contract testing and when it beats end-to-end tests between services → [concepts](../05-api-testing/concepts.md)
- [ ] `[4-5]` Plan API testing for a service with three downstream dependencies → [interview-qa](../05-api-testing/interview-qa.md)

## 06 Framework design

- [ ] `[0-2]` Explain the folders and config of a Playwright project → [concepts](../06-framework-design/concepts.md)
- [ ] `[0-2]` Run the example framework and add one new test to it → [examples/playwright-ts](../examples/playwright-ts/)
- [ ] `[0-2]` Explain what a fixture is in Playwright → [concepts](../06-framework-design/concepts.md)
- [ ] `[2-4]` Build a framework from an empty folder: config, pages, fixtures, data, reports → [labs](../06-framework-design/labs.md)
- [ ] `[2-4]` Configure multiple environments (local, staging) without changing test code → [labs](../06-framework-design/labs.md)
- [ ] `[2-4]` Manage test data so tests can run in parallel without colliding → [concepts](../06-framework-design/concepts.md)
- [ ] `[2-4]` Write a custom fixture that creates and cleans up data → [labs](../06-framework-design/labs.md)
- [ ] `[2-4]` Explain why every test must be independent and how you enforce it → [interview-qa](../06-framework-design/interview-qa.md)
- [ ] `[2-4]` Diagnose a framework-level problem (shared state, global setup failing) → [troubleshooting](../06-framework-design/troubleshooting.md)
- [ ] `[4-5]` Design a framework used by five teams: ownership, versioning, extension points → [concepts](../06-framework-design/concepts.md)
- [ ] `[4-5]` Plan a migration from Selenium to Playwright without stopping releases → [interview-qa](../06-framework-design/interview-qa.md)
- [ ] `[4-5]` Draw the framework on a whiteboard and defend each part in a design round → [cheatsheet](../06-framework-design/cheatsheet.md)

## 07 Mobile testing

- [ ] `[0-2]` Explain native, hybrid and mobile web apps → [concepts](../07-mobile-testing/concepts.md)
- [ ] `[0-2]` List mobile-specific risks: interruptions, network changes, permissions, rotation, low battery → [cheatsheet](../07-mobile-testing/cheatsheet.md)
- [ ] `[0-2]` Explain emulators and simulators vs real devices, and what each misses → [concepts](../07-mobile-testing/concepts.md)
- [ ] `[0-2]` Test a responsive web page with Playwright device emulation → [labs](../07-mobile-testing/labs.md)
- [ ] `[2-4]` Explain how Appium works: client, server, driver, device → [concepts](../07-mobile-testing/concepts.md)
- [ ] `[2-4]` Write and run a basic Appium test on an emulator → [labs](../07-mobile-testing/labs.md)
- [ ] `[2-4]` Find stable locators in a mobile app (accessibility ids) → [labs](../07-mobile-testing/labs.md)
- [ ] `[2-4]` Debug a mobile test that only fails on one device → [troubleshooting](../07-mobile-testing/troubleshooting.md)
- [ ] `[4-5]` Choose a device matrix from usage data and justify the cost → [interview-qa](../07-mobile-testing/interview-qa.md)
- [ ] `[4-5]` Decide what runs on emulators in CI and what runs on real devices before release → [concepts](../07-mobile-testing/concepts.md)

## 08 Performance testing

- [ ] `[0-2]` Explain load, stress, spike and soak testing → [concepts](../08-performance-testing/concepts.md)
- [ ] `[0-2]` Explain response time percentiles (p50, p95, p99) and why averages mislead → [concepts](../08-performance-testing/concepts.md)
- [ ] `[0-2]` Explain throughput, concurrency and error rate → [cheatsheet](../08-performance-testing/cheatsheet.md)
- [ ] `[2-4]` Write a k6 script against a local server and read the summary → [labs](../08-performance-testing/labs.md)
- [ ] `[2-4]` Add thresholds so the script fails when p95 is too high → [labs](../08-performance-testing/labs.md)
- [ ] `[2-4]` Explain why you never load test a public site you do not own → [concepts](../08-performance-testing/concepts.md)
- [ ] `[2-4]` Find whether a slowdown is in the app, the database or the load generator → [troubleshooting](../08-performance-testing/troubleshooting.md)
- [ ] `[2-4]` Check front-end performance with browser tools (Lighthouse or the performance panel) → [labs](../08-performance-testing/labs.md)
- [ ] `[4-5]` Agree performance requirements with a product team when none exist → [interview-qa](../08-performance-testing/interview-qa.md)
- [ ] `[4-5]` Decide where performance tests run: every merge, nightly or before release → [concepts](../08-performance-testing/concepts.md)

## 09 SQL and data testing

- [ ] `[0-2]` Write `SELECT` with `WHERE`, `ORDER BY` and `LIMIT` → [cheatsheet](../09-sql-data-testing/cheatsheet.md)
- [ ] `[0-2]` Explain inner vs left join with an example → [concepts](../09-sql-data-testing/concepts.md)
- [ ] `[0-2]` Use `GROUP BY` with `COUNT` and `HAVING` → [labs](../09-sql-data-testing/labs.md)
- [ ] `[0-2]` Check that placing an order wrote the right rows → [labs](../09-sql-data-testing/labs.md)
- [ ] `[2-4]` Find duplicate rows and orphan rows (child with no parent) → [labs](../09-sql-data-testing/labs.md)
- [ ] `[2-4]` Find the second-highest value without `LIMIT` tricks breaking on ties → [interview-qa](../09-sql-data-testing/interview-qa.md)
- [ ] `[2-4]` Seed and clean up test data safely inside a test run → [concepts](../09-sql-data-testing/concepts.md)
- [ ] `[2-4]` Test a database migration: schema, data, rollback → [concepts](../09-sql-data-testing/concepts.md)
- [ ] `[2-4]` Debug a test that fails because of leftover data → [troubleshooting](../09-sql-data-testing/troubleshooting.md)
- [ ] `[4-5]` Set a test data strategy across environments with no real personal data → [interview-qa](../09-sql-data-testing/interview-qa.md)
- [ ] `[4-5]` Validate a data pipeline: counts, nulls, ranges, referential integrity → [concepts](../09-sql-data-testing/concepts.md)

## 10 CI/CD for QA

- [ ] `[0-2]` Explain CI vs CD and where tests run in a pipeline → [concepts](../10-ci-cd-for-qa/concepts.md)
- [ ] `[0-2]` Read a failed CI job log and find the failing test → [troubleshooting](../10-ci-cd-for-qa/troubleshooting.md)
- [ ] `[0-2]` Run Playwright tests in a GitHub Actions workflow → [labs](../10-ci-cd-for-qa/labs.md)
- [ ] `[2-4]` Upload the HTML report and traces as artifacts on failure → [labs](../10-ci-cd-for-qa/labs.md)
- [ ] `[2-4]` Shard tests across machines and merge the reports → [labs](../10-ci-cd-for-qa/labs.md)
- [ ] `[2-4]` Store secrets safely and keep them out of logs → [cheatsheet](../10-ci-cd-for-qa/cheatsheet.md)
- [ ] `[2-4]` Fix a test that passes locally and fails in CI → [troubleshooting](../10-ci-cd-for-qa/troubleshooting.md)
- [ ] `[2-4]` Run tests in a Docker container so local and CI match → [labs](../10-ci-cd-for-qa/labs.md)
- [ ] `[2-4]` Explain retries in CI and why they hide problems if nobody tracks them → [concepts](../10-ci-cd-for-qa/concepts.md)
- [ ] `[4-5]` Design quality gates: what blocks a merge, what blocks a release → [concepts](../10-ci-cd-for-qa/concepts.md)
- [ ] `[4-5]` Set a policy for quarantining flaky tests with an owner and a deadline → [interview-qa](../10-ci-cd-for-qa/interview-qa.md)

## 11 Security and accessibility

- [ ] `[0-2]` Name common web risks: injection, broken authentication, broken access control, exposed data → [concepts](../11-security-accessibility/concepts.md)
- [ ] `[0-2]` Try basic input checks: script tags, SQL characters, very long strings → [labs](../11-security-accessibility/labs.md)
- [ ] `[0-2]` Explain why accessibility matters and name four basic checks (labels, alt text, contrast, keyboard) → [concepts](../11-security-accessibility/concepts.md)
- [ ] `[0-2]` Navigate a page with only the keyboard and note problems → [labs](../11-security-accessibility/labs.md)
- [ ] `[2-4]` Add an automated axe accessibility scan to a Playwright test → [labs](../11-security-accessibility/labs.md)
- [ ] `[2-4]` Test that one user cannot reach another user's data by changing an id → [labs](../11-security-accessibility/labs.md)
- [ ] `[2-4]` Check session handling: logout, expiry, token reuse → [concepts](../11-security-accessibility/concepts.md)
- [ ] `[2-4]` Explain what automated accessibility scans miss and what needs a manual check → [interview-qa](../11-security-accessibility/interview-qa.md)
- [ ] `[4-5]` Map checks to the OWASP Top 10 and WCAG levels and explain the scope → [cheatsheet](../11-security-accessibility/cheatsheet.md)
- [ ] `[4-5]` Decide when QA checks are enough and when to bring in a security specialist → [interview-qa](../11-security-accessibility/interview-qa.md)

## 12 Test strategy and leadership

- [ ] `[0-2]` Explain what a test plan contains → [concepts](../12-test-strategy-leadership/concepts.md)
- [ ] `[0-2]` Estimate testing effort for a small feature and explain the estimate → [interview-qa](../12-test-strategy-leadership/interview-qa.md)
- [ ] `[0-2]` Report test status in three sentences: what is tested, what is not, what is risky → [cheatsheet](../12-test-strategy-leadership/cheatsheet.md)
- [ ] `[2-4]` Write a test plan for a feature with scope, risks, approach and exit criteria → [labs](../12-test-strategy-leadership/labs.md)
- [ ] `[2-4]` Prioritise testing when there is half the time you need → [interview-qa](../12-test-strategy-leadership/interview-qa.md)
- [ ] `[2-4]` Push back on a release with evidence, not opinion → [../behavioral/story-bank.md](../behavioral/story-bank.md)
- [ ] `[2-4]` Run a blameless review of an escaped bug → [scenarios](../scenarios/)
- [ ] `[4-5]` Write a test strategy for a product, not just a feature → [concepts](../12-test-strategy-leadership/concepts.md)
- [ ] `[4-5]` Pick quality metrics and explain how each could be gamed → [concepts](../12-test-strategy-leadership/concepts.md)
- [ ] `[4-5]` Get developers to own more testing without QA becoming a bottleneck → [troubleshooting](../12-test-strategy-leadership/troubleshooting.md)
- [ ] `[4-5]` Mentor a junior tester with a concrete plan → [../behavioral/story-bank.md](../behavioral/story-bank.md)

## 13 AI and modern testing

- [ ] `[0-2]` Use an AI assistant to draft test cases and spot what it got wrong → [labs](../13-ai-and-modern-testing/labs.md)
- [ ] `[0-2]` Explain why AI-generated tests still need review → [concepts](../13-ai-and-modern-testing/concepts.md)
- [ ] `[0-2]` Know what Playwright codegen does and its limits → [cheatsheet](../13-ai-and-modern-testing/cheatsheet.md)
- [ ] `[2-4]` Use AI to help debug a failing test without pasting secrets or customer data → [concepts](../13-ai-and-modern-testing/concepts.md)
- [ ] `[2-4]` Explain self-healing locators and their risks → [concepts](../13-ai-and-modern-testing/concepts.md)
- [ ] `[2-4]` Describe how to test a chatbot feature whose answers change each time → [interview-qa](../13-ai-and-modern-testing/interview-qa.md)
- [ ] `[2-4]` Explain visual regression testing and how to keep it from being noisy → [labs](../13-ai-and-modern-testing/labs.md)
- [ ] `[2-4]` Recognise when an AI tool invented an API or assertion → [troubleshooting](../13-ai-and-modern-testing/troubleshooting.md)
- [ ] `[4-5]` Set team rules for using AI tools in test work: review, data, ownership → [interview-qa](../13-ai-and-modern-testing/interview-qa.md)
- [ ] `[4-5]` Design an evaluation set for an AI feature with pass criteria → [concepts](../13-ai-and-modern-testing/concepts.md)

## Interview skills (not a domain, still scored)

- [ ] `[0-2]` Answer "how would you test X?" with a structure, not a random list → [scenarios](../scenarios/)
- [ ] `[0-2]` Tell three STAR stories under two minutes each → [behavioral/star-method.md](../behavioral/star-method.md)
- [ ] `[0-2]` Answer "why QA and not development?" without sounding defensive → [behavioral/common-questions.md](../behavioral/common-questions.md)
- [ ] `[0-2]` Have a resume where every bullet has an action and a result → [job-hunt/resume.md](../job-hunt/resume.md)
- [ ] `[2-4]` Write and explain code while talking, in a shared editor → [coding](../coding/)
- [ ] `[2-4]` Fill 10 rows of the story bank with real stories → [behavioral/story-bank.md](../behavioral/story-bank.md)
- [ ] `[2-4]` Show a public framework repo with passing CI → [examples/playwright-ts](../examples/playwright-ts/)
- [ ] `[2-4]` Describe a production escape you owned, without blaming anyone → [behavioral/story-bank.md](../behavioral/story-bank.md)
- [ ] `[4-5]` Run a framework design discussion for 45 minutes with trade-offs → [job-hunt/interview-loop.md](../job-hunt/interview-loop.md)
- [ ] `[4-5]` Ask the hiring manager questions that reveal how the team treats quality → [job-hunt/interview-loop.md](../job-hunt/interview-loop.md)

## Score sheet

Fill this in and keep the dated copies. Compare after each study block.

| Domain | Date 1 score | Date 2 score | Date 3 score | Weight in my target ads (high / medium / low) |
|---|---|---|---|---|
| 01 Testing fundamentals | | | | |
| 02 Manual and exploratory | | | | |
| 03 Programming for QA | | | | |
| 04 Web UI automation | | | | |
| 05 API testing | | | | |
| 06 Framework design | | | | |
| 07 Mobile testing | | | | |
| 08 Performance testing | | | | |
| 09 SQL and data testing | | | | |
| 10 CI/CD for QA | | | | |
| 11 Security and accessibility | | | | |
| 12 Test strategy and leadership | | | | |
| 13 AI and modern testing | | | | |
| Interview skills | | | | |

Next: [study-plan.md](study-plan.md).
