# What interviewers expect at each level

> Per domain, what a 0–2, 2–4 and 4–5 year QA or SDET candidate is expected to show; how job titles map; how loops change by level and company type. All levels.

These are typical expectations, not rules. Companies differ, and the same title means different things in different places. Always read the job description: it tells you which rows matter most.

## How titles map

Titles are inconsistent across the industry. Read the responsibilities, not the title.

| Title you will see | Usual experience | What the job really is | Coding bar |
|---|---|---|---|
| **QA Engineer / Test Engineer** | 0–5 | Test design, manual and exploratory testing, some automation. At some companies this is fully automation; at others mostly manual | Low to medium |
| **QA Automation Engineer / Automation Test Engineer** | 1–5 | Writes and maintains UI and API automation inside an existing framework, runs it in CI | Medium |
| **SDET (Software Development Engineer in Test)** | 1–5 | A developer whose product is test code: frameworks, tools, test infrastructure, CI integration. Often reviews developer tests too | Medium to high; usually a coding round |
| **Senior QA Engineer / Senior SDET** | 4+ | Owns test strategy for an area, designs or rebuilds the framework, mentors, influences release decisions | High, plus design |
| **QA Lead / Test Lead** | 4+ | Plans and coordinates testing across a team, owns quality reporting and process, may manage people. Hands-on varies a lot | Varies; ask |
| **Quality Engineer / Developer in Test / SET** | varies | Usually means SDET with more emphasis on enabling developers to test their own code | Medium to high |

How to read an ad quickly:

- Mentions **"framework", "design", "build tools", "code reviews"**: treat it as SDET, expect a coding round.
- Mentions **"test cases", "test execution", "regression", "UAT"** and little code: QA Engineer with light automation.
- Mentions **"strategy", "quality metrics", "stakeholders", "mentor"**: senior or lead; expect a strategy round.
- Lists five or more tools as "must have": the list is usually a wish list. Strong in two of them beats weak in all five.

## Expectations per domain

### 01 Testing fundamentals

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Defines verification vs validation, severity vs priority, test levels and types. Applies equivalence partitioning and boundary values to a form. Writes clear test cases | Picks the right technique for the problem (state transitions, decision tables, pairwise). Explains the test pyramid and where it breaks down. Ties tests to risk | Explains why a technique is the right one for a product's risk. Challenges the pyramid with evidence from their own team. Teaches these ideas to others |

### 02 Manual and exploratory

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Writes a reproducible bug report with steps, expected, actual, environment and evidence. Explores a feature beyond the happy path | Runs time-boxed exploratory sessions with charters. Finds bugs automation misses. Knows when manual is the right call | Decides what stays manual and why. Coaches others on exploration. Uses exploratory findings to shape the automation plan |

### 03 Programming for QA

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Writes clean TypeScript functions, loops, arrays, objects. Understands `async`/`await` well enough to avoid missing `await`. Uses Git for daily work | Writes typed helpers, classes and utilities that other testers reuse. Handles promises, errors and retries correctly. Reviews test code | Sets coding standards for test code. Designs typed APIs for the framework. Comfortable in a coding round at developer-adjacent level |

### 04 Web UI automation

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Writes Playwright tests with role and test-id locators, web-first assertions and no fixed sleeps. Runs them headed and headless. Reads a trace | Builds page objects and fixtures, handles auth state, frames, uploads, network mocking. Diagnoses and fixes flaky tests by root cause, not retries | Decides what belongs in UI tests at all. Compares Playwright, Cypress and Selenium with real trade-offs. Keeps a large suite fast and trustworthy |

### 05 API testing

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Knows HTTP methods, status codes, headers, JSON. Sends requests with Postman or curl and checks the response | Automates CRUD flows with auth, validates schemas, chains calls, tests negative and edge cases, uses APIs to set up UI test data | Designs API test strategy across services: contract testing, test environments, versioning, what to mock. Ties API tests to release gating |

### 06 Framework design

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Can explain the parts of the framework they use: config, page objects, fixtures, reports | Builds a framework from scratch: folder layout, config per environment, test data, reporting, CI. Defends each choice | Designs a framework used by many teams: ownership, versioning, extension points, onboarding, migration from an old framework |

### 07 Mobile testing

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Knows native vs hybrid vs mobile web, emulators vs real devices, and mobile-specific risks (interruptions, network, permissions) | Writes Appium tests or uses a mobile framework, picks a device matrix, runs on a device cloud | Sets a mobile strategy: device coverage by usage data, what runs on emulators vs real devices, cost trade-offs |

