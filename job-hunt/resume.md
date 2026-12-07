# Resume for QA and SDET roles

> Bullet patterns, weak vs strong examples, keywords per domain, and how to use a GitHub framework repo as proof. All levels; examples are tagged by level. All companies and numbers are fictional.

## What a QA/SDET resume has to prove in about 30 seconds

A recruiter or hiring manager skims first. In that skim, they look for:

1. **Title and level fit.** Does your recent title and experience match the role?
2. **Automation, with the right tools.** Which language, which framework, UI and API?
3. **Impact.** Did your testing change anything: fewer escaped bugs, faster releases, a framework others use?
4. **Proof.** A link they can click: a GitHub repo, a talk, a write-up.

Everything else is secondary.

## Layout

Keep it simple. Plain layouts are easier for both humans and applicant tracking systems (ATS: software that stores and searches resumes, sometimes filtering by keywords).

```
Name
Title (match the job: "SDET" or "QA Automation Engineer")  |  City  |  email  |  GitHub  |  LinkedIn

Summary (2-3 lines, optional)
Skills (grouped, one line per group)
Experience (most recent first; 3-6 bullets per role)
Projects (your framework repo; 1-3 bullets)
Education / Certifications (short)
```

Rules:

- **One column, standard headings** (Experience, Skills, Education). Tables, text boxes, icons and two-column layouts can confuse ATS parsing.
- **Save as PDF** unless the application asks for Word. Check the PDF by copying its text into a plain text editor: if the text comes out in the wrong order, an ATS may read it wrong too.
- **No photo, no age, no full address** unless the local norm expects them.
- **Same title wording as the job ad** where it is honest. If your title was "Test Engineer II" and you did SDET work, you can write "Test Engineer II (SDET)" or explain in the first bullet.

## The bullet pattern

Every bullet: **action verb + what you did + how (tool or method) + result (with evidence).**

```
Built      a Playwright + TypeScript API and UI suite    for the checkout service,
[action]   [what]                                        [where]
cutting the manual regression cycle from 2 days to under an hour.
[result with evidence]
```

If you do not have a number, use a concrete outcome: "adopted by three teams", "now runs on every pull request", "caught two pricing bugs before release". **Never invent numbers.** An interviewer will ask "how did you measure that?" for every number on the page. If you cannot answer, remove it.

Strong verbs for QA work: built, designed, automated, reduced, cut, caught, introduced, migrated, replaced, led, mentored, standardised, diagnosed, isolated, integrated, owned.

Weak openings to remove: "responsible for", "worked on", "involved in", "helped with", "various", "multiple".

## Weak vs strong bullets

All examples are fictional (ShopLite, PayNimbus, TripCart). Numbers are illustrative only; use your real ones.

### Test design and manual `[0-2]`

| Weak | Strong |
|---|---|
| Responsible for manual testing of the web application. | Designed and ran test cases for ShopLite's checkout and returns flows using boundary and decision-table techniques; found 30+ defects before release, including a discount-stacking bug. |
| Wrote bug reports in Jira. | Filed reproducible bug reports with video, network logs and minimal steps; developers rarely needed follow-up questions to start a fix. |
| Did exploratory testing. | Ran time-boxed exploratory sessions on each new feature, which found the date-format bug that had escaped two release cycles. |

### UI automation `[0-2]` to `[2-4]`

| Weak | Strong |
|---|---|
| Wrote automation scripts using Playwright. | Automated 120 regression scenarios for TripCart's booking flow in Playwright + TypeScript, replacing a 2-day manual cycle with a 25-minute CI run. |
| Fixed flaky tests. | Cut nightly UI suite failures from most runs to roughly one a week by removing shared test users and fixed sleeps; set up a quarantine tag with owners for the remainder. |
| Used Page Object Model. | Introduced page objects and Playwright fixtures for authenticated state, cutting average test length by about half and removing UI logins from 90% of tests. |

### API testing `[2-4]`

| Weak | Strong |
|---|---|
| Tested REST APIs with Postman. | Built an API test suite for PayNimbus refunds (Playwright request + JSON schema checks) covering auth, idempotency and concurrency; caught a double-refund race before release. |
| Worked on API automation. | Moved test data setup from the UI to API calls, making UI tests independent and safe to run in parallel. |

### Framework and CI `[2-4]` to `[4-5]`

| Weak | Strong |
|---|---|
| Worked on the automation framework. | Designed a shared Playwright framework (fixtures, environment config, data builders, reporting) adopted by three product teams within two quarters. |
| Integrated tests with Jenkins. | Added sharded Playwright runs to GitHub Actions with HTML reports and traces on failure; pull-request feedback dropped from about 40 minutes to about 12. |
| Migrated from Selenium. | Led a phased migration of 400 Selenium tests to Playwright without pausing releases, retiring the old suite after four months. |

### Strategy and leadership `[4-5]`

| Weak | Strong |
|---|---|
| Created test strategy. | Wrote the test strategy for ShopLite's mobile relaunch: risk-ranked scope, device matrix from usage data, and release exit criteria agreed with product and engineering. |
| Mentored junior testers. | Mentored two junior testers to independent ownership of the API suite through weekly pairing and code reviews; both now lead their teams' release testing. |
| Improved quality. | Introduced an escaped-defect review after each release; recurring causes fed into new contract tests and escaped critical bugs fell over the following two quarters. |

## Summary line (optional)

Two or three lines. Title, years, core stack, one standout result. Skip it if it says nothing your bullets do not.

