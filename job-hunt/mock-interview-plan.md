# Mock interview plan

> A schedule for mock interviews and a scoring rubric for each round of a QA/SDET loop, so practice is measured, not guessed. All levels.

## Why mocks matter

Knowing an answer and giving it under time pressure, to a stranger, while typing, are different skills. Mocks expose the gaps that reading cannot: going silent while debugging, a two-minute story that takes six, a test design answer with no priorities.

## Who to practise with

| Option | Good for | Watch out for |
|---|---|---|
| A QA or SDET friend or colleague | Realistic technical follow-ups | They may be too kind. Give them the rubric and ask for scores |
| A developer friend | Coding and automation rounds | May not know what a test design round should look like; give them the prompt and rubric |
| A non-technical friend | Behavioral and "tell me about yourself" | Cannot judge technical depth |
| Recording yourself | Any round; free, any time | Watch the recording. Most people skip this step |
| Peer practice groups in testing communities | Variety of interviewers | Agree the format and rubric first |

## Schedule

### Within the 12-week plan

Matches [study-plan.md](../00-roadmap/study-plan.md).

| Week | Mock | Length | Partner |
|---|---|---|---|
| 4 | Behavioral: 3 stories | 30 min | Recording |
| 6 | Test design: 2 scenarios | 45 min | Friend or recording |
| 8 | Live automation: one Playwright task | 45 min | Friend |
| 9 | API round + coding task | 60 min | Friend |
| 10 | Behavioral: 6 questions with follow-ups | 45 min | Friend |
| 11 | Framework design (2–4 and 4–5 years) or a second test design (0–2 years) | 45 min | Friend |
| 12 | **Full loop in one day:** test design, automation, coding, behavioral, hiring manager | 4 h with breaks | Two or more people if possible |
| 12 | Redo the weakest round from the full loop | 45 min | Friend |

### In the 3-week plan

| Day | Mock |
|---|---|
| 6 or 7 | Behavioral, 4 stories (recording) |
| 13 or 14 | Test design + live automation (friend) |
| 17 | Full loop |
| 18 | Redo weakest round |

### While actively interviewing

One mock a week on whichever round type your [tracker](application-tracker.md) shows you failing most.

## How to run a mock

1. **Before:** the interviewer picks the prompt, not you. Give them this page and a question source: [scenarios/](../scenarios/), any `interview-qa.md`, [coding/](../coding/), [common-questions.md](../behavioral/common-questions.md).
2. **During:** real conditions. Camera on, a timer, a shared editor for coding rounds, no notes. The interviewer asks at least two follow-ups per answer.
3. **After (10 minutes):** the interviewer scores with the rubric, then gives one thing to keep and one thing to change. Record scores in the log below.
4. **Within two days:** redo the lowest-scoring part.

## Scoring

Each criterion is scored 1–4.

| Score | Meaning |
|---|---|
| 1 | Missing or wrong |
| 2 | Partly there; needed heavy prompting |
| 3 | Solid; what a hire at this level should do |
| 4 | Strong; would stand out at this level |

A round **passes** at an average of 3 with no criterion at 1. Score against the level you are applying for: a `[0-2]` candidate is not marked down for missing a strategy discussion in the test design round.

## Rubrics by round

### Test design ("how would you test X")

| Criterion | 1 | 3 | 4 |
|---|---|---|---|
| Clarifying questions | None; jumped into cases | Asked about users, platforms, scope | Questions changed the plan and were used later |
| Coverage | Happy path only | Functional, negative, edge, plus some non-functional | Also security, accessibility, performance, data, recovery, where relevant |
| Techniques | Random list | Named and used at least one technique (boundaries, states) | Picked techniques to fit the risk and explained why |
| Prioritisation | None | Said what to test first | Ranked by risk with reasons, said what to skip |
| Automation thinking | Not mentioned | Said what to automate | Chose the right level (unit, API, UI) for each part |
| Communication | Unstructured | Clear sections | Summarised at the end; easy to follow throughout |

### Live automation

| Criterion | 1 | 3 | 4 |
|---|---|---|---|
| Working result | Did not run | Test runs and passes | Passes, plus a negative case or refactor |
| Locators | Brittle CSS/XPath | Role, label or test-id locators | Explained choice and fallback |
| Waits and assertions | Fixed sleeps, no assertions | Web-first assertions, auto-waiting | Meaningful assertions on outcome, not just visibility |
| Structure | One long script | Readable, small helpers or page object | Clean separation, fixtures, easy to extend |
| Debugging | Stuck or guessed | Read the error and fixed it | Used trace or inspector, explained the cause |
| Talking while coding | Silent | Explained main decisions | Interviewer could follow every step |

### API round

| Criterion | 1 | 3 | 4 |
|---|---|---|---|
| HTTP knowledge | Wrong methods or status codes | Correct methods, codes, headers | Explained idempotency, caching or auth flows |
| Test cases | Only 200 responses | Positive, negative, validation, auth | Also authorisation, concurrency, schema, contract |
| Automation | Could not write a request test | Working request tests with assertions | Data setup and cleanup, reusable client |
| Response checking | Status code only | Status, body fields | Schema validation and meaningful field checks |

### Coding / DSA-lite

| Criterion | 1 | 3 | 4 |
|---|---|---|---|
| Understanding | Solved the wrong problem | Restated and asked about edge cases | Found an ambiguity the interviewer had not mentioned |
| Approach | Started typing with no plan | Explained the approach first | Compared two approaches |
| Correctness | Does not work | Works for normal input | Works for edge cases too |
| Code quality | Hard to read | Clear names, small functions | Idiomatic TypeScript, typed |
| Testing the solution | None | Walked through one example | Listed and ran edge cases (empty, one item, duplicates, large) |

### Framework design `[4-5]`

| Criterion | 1 | 3 | 4 |
|---|---|---|---|
| Goals first | Started with tools | Stated users, apps and constraints | Tied every later choice back to a goal |
| Layers | Vague | Clear layers: tests, pages/clients, fixtures, data, config | Explained what goes where and why |
| Running at scale | Not covered | Parallel, CI, environments, reporting | Sharding, test data isolation, time budget |
| Reliability | Not covered | Flaky test handling mentioned | Quarantine policy, metrics, ownership |
| Trade-offs | None | Named at least one alternative | Defended choices and named what they cost |
| People | Not covered | Mentioned documentation | Onboarding, ownership, versioning, migration plan |

### Behavioral

| Criterion | 1 | 3 | 4 |
|---|---|---|---|
| Structure | Rambling | Clear STAR | STAR with a short lesson |
| Ownership | "We" throughout | "I" for actions | Clear about own role and own mistakes |
| Evidence | Opinions only | Concrete details and outcome | Numbers or facts that hold up to follow-ups |
| Collaboration | Blamed others | Neutral about others | Showed empathy and influence |
| Length | Over 4 min or under 45 sec | About 2 min | About 2 min and handled follow-ups crisply |

### Hiring manager

| Criterion | 1 | 3 | 4 |
|---|---|---|---|
| Motivation | Generic | Specific reasons for this team | Linked own experience to the team's real problem |
| Product knowledge | None | Used or read about the product | Suggested specific risks or tests |
| Working style | Vague | Clear description with examples | Shows how they would work with this team's setup |
| Questions asked | None or perks only | 2–3 relevant questions | Questions that revealed how the team treats quality |

## Mock log

Keep a copy and fill one row per mock.

| Date | Round | Prompt | Partner | Average | Lowest criterion | Change for next time |
|---|---|---|---|---|---|---|
| | | | | | | |
| | | | | | | |
| | | | | | | |
| | | | | | | |