### 08 Performance testing

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Knows load vs stress vs soak vs spike, and what response time percentiles and throughput mean | Writes and runs a load script (k6 or JMeter) against a local or test environment, reads the results, spots a bottleneck | Defines performance requirements with the team, plans perf testing in CI or before releases, interprets results with developers and ops |

### 09 SQL and data testing

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Writes `SELECT` with `WHERE`, `JOIN`, `GROUP BY`. Checks that an action wrote the right row | Validates data across tables, finds duplicates and orphans, seeds and cleans test data safely, tests migrations | Sets the approach for test data management across environments, including privacy (no production personal data in test) |

### 10 CI/CD for QA

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Knows what a pipeline is and where tests run. Can read a failed CI job and find the failing test | Adds a test stage to GitHub Actions or similar, shards, caches, publishes reports and traces, handles secrets | Designs quality gates: which tests block a merge, which block a release, how long the pipeline may take, how flaky tests are quarantined |

### 11 Security and accessibility

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Knows common risks (injection, broken auth, exposed data) and basic accessibility (labels, contrast, keyboard use) | Adds automated accessibility scans with axe, tests authorisation (user A cannot see user B's data), checks input validation | Builds security and accessibility checks into the strategy, knows when to bring in specialists, maps work to WCAG and OWASP |

### 12 Test strategy and leadership

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Follows a test plan, estimates own tasks, raises risks early | Writes a test plan for a feature, prioritises by risk, reports quality status clearly, pushes back with evidence | Writes strategy for a product, chooses metrics that drive behaviour (escaped bugs, flaky rate, time to feedback), mentors, influences release decisions |

### 13 AI and modern testing

| 0–2 years | 2–4 years | 4–5 years |
|---|---|---|
| Uses AI assistants to draft tests and checks the output instead of trusting it | Uses AI tools inside a review loop, knows the risks (wrong assertions, invented APIs). Can describe how to test a feature that uses an LLM | Sets team guidelines for AI tooling. Designs evaluation for AI features: non-deterministic output, test sets, human review |

## How the loop changes by level

| | 0–2 years | 2–4 years | 4–5 years |
|---|---|---|---|
| **Main question** | Can you learn fast and think like a tester? | Can you own automation for a team without hand-holding? | Can you set direction and make others better? |
| **Test design** | Test a login form, a pen, a search box | Test a checkout flow or an API end to end, with priorities | Test strategy for a whole product or release, with risk and trade-offs |
| **Coding** | Easy problems: strings, arrays, simple loops | Easy to medium problems, plus writing real Playwright or API tests live | Same, plus reviewing someone else's test code and design discussion |
| **Framework** | Explain the one you used | Build or extend one live, or walk through yours | Framework design round: many teams, scale, migration |
| **Behavioral** | Learning, teamwork, a bug you found | Ownership, flaky suite, pushing back, working with devs | Influence, mentoring, strategy, disagreement with leaders, failures owned |

## How the loop changes by company type

These are common patterns, not guarantees. Ask the recruiter what each round covers; most will tell you.

| | Product companies (build and sell their own software) | Service companies (deliver testing or development for clients) |
|---|---|---|
| **Focus** | Depth on one product: how you would test *their* kind of feature, how you debug, how you work with developers | Breadth: many tools and domains, adapting to a client's stack, documentation and process |
| **Typical rounds** | Recruiter screen, test design, live coding or automation, API, framework design (senior), behavioral, hiring manager | Online test (aptitude, MCQ on testing and tools), technical round on tools and concepts, sometimes a client round, HR |
| **Tool questions** | "Why this tool, what are its limits?" | "Have you used tool X? Explain feature Y" |
| **Coding bar** | Often a real coding round for SDET roles | Often lighter; framework and tool knowledge weighs more |
| **What wins** | Clear reasoning, debugging stories, ownership | Range of tools, certifications sometimes valued, client communication, process (STLC, defect life cycle) |
| **What to prepare extra** | [scenarios/](../scenarios/), [06-framework-design](../06-framework-design/), [coding/](../coding/) | [01-testing-fundamentals](../01-testing-fundamentals/) definitions, tool comparisons in each `concepts.md`, Selenium basics |

Startups usually look like product companies with fewer rounds and more "can you do everything" questions: manual, automation, CI and sometimes release management in one person.

## What all levels are judged on

- **Clarity.** Can you explain what you would test and why, in order of risk?
- **Debugging.** When a test fails, do you find the cause or just re-run it?
- **Honesty.** "I have not used that, but here is how I would approach it" beats a bluff every time.
- **Collaboration.** QA work is mostly persuasion. Interviewers listen for how you talk about developers and product managers.

Next: [self-assessment.md](self-assessment.md).
