# Study plan

> A 12-week plan at about 15 hours a week, a 3-week compressed plan, and a path for people switching into QA from another IT role. Each week ends with a proof you can show. All levels; adjust with your [self-assessment](self-assessment.md).

## Ground rules

- **15 hours a week** is roughly 2 hours on weekdays and 2–3 hours on each weekend day. If you have less, stretch the plan; do not skip the proof outputs.
- **Every week ends with a proof output.** It is something another person could look at: a commit, a CI run, a document, a recording. If you did not produce it, the week is not done.
- **Keep one public repo for the whole plan,** called something like `shoplite-quality` or `qa-framework`. Most weekly proofs go into it. By week 12 it is the strongest line on your resume. See [../job-hunt/resume.md](../job-hunt/resume.md).
- **Split each week roughly:** 30% reading (`concepts.md`), 50% doing (`labs.md`, your repo), 20% saying answers out loud (`interview-qa.md`).
- **Use your self-assessment.** If a domain already scores 3 or 4, spend half the time on it and move the rest to your weakest domain.
- **Start applying in week 8,** not week 12. Early interviews are practice. See [../job-hunt/README.md](../job-hunt/README.md).

## The 12-week plan

| Week | Focus | Read and do | Proof output at the end of the week |
|---|---|---|---|
| 1 | Fundamentals and test design | [01 concepts](../01-testing-fundamentals/concepts.md), [01 labs](../01-testing-fundamentals/labs.md), [02 concepts](../02-manual-exploratory/concepts.md) | A test design doc in your repo for the saucedemo checkout: partitions, boundaries, a decision table, 25+ test cases ranked by risk |
| 2 | Exploratory testing and bug reports | [02 labs](../02-manual-exploratory/labs.md), [02 troubleshooting](../02-manual-exploratory/troubleshooting.md), first 5 items in [scenarios](../scenarios/) | Two exploratory session notes with charters, and three bug reports written in the repo for the-internet practice site (real or deliberately seeded issues, clearly marked) |
| 3 | TypeScript for testers | [03 concepts](../03-programming-for-qa/concepts.md), [03 labs](../03-programming-for-qa/labs.md), 5 easy tasks in [coding](../coding/) | `src/utils/` in your repo with typed helpers and 5 coding solutions, each with a small unit test that passes |
| 4 | Playwright basics | [04 concepts](../04-web-ui-automation/concepts.md), first half of [04 labs](../04-web-ui-automation/labs.md) | 10 passing Playwright tests against saucedemo and todomvc, using role or test-id locators only, no `waitForTimeout` |
| 5 | Playwright in depth | Rest of [04 labs](../04-web-ui-automation/labs.md), [04 troubleshooting](../04-web-ui-automation/troubleshooting.md), [examples/playwright-ts](../examples/playwright-ts/) | Page objects, saved auth state, one frame/upload/alert test from the-internet. A short `FLAKY.md` note on one flaky test you created on purpose and fixed by root cause |
| 6 | API testing | [05 concepts](../05-api-testing/concepts.md), [05 labs](../05-api-testing/labs.md) | Full CRUD test suite against restful-booker with auth, negative cases and a schema check. One UI test that creates its data through the API first |
| 7 | Framework design | [06 concepts](../06-framework-design/concepts.md), [06 labs](../06-framework-design/labs.md) | Repo restructured as a framework: config per environment, custom fixtures, test data builders, a README explaining every folder and choice |
| 8 | CI/CD | [10 concepts](../10-ci-cd-for-qa/concepts.md), [10 labs](../10-ci-cd-for-qa/labs.md) | **Framework repo with 20+ passing tests in GitHub Actions**, HTML report and traces uploaded on failure, sharded run. A green badge in the README. Start applying this week |
| 9 | SQL, data and performance basics | [09 labs](../09-sql-data-testing/labs.md), [08 concepts](../08-performance-testing/concepts.md), [08 labs](../08-performance-testing/labs.md) | A `sql/` folder with 10 queries and answers on a local SQLite or Postgres database. A k6 script with thresholds run against a local server, with a short results note |
| 10 | Security, accessibility, mobile, AI | [11 labs](../11-security-accessibility/labs.md), [07 concepts](../07-mobile-testing/concepts.md), [13 concepts](../13-ai-and-modern-testing/concepts.md) | An axe accessibility test and an authorisation test in the repo. A one-page note on how you would test an AI chatbot feature |
| 11 | Strategy and behavioral | [12 concepts](../12-test-strategy-leadership/concepts.md), [12 labs](../12-test-strategy-leadership/labs.md), [behavioral](../behavioral/) | A one-page test strategy for a fictional product (ShopLite). 10 STAR stories written in the [story bank](../behavioral/story-bank.md) |
| 12 | Mock interviews and polish | [job-hunt/mock-interview-plan.md](../job-hunt/mock-interview-plan.md), all `cheatsheet.md` files, every `interview-qa.md` question you got wrong | Three recorded mock rounds (test design, live automation, behavioral) scored with the rubric. Resume updated with the repo link |

