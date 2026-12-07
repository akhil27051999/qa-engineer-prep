# QA Engineer / SDET Interview Prep

> A study system for QA Engineer and SDET interviews from **0 to 5 years**, automation-first, built on **Playwright + TypeScript**.

Interviewers no longer stop at "what is regression testing". They ask you to test a checkout page in ten minutes, fix a flaky test live, design a framework for five teams, and explain why a bug escaped to production. Every topic here is written for that: how things work, real debugging steps, spoken-style answers, and scenarios you work through out loud.

## Start here

1. **Find your gaps.** Work through [00-roadmap/self-assessment.md](00-roadmap/self-assessment.md). Tick an item only if you could explain it with no notes.
2. **Know the bar.** [00-roadmap/expectations.md](00-roadmap/expectations.md) shows what 0–2, 2–4 and 4–5 year QA/SDET roles expect in each area.
3. **Follow a plan.** [00-roadmap/study-plan.md](00-roadmap/study-plan.md) has a 12-week plan and a 3-week version for when an interview is booked.
4. **Build proof.** Run and extend [examples/playwright-ts/](examples/playwright-ts/), a small reference framework with UI and API tests, then build your own.
5. **Practise out loud.** One [test-design scenario](scenarios/) and one [coding task](coding/) a few times a week, against a timer.

## Level tags

| Tag | What the interviewer expects |
|---|---|
| `[0-2]` | Knows the terms, designs test cases, writes and runs basic automated tests, files clear bugs |
| `[2-4]` | Builds and maintains a framework, debugs flaky tests, tests APIs end to end, owns CI test stages |
| `[4-5]` | Sets test strategy, designs frameworks for many teams, picks tools with trade-offs, measures quality, mentors |

## Domains

Each domain folder has the same six files:

| File | What's in it |
|---|---|
| `concepts.md` | How it works and why, misconceptions, and what a senior answer adds |
| `troubleshooting.md` | Symptom → first checks → likely causes → fix → prevent |
| `interview-qa.md` | Tagged questions with answers hidden in collapsible blocks so you answer first |
| `labs.md` | Free, local hands-on drills with a **Verify** step and a **Break it** step |
| `cheatsheet.md` | Syntax, commands and checklists on one page |
| `links.md` | Official docs only, every link checked |

