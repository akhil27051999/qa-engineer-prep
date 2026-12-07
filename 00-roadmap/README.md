# Roadmap: start here

> How to use this repo, in what order, and how to tell when you are ready. For every level, `[0-2]` to `[4-5]`.

## What is in this folder

| File | Use it to |
|---|---|
| [expectations.md](expectations.md) | See what interviewers expect at 0–2, 2–4 and 4–5 years, how job titles map, and how loops differ by company type |
| [self-assessment.md](self-assessment.md) | Tick what you can already do, score yourself per domain, and jump to the file that closes each gap |
| [study-plan.md](study-plan.md) | Follow a 12-week plan (about 15 hours a week), a 3-week compressed plan, or the career-switcher path |

## How the repo is laid out

```
00-roadmap/          you are here: expectations, self-assessment, study plan
01..13 domain/       six files each: concepts, troubleshooting, interview-qa, labs, cheatsheet, links
scenarios/           "how would you test X?" and escaped-bug postmortems
coding/              SDET coding tasks (strings, arrays, maps, parsing, small utilities)
examples/playwright-ts/   a runnable Playwright + TypeScript framework to read, run and extend
behavioral/          STAR method, story bank, example answers, common questions
job-hunt/            resume, tracker, interview loop, mock plan, final week, negotiation
```

Domains:

| # | Domain | Weight for an automation-first role |
|---|---|---|
| 01 | [Testing fundamentals](../01-testing-fundamentals/) | Always asked. The base for every test-design round |
| 02 | [Manual and exploratory](../02-manual-exploratory/) | Asked as "how would you test X", bug reports, charters |
| 03 | [Programming for QA](../03-programming-for-qa/) | TypeScript basics, async, data structures for test code |
| 04 | [Web UI automation](../04-web-ui-automation/) | The core of most SDET loops: Playwright, locators, waits, flakiness |
| 05 | [API testing](../05-api-testing/) | Almost every loop has an API round or API questions |
| 06 | [Framework design](../06-framework-design/) | Central from 2–4 years up; the senior differentiator |
| 07 | [Mobile testing](../07-mobile-testing/) | Only if the role mentions mobile; know the basics anyway |
| 08 | [Performance testing](../08-performance-testing/) | Basics for everyone; deeper for senior or perf-heavy teams |
| 09 | [SQL and data testing](../09-sql-data-testing/) | Joins, aggregates, validating data after an action |
| 10 | [CI/CD for QA](../10-ci-cd-for-qa/) | Running tests in pipelines, sharding, reports, quality gates |
| 11 | [Security and accessibility](../11-security-accessibility/) | Common checks every QA should know; deeper at senior |
| 12 | [Test strategy and leadership](../12-test-strategy-leadership/) | Strategy, metrics, risk; the 4–5 year conversation |
| 13 | [AI and modern testing](../13-ai-and-modern-testing/) | Using AI tools well, and testing AI features |

## How to use it

1. **Read [expectations.md](expectations.md)** for the level you are targeting. Note which domains the job ads you want mention most.
2. **Do [self-assessment.md](self-assessment.md).** Be strict: tick a box only if you could do it in an interview, out loud, without notes. The result is your gap list.
3. **Pick a plan in [study-plan.md](study-plan.md).** 12 weeks if you have time, 3 weeks if you have interviews booked.
4. **For each domain, work in this order:**
   - `concepts.md`: read it, then explain each section out loud in two minutes.
   - `labs.md`: do the labs. Typing the code yourself is the point.
   - `troubleshooting.md`: these become your "tell me about a time" material.
   - `interview-qa.md`: answer each question out loud *before* opening the answer.
   - `cheatsheet.md`: keep it for the week before the interview.
5. **Build proof as you go.** Each week of the study plan ends with something you can show: a repo, a CI run, a bug report, a written strategy. Interviewers trust things they can see.
6. **Start the behavioral and job-hunt work by the middle of your plan,** not the last week. Stories take time to recall and polish. See [../behavioral/](../behavioral/) and [../job-hunt/](../job-hunt/).

## Rules of thumb

- **Say it out loud.** Reading an answer and giving an answer are different skills. Record yourself on your phone.
- **Automation is judged by debugging, not by writing.** Anyone can write a passing test. Interviewers ask what you do when it fails 1 run in 10.
- **Test design is never skipped.** Even pure SDET loops ask "how would you test X". Do the [scenarios](../scenarios/) folder.
- **Depth beats breadth at 2+ years.** One framework you built and can defend in detail is worth more than ten tools listed on a resume.
- **Do not memorise answers word for word.** Learn the structure, then say it in your own words.

## Level tags

Every question, lab and checklist item is tagged. See [../CONTRIBUTING.md](../CONTRIBUTING.md) for the full definitions.

| Tag | Short version |
|---|---|
| `[0-2]` | Knows the terms, designs test cases, writes basic automated tests, files clear bugs |
| `[2-4]` | Builds and maintains a framework, fixes flaky tests, tests APIs end to end, owns CI test stages |
| `[4-5]` | Sets strategy, designs frameworks for many teams, picks tools with trade-offs, measures quality, mentors |

If you are at 2–4 years, do not skip `[0-2]` items. Interviewers often open with them, and a shaky basic answer costs more than a missing advanced one.