### What each week looks like

A typical 15-hour week:

| Day | Time | Do |
|---|---|---|
| Mon | 2 h | Read `concepts.md` for the week. Write one-line summaries per section |
| Tue | 2 h | Labs |
| Wed | 2 h | Labs, commit to your repo |
| Thu | 2 h | `troubleshooting.md`: break something on purpose and fix it |
| Fri | 2 h | `interview-qa.md` out loud, record two answers |
| Sat | 3 h | Finish the proof output |
| Sun | 2 h | Behavioral story (one per week from week 3), one [scenario](../scenarios/), update tracker |

### Adjusting by level

- **0–2 years:** follow the plan as written. In weeks 9–10, aim for `[0-2]` items only and spend the spare time on extra [coding](../coding/) tasks and [scenarios](../scenarios/).
- **2–4 years:** go faster through weeks 1–4 (one week for both 1–2, one for 3–4) if your self-assessment scores 3+. Use the two weeks you gain for framework design and CI depth: parallel data, flaky-test quarantine, reporting.
- **4–5 years:** treat weeks 1–6 as review (about half the time). Put the saved hours into [12 test strategy](../12-test-strategy-leadership/), the framework design round in [interview-loop.md](../job-hunt/interview-loop.md), and senior stories (influence, mentoring, strategy). Your proof outputs should include a written strategy and a framework design diagram, not just tests.

## The 3-week compressed plan

For when interviews are already booked. About 20–25 hours a week. You will not cover everything; you will cover what is asked most.

**Before day 1:** do the [self-assessment](self-assessment.md) in one sitting (about 1 hour). Skip any day below where you score 3+.

### Week 1: core that every loop asks

| Day | Do | Proof |
|---|---|---|
| 1 | [01 concepts](../01-testing-fundamentals/concepts.md) and [01 interview-qa](../01-testing-fundamentals/interview-qa.md) out loud | Test design for a login form: partitions, boundaries, 20 cases |
| 2 | Five [scenarios](../scenarios/) out loud, timed at 10 minutes each | Notes for each, recorded once |
| 3 | [04 labs](../04-web-ui-automation/labs.md) first half, [examples/playwright-ts](../examples/playwright-ts/) | Repo with 5 passing Playwright tests |
| 4 | [04 troubleshooting](../04-web-ui-automation/troubleshooting.md), [04 interview-qa](../04-web-ui-automation/interview-qa.md) | Fix one deliberately flaky test; note the root cause |
| 5 | [05 labs](../05-api-testing/labs.md), [05 cheatsheet](../05-api-testing/cheatsheet.md) | API CRUD tests for restful-booker |
| 6–7 | [behavioral/story-bank.md](../behavioral/story-bank.md): write 6 stories. [job-hunt/resume.md](../job-hunt/resume.md): rewrite bullets | 6 STAR stories, updated resume |

### Week 2: depth and coding

| Day | Do | Proof |
|---|---|---|
| 8 | [06 concepts](../06-framework-design/concepts.md), explain [examples/playwright-ts](../examples/playwright-ts/) out loud | A 10-minute recorded walkthrough of the framework |
| 9 | [10 labs](../10-ci-cd-for-qa/labs.md): tests in GitHub Actions | Green CI run with report artifact |
| 10 | [coding](../coding/): 4 easy tasks, timed | Solutions committed |
| 11 | [09 cheatsheet](../09-sql-data-testing/cheatsheet.md), [09 interview-qa](../09-sql-data-testing/interview-qa.md) | 10 SQL queries written from memory |
| 12 | [03 interview-qa](../03-programming-for-qa/interview-qa.md): async, types, Git | Answers recorded for 5 questions |
| 13–14 | [behavioral/common-questions.md](../behavioral/common-questions.md): 15 questions out loud | Two mock rounds with a friend or recorded |

