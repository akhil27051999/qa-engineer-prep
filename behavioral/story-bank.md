# Story bank

> 24 behavioral prompts mapped to QA competencies, each with what the interviewer is testing, the details to include, and a blank STAR table to fill. All levels; tags show where each prompt is asked most.

## How to use this file

1. Copy this file into a private place. Your filled-in stories are personal; do not commit them to a public repo.
2. For each prompt, write **one line**: the situation you would use. Skip prompts where you have nothing yet.
3. Pick your 8–12 strongest and fill the STAR table fully. See [star-method.md](star-method.md).
4. Fill the **coverage map** at the bottom so you know which story answers which question.
5. Keep stories true and anonymised: no customer names, internal system names or ticket numbers.

If you are new to QA, use internships, college or bootcamp projects, open source, freelance work or your previous job. Say where the story is from.

## Competency map

| Competency | Prompts |
|---|---|
| Finding bugs and test design | [S1](#s1-0-2-a-bug-you-found-that-others-missed), [S14](#s14-0-2-a-bug-nobody-could-reproduce), [S18](#s18-0-2-testing-with-unclear-or-missing-requirements) |
| Ownership and accountability | [S2](#s2-2-4-a-production-escape-you-owned), [S13](#s13-0-2-a-mistake-you-made), [S23](#s23-2-4-a-production-incident-under-pressure) |
| Judgment and release decisions | [S3](#s3-2-4-pushing-back-on-a-release), [S11](#s11-2-4-disagreeing-with-a-pm-about-severity), [S22](#s22-2-4-a-time-you-chose-not-to-automate) |
| Automation and engineering | [S4](#s4-2-4-a-flaky-suite-you-fixed), [S6](#s6-2-4-automating-a-manual-regression-suite), [S20](#s20-2-4-speeding-up-feedback-from-tests) |
| Influence without authority | [S5](#s5-4-5-convincing-developers-to-write-tests), [S21](#s21-4-5-a-quality-change-across-several-teams) |
| Collaboration and conflict | [S8](#s8-2-4-working-with-a-difficult-developer), [S15](#s15-0-2-receiving-tough-feedback) |
| Prioritisation | [S7](#s7-0-2-prioritising-under-a-deadline), [S19](#s19-2-4-too-many-requests-not-enough-time) |
| Process improvement | [S9](#s9-2-4-improving-a-process), [S17](#s17-2-4-making-quality-visible) |
| Leadership and growth | [S10](#s10-4-5-mentoring-someone), [S16](#s16-4-5-choosing-a-tool-or-framework), [S12](#s12-0-2-learning-something-new-fast) |
| Customer focus | [S24](#s24-0-2-thinking-like-the-customer) |

---

### S1 `[0-2]` A bug you found that others missed

**What they are testing:** curiosity, test design beyond the happy path, how you think.

**Details to include:**
- Why others missed it (the obvious tests all passed; it needed an unusual input, timing, data state or role).
- What made you look there: a heuristic, a past bug, a question about the requirement.
- How you isolated and reported it: minimal steps, evidence.
- Impact if it had shipped, in plain terms (customers charged twice, data visible to the wrong user).
- What changed afterwards: a new test, a checklist item.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S2 `[2-4]` A production escape you owned

**What they are testing:** ownership without blame, root-cause thinking, whether you fix the system and not just the bug.

**Details to include:**
- What escaped and how it was found (customer report, monitoring, support).
- Your part in it, stated plainly. "My test plan did not cover..."
- How you helped contain it (repro, verifying the hotfix).
- Root cause in the process, not a person: missing test, wrong environment, assumption.
- The lasting change: new test, new check in CI, updated test plan template.
- See [../scenarios/](../scenarios/) for escaped-bug postmortems to borrow the structure from.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S3 `[2-4]` Pushing back on a release

**What they are testing:** courage plus judgment. Do you give information and options, or just say no?

**Details to include:**
- The risk in user and business terms, not test counts.
- The evidence: repro, how many users affected, how likely.
- The options you offered: ship with a feature flag, ship without that feature, delay a day, ship and monitor.
- Who made the decision (usually not QA) and how you supported it.
- What happened. If they shipped anyway and it was fine, say so; it shows honesty.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S4 `[2-4]` A flaky suite you fixed

**What they are testing:** debugging depth, systematic thinking, whether you fix causes or add retries.

**Details to include:**
- How bad it was and what it cost: re-runs, ignored failures, missed real bugs.
- How you measured it: tagging failures, run history, failure categories.
- The root causes you found (shared test data, fixed sleeps, order dependence, environment, real product race conditions).
- What you fixed first and why (biggest group first).
- How you kept it fixed: quarantine policy, flaky rate tracked, review rules.
- See [../04-web-ui-automation/troubleshooting.md](../04-web-ui-automation/troubleshooting.md).

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S5 `[4-5]` Convincing developers to write tests

**What they are testing:** influence without authority, empathy for developer workflow.

**Details to include:**
- Why developers were not writing tests (time, no examples, slow tooling, unclear ownership).
- What you made easier: templates, fixtures, pairing sessions, fast local runs.
- How you showed value: a bug their test would have caught, faster feedback.
- How you avoided becoming the test-writing service for everyone.
- The result in behaviour: pull requests with tests, review checklist.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S6 `[2-4]` Automating a manual regression suite

**What they are testing:** prioritisation, framework judgment, delivering value early.

**Details to include:**
- The size and pain of the manual suite (how long a regression cycle took).
- How you chose what to automate first (risk, frequency, stability of the feature) and what you left manual.
- Framework choices and why.
- How you delivered value early instead of a big-bang rewrite.
- Result: cycle time, what testers did with freed time, what you would do differently.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S7 `[0-2]` Prioritising under a deadline

**What they are testing:** risk-based thinking, communication of what was not tested.

**Details to include:**
- How much time you had versus needed.
- How you ranked what to test (new code, money paths, most-used flows, past bug areas).
- What you consciously skipped, and who you told.
- Result, including anything that surfaced later in the untested area.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S8 `[2-4]` Working with a difficult developer

**What they are testing:** maturity, empathy, conflict resolution, no blame.

**Details to include:**
- The behaviour, described neutrally (closed bugs as "works on my machine", dismissed reports).
- What you thought might be behind it (pressure, poor past reports, unclear severity).
- What you changed in your own approach first (better repro, video, talking before filing).
- How the relationship ended up.
- Avoid: insults, mind reading, "and then the manager told him off".

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S9 `[2-4]` Improving a process

**What they are testing:** initiative, seeing the system, change management.

**Details to include:**
- The process and the pain (bug triage took too long, test environments broke, handoffs lost information).
- How you noticed and how you checked it was a real problem.
- The change you proposed, how you got agreement, how you trialled it.
- The result and how you measured it.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S10 `[4-5]` Mentoring someone

**What they are testing:** leadership, patience, growing others rather than doing it yourself.

**Details to include:**
- Who they were (junior tester, developer new to testing) and their goal.
- How you found out what they needed.
- What you did: pairing, code reviews, gradually bigger tasks, letting them make safe mistakes.
- Their progress in concrete terms (they now own a suite, lead triage).
- What you learned about mentoring.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S11 `[2-4]` Disagreeing with a PM about severity

**What they are testing:** advocacy with evidence, respecting the decision-maker.

**Details to include:**
- The bug and both views: why you rated it high, why the PM rated it low.
- The evidence you brought: user impact, frequency, workaround, data at risk.
- Whether you changed your mind on anything (good answers often include this).
- The outcome, and that you supported it even if it was not your view.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S12 `[0-2]` Learning something new fast

**What they are testing:** learning ability, self-direction.

**Details to include:**
- What you had to learn (a tool, a domain like payments, a language) and the deadline.
- How you learned: docs, small experiments, asking the right person.
- How you knew you had learned enough to be useful.
- What you delivered with it.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S13 `[0-2]` A mistake you made

**What they are testing:** honesty, self-awareness, learning.

**Details to include:**
- A real mistake that mattered (wrong environment tested, missed a case, wrong data deleted in test env).
- How you found out and what you did straight away.
- Who you told and how quickly.
- What you changed so it does not happen again.
- Keep the ratio: about one third the mistake, two thirds recovery and learning.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S14 `[0-2]` A bug nobody could reproduce

**What they are testing:** persistence, systematic isolation.

**Details to include:**
- The report and why it was hard (intermittent, one customer, one device).
- What you varied: data, browser, timing, account state, network, feature flags.
- What logs or tools you used.
- How you finally reproduced it, or what you did when you could not (added logging, monitoring).
- See [../02-manual-exploratory/troubleshooting.md](../02-manual-exploratory/troubleshooting.md).

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S15 `[0-2]` Receiving tough feedback

**What they are testing:** coachability.

**Details to include:**
- The feedback, quoted as closely as you remember (for example "your bug reports are too long to act on").
- Your first reaction, honestly.
- What you changed and how you checked it worked.
- Avoid stories where the feedback turned out to be wrong.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S16 `[4-5]` Choosing a tool or framework

**What they are testing:** trade-off thinking, not tool fandom.

**Details to include:**
- The problem the tool had to solve and the constraints (team skills, language, budget, CI).
- The options you compared and the criteria.
- How you tested the choice (a proof of concept on real tests, not a demo).
- How you got buy-in and handled migration.
- What turned out worse than expected.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S17 `[2-4]` Making quality visible

**What they are testing:** communication, metrics judgment.

**Details to include:**
- What people could not see before (test results buried in CI logs, no view of escaped bugs).
- What you built or started reporting (dashboard, release summary, weekly note).
- Why you chose those measures, and how you avoided measures that could be gamed (raw test counts).
- What decisions changed because people could now see it.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S18 `[0-2]` Testing with unclear or missing requirements

**What they are testing:** initiative, asking good questions, handling ambiguity.

**Details to include:**
- What was unclear.
- The questions you asked and who you asked.
- What you did while waiting: oracles like a similar feature, competitor behaviour, common sense, documenting assumptions.
- How the requirement ended up, and any bugs found in the requirement itself.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S19 `[2-4]` Too many requests, not enough time

**What they are testing:** saying no well, transparency.

**Details to include:**
- The competing requests (two teams, a release and a framework task, support asks).
- How you made the trade-off visible to the people asking.
- Who decided, and how.
- What you dropped or delayed, and how it went.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S20 `[2-4]` Speeding up feedback from tests

**What they are testing:** engineering, understanding that slow tests are ignored tests.

**Details to include:**
- The starting point (suite run time, how often developers waited or skipped it).
- What you measured to find where time went.
- Changes: parallel runs, sharding, API setup instead of UI setup, removing duplicate tests, moving checks down the pyramid.
- Trade-offs you accepted.
- Result in time and in behaviour.
- See [../10-ci-cd-for-qa/](../10-ci-cd-for-qa/).

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S21 `[4-5]` A quality change across several teams

**What they are testing:** influence at scale, strategy, persistence.

**Details to include:**
- The change (shared framework, common definition of done, contract tests between services).
- How you got different teams with different priorities to agree.
- How you handled the team that resisted.
- How you made it stick after the initial push.
- What it cost and whether it was worth it.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S22 `[2-4]` A time you chose not to automate

**What they are testing:** judgment about cost and value of automation.

**Details to include:**
- What someone wanted automated.
- Why it was a poor fit (rarely run, UI changing every sprint, needs human judgment, cheaper to test at another level).
- What you did instead.
- Whether you revisited the decision later.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S23 `[2-4]` A production incident under pressure

**What they are testing:** calm, fast isolation, clear communication.

**Details to include:**
- What broke and how urgent it was.
- Your role: reproducing, narrowing down which release or change, verifying the fix.
- How you communicated (short, factual updates to the incident channel).
- What you added afterwards (a test, a monitor, a smoke check).

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

### S24 `[0-2]` Thinking like the customer

**What they are testing:** user empathy, seeing past the spec.

**Details to include:**
- Something that met the spec but would confuse or hurt users.
- How you found it (real user data, support tickets, testing as a new user, accessibility check).
- How you made the case to change it.
- What changed.

| | Your notes |
|---|---|
| Situation | |
| Task | |
| Action | |
| Result | |
| Learning | |

---

## Coverage map

Fill this in once you have 8–12 stories. Each common question should map to at least one story; strong stories cover three or four. Questions come from [common-questions.md](common-questions.md).

| My story (short name) | Prompts it fits | Questions it answers | Length when told (mm:ss) | Follow-ups I prepared |
|---|---|---|---|---|
| | | | | |
| | | | | |
| | | | | |
| | | | | |
| | | | | |
| | | | | |
| | | | | |
| | | | | |

Next: [example-answers.md](example-answers.md).