| # | Domain | Concepts | Troubleshooting | Q&A | Labs | Cheatsheet | Links |
|---|---|---|---|---|---|---|---|
| 01 | Testing fundamentals | [concepts](01-testing-fundamentals/concepts.md) | [troubleshooting](01-testing-fundamentals/troubleshooting.md) | [Q&A](01-testing-fundamentals/interview-qa.md) | [labs](01-testing-fundamentals/labs.md) | [cheatsheet](01-testing-fundamentals/cheatsheet.md) | [links](01-testing-fundamentals/links.md) |
| 02 | Manual and exploratory | [concepts](02-manual-exploratory/concepts.md) | [troubleshooting](02-manual-exploratory/troubleshooting.md) | [Q&A](02-manual-exploratory/interview-qa.md) | [labs](02-manual-exploratory/labs.md) | [cheatsheet](02-manual-exploratory/cheatsheet.md) | [links](02-manual-exploratory/links.md) |
| 03 | Programming for QA | [concepts](03-programming-for-qa/concepts.md) | [troubleshooting](03-programming-for-qa/troubleshooting.md) | [Q&A](03-programming-for-qa/interview-qa.md) | [labs](03-programming-for-qa/labs.md) | [cheatsheet](03-programming-for-qa/cheatsheet.md) | [links](03-programming-for-qa/links.md) |
| 04 | Web UI automation | [concepts](04-web-ui-automation/concepts.md) | [troubleshooting](04-web-ui-automation/troubleshooting.md) | [Q&A](04-web-ui-automation/interview-qa.md) | [labs](04-web-ui-automation/labs.md) | [cheatsheet](04-web-ui-automation/cheatsheet.md) | [links](04-web-ui-automation/links.md) |
| 05 | API testing | [concepts](05-api-testing/concepts.md) | [troubleshooting](05-api-testing/troubleshooting.md) | [Q&A](05-api-testing/interview-qa.md) | [labs](05-api-testing/labs.md) | [cheatsheet](05-api-testing/cheatsheet.md) | [links](05-api-testing/links.md) |
| 06 | Framework design | [concepts](06-framework-design/concepts.md) | [troubleshooting](06-framework-design/troubleshooting.md) | [Q&A](06-framework-design/interview-qa.md) | [labs](06-framework-design/labs.md) | [cheatsheet](06-framework-design/cheatsheet.md) | [links](06-framework-design/links.md) |
| 07 | Mobile testing | [concepts](07-mobile-testing/concepts.md) | [troubleshooting](07-mobile-testing/troubleshooting.md) | [Q&A](07-mobile-testing/interview-qa.md) | [labs](07-mobile-testing/labs.md) | [cheatsheet](07-mobile-testing/cheatsheet.md) | [links](07-mobile-testing/links.md) |
| 08 | Performance testing | [concepts](08-performance-testing/concepts.md) | [troubleshooting](08-performance-testing/troubleshooting.md) | [Q&A](08-performance-testing/interview-qa.md) | [labs](08-performance-testing/labs.md) | [cheatsheet](08-performance-testing/cheatsheet.md) | [links](08-performance-testing/links.md) |
| 09 | SQL and data testing | [concepts](09-sql-data-testing/concepts.md) | [troubleshooting](09-sql-data-testing/troubleshooting.md) | [Q&A](09-sql-data-testing/interview-qa.md) | [labs](09-sql-data-testing/labs.md) | [cheatsheet](09-sql-data-testing/cheatsheet.md) | [links](09-sql-data-testing/links.md) |
| 10 | CI/CD for QA | [concepts](10-ci-cd-for-qa/concepts.md) | [troubleshooting](10-ci-cd-for-qa/troubleshooting.md) | [Q&A](10-ci-cd-for-qa/interview-qa.md) | [labs](10-ci-cd-for-qa/labs.md) | [cheatsheet](10-ci-cd-for-qa/cheatsheet.md) | [links](10-ci-cd-for-qa/links.md) |
| 11 | Security and accessibility | [concepts](11-security-accessibility/concepts.md) | [troubleshooting](11-security-accessibility/troubleshooting.md) | [Q&A](11-security-accessibility/interview-qa.md) | [labs](11-security-accessibility/labs.md) | [cheatsheet](11-security-accessibility/cheatsheet.md) | [links](11-security-accessibility/links.md) |
| 12 | Test strategy and leadership | [concepts](12-test-strategy-leadership/concepts.md) | [troubleshooting](12-test-strategy-leadership/troubleshooting.md) | [Q&A](12-test-strategy-leadership/interview-qa.md) | [labs](12-test-strategy-leadership/labs.md) | [cheatsheet](12-test-strategy-leadership/cheatsheet.md) | [links](12-test-strategy-leadership/links.md) |
| 13 | AI and modern testing | [concepts](13-ai-and-modern-testing/concepts.md) | [troubleshooting](13-ai-and-modern-testing/troubleshooting.md) | [Q&A](13-ai-and-modern-testing/interview-qa.md) | [labs](13-ai-and-modern-testing/labs.md) | [cheatsheet](13-ai-and-modern-testing/cheatsheet.md) | [links](13-ai-and-modern-testing/links.md) |

## Interview rounds

| Folder | Round it prepares you for |
|---|---|
| [scenarios/](scenarios/) | "How would you test X?" (15 prompts) and escaped-bug postmortems (12): why testing missed it and the test that would have caught it |
| [coding/](coding/) | SDET coding round: DSA-lite, practical automation tasks, and "write tests for this function", with tested TypeScript solutions |
| [examples/playwright-ts/](examples/playwright-ts/) | Automation / framework round: a runnable reference framework to read, run and extend |
| [behavioral/](behavioral/) | STAR method, a story bank mapped to QA competencies, worked examples |
| [job-hunt/](job-hunt/) | Resume bullets, application tracker, the QA/SDET interview loop, mock plan, final-week checklist, negotiation |

## How to use the hidden answers

Answers sit inside collapsible blocks. Read the question, **answer out loud first**, then open the block. If you missed the follow-up, that's the gap to study.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) holds the writing rules every file follows: the stack, level mix, file shapes, allowed practice sites, and the hard rules.