### Week 3: role-specific and mock

| Day | Do | Proof |
|---|---|---|
| 15 | The domain your target job stresses most (mobile, performance, security, strategy) | Its `cheatsheet.md` memorised; 10 of its interview questions out loud |
| 16 | [12 interview-qa](../12-test-strategy-leadership/interview-qa.md) (2–4 and 4–5 only) or more [scenarios](../scenarios/) (0–2) | A one-page test plan for a fictional feature |
| 17 | Full mock loop from [mock-interview-plan.md](../job-hunt/mock-interview-plan.md) | Rubric scores for each round |
| 18 | Redo every question you scored 1 or 2 | Rescored answers |
| 19 | Research each company: product, stack, recent releases | Two tailored questions per interviewer ([interview-loop.md](../job-hunt/interview-loop.md)) |
| 20–21 | [final-week-checklist.md](../job-hunt/final-week-checklist.md). Rest | Checklist done |

## Path for people switching into QA from another IT role

You already have skills that count. The job is to translate them, fill the testing-specific gaps, and prove you made the switch on purpose.

### What you bring, by background

| Coming from | What already transfers | Main gaps to close first | Start with |
|---|---|---|---|
| **Software developer** | Coding, Git, CI, debugging, reading code | Test design thinking (you test what you built to work; QA tests how it breaks), bug advocacy, risk-based prioritising | Weeks 1–2, then [scenarios](../scenarios/). Go fast through 03–04 |
| **Technical support / customer support** | Reproducing user problems, writing clear reports, knowing real user behaviour, logs | Programming, automation, test design techniques | Weeks 1–2 quickly, then extra time on weeks 3–5 |
| **Business analyst / product** | Requirements, acceptance criteria, domain knowledge, stakeholder communication | Programming, automation, API testing | Week 1, then spend 1.5x time on weeks 3–6 |
| **System admin / DevOps / SRE** | Linux, scripting, CI/CD, Docker, logs, monitoring, incident reviews | Test design, UI automation patterns, TypeScript if you script in Bash or Python | Weeks 1–2, then 4–6. CI and performance weeks will be quick |
| **Data / database roles** | SQL, data validation, scripting | UI and API automation, test design for user flows | Weeks 1–2, 4–6. Make data testing your specialty in week 9 |

### Switcher plan changes

1. **Week 0 (extra):** write your "why QA" answer and test it on a friend. Interviewers will ask, and "I could not get a dev job" is the answer they fear. See [common-questions.md](../behavioral/common-questions.md).
2. **Follow the 12-week plan,** but replace one hour a week of reading with **reframing past work as testing work.** Examples:
   - A support engineer who reproduced customer bugs was doing exploratory testing and bug isolation.
   - A sysadmin who wrote health-check scripts was writing automated monitoring checks.
   - A developer who added unit tests to a legacy module was raising test coverage on a risky area.
   Write these into the [story bank](../behavioral/story-bank.md). They are real stories, not invented ones.
3. **Make your repo do extra work.** Without QA job history, the framework repo is your experience. Make the README read like a project write-up: problem, choices, trade-offs, what you would do next.
4. **Target roles where your background is a plus:** a former developer fits SDET roles; a former support engineer fits QA roles on customer-facing products; a former DevOps engineer fits test infrastructure or CI-heavy SDET roles.
5. **Consider an internal move first** if your current company has a QA team. Ask to pair with them on a release or pick up a testing task. One real story from your own company beats any certificate.

### What not to do as a switcher

- Do not apologise for your background. Lead with what it gives you.
- Do not list every tool from a course. Two tools you can defend beat ten you watched videos about.
- Do not claim QA years you do not have. Say "two years of support, where a large part of the job was reproducing and isolating defects" and let the interviewer count it.

## After the plan

- Keep one interview question and one [scenario](../scenarios/) a day until you sign an offer.
- After every real interview, write down every question within an hour. Add the ones you missed to your notes, find the answer in this repo, and say it out loud twice.
- Redo the [self-assessment](self-assessment.md) every two weeks while you are interviewing.