| Weak | Strong |
|---|---|
| Passionate, detail-oriented QA professional seeking a challenging role in a growth-oriented organisation. | SDET with 3 years building Playwright + TypeScript UI and API automation for payments. Built the framework now used by three teams; focused on fast, trustworthy CI feedback. |

## Skills section

Group them. List only what you can answer questions on. A tool you list is a tool you can be quizzed on.

```
Languages:      TypeScript, JavaScript, Python (scripting), SQL
Automation:     Playwright (UI + API), Appium (basic), pytest
API:            REST, Postman, JSON Schema, contract testing concepts
CI/CD:          GitHub Actions, Docker, Git
Quality:        Test design techniques, exploratory testing, risk-based testing, accessibility (axe)
Tools:          Jira, k6 (basic), Lighthouse
```

Marking depth with "(basic)" is honest and protects you in interviews.

## ATS keywords per domain

Use the words from the job ad where they are true for you. These are common terms by domain. Do not paste them as a block; work them into bullets and skills.

| Domain | Keywords |
|---|---|
| [01 Fundamentals](../01-testing-fundamentals/) | test cases, test plan, STLC, regression testing, smoke testing, boundary value analysis, equivalence partitioning, risk-based testing, ISTQB |
| [02 Manual and exploratory](../02-manual-exploratory/) | exploratory testing, defect lifecycle, bug reporting, Jira, cross-browser testing, UAT, test charters |
| [03 Programming](../03-programming-for-qa/) | TypeScript, JavaScript, Python, Java, OOP, Git, code review, Node.js |
| [04 Web UI automation](../04-web-ui-automation/) | Playwright, Selenium WebDriver, Cypress, Page Object Model, locators, cross-browser automation, flaky test reduction |
| [05 API testing](../05-api-testing/) | REST API, Postman, REST Assured, JSON Schema, HTTP, authentication, OAuth, contract testing, Pact |
| [06 Framework design](../06-framework-design/) | test automation framework, fixtures, data-driven testing, reporting, Allure, maintainability, BDD, Cucumber |
| [07 Mobile](../07-mobile-testing/) | Appium, Android, iOS, emulators, real devices, device cloud, mobile web |
| [08 Performance](../08-performance-testing/) | performance testing, load testing, k6, JMeter, Gatling, response time, throughput |
| [09 SQL and data](../09-sql-data-testing/) | SQL, PostgreSQL, MySQL, data validation, ETL testing, test data management |
| [10 CI/CD](../10-ci-cd-for-qa/) | CI/CD, GitHub Actions, Jenkins, GitLab CI, Docker, parallel execution, sharding, quality gates |
| [11 Security and accessibility](../11-security-accessibility/) | OWASP Top 10, security testing, accessibility testing, WCAG, axe, screen readers |
| [12 Strategy and leadership](../12-test-strategy-leadership/) | test strategy, quality metrics, release management, Agile, Scrum, shift-left, mentoring, stakeholder management |
| [13 AI and modern testing](../13-ai-and-modern-testing/) | AI-assisted testing, visual regression testing, LLM evaluation, test generation |

How to use the table:

1. Paste the job ad into a document. Highlight every tool and practice word.
2. For each highlighted word that is true for you, make sure it appears in your resume at least once, in a bullet if possible.
3. For words that are not true for you, do not add them. Prepare an honest answer ("I haven't used Cypress; I've used Playwright, which solves the same problem. Here's how they differ...").

## Your GitHub framework repo as proof

For candidates without a well-known employer, and for career switchers, a public repo is often the strongest item on the page. Hiring managers do click.

**What the repo should have:**

- [ ] A README that opens with what it is in one sentence, how to run it in two commands, and a CI badge.
- [ ] A short section on **design decisions**: why Playwright, why this folder layout, how test data works, how it runs in parallel.
- [ ] 20+ meaningful tests (UI and API) against the public practice sites listed in [../CONTRIBUTING.md](../CONTRIBUTING.md), passing in GitHub Actions.
- [ ] Page objects or a similar pattern, fixtures, environment config, no hard-coded secrets.
- [ ] HTML report and traces uploaded as CI artifacts on failure.
- [ ] Linting and type checks in CI.
- [ ] Clean commit history with readable messages. Several small commits over weeks looks more real than one giant commit.
- [ ] A "what I would do next" section: shows judgment.

**What to avoid:**

- Copying a tutorial repo with only the names changed. Interviewers recognise common tutorials.
- Tests against real company sites you do not own.
- Secrets, tokens or personal data committed, even in history.

Use [../examples/playwright-ts/](../examples/playwright-ts/) as a reference for structure, then build your own and be ready to explain every line. Put it on your resume under **Projects** with one or two bullets, written in the same pattern:

> **shoplite-quality** (github.com/your-name/shoplite-quality): Playwright + TypeScript framework with 30 UI and API tests against public practice apps, running sharded in GitHub Actions with trace artifacts on failure.

## Final checks

- [ ] Every bullet starts with a verb and ends with a result.
- [ ] Every number can be explained in one sentence.
- [ ] No tool listed that you cannot answer three questions about.
- [ ] Title and top third match the specific job ad.
- [ ] Links work (GitHub, LinkedIn) and the repo's CI is green today.
- [ ] No confidential names: customers, internal systems, unreleased products.
- [ ] Spell-checked, and read once out loud.
- [ ] Text copies cleanly out of the PDF.
