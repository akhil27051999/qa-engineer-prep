# Test strategy and leadership: interview questions

> 39 questions on strategy, risk, metrics, shift-left, automation strategy, release decisions and leading without authority, split roughly evenly across `[0-2]`, `[2-4]` and `[4-5]`.

Answer out loud before you open each block. Strong answers give a structure, a concrete example and a trade-off. See [concepts.md](concepts.md) for the background.

---

## Strategy and planning

### Q1 `[0-2]` What is the difference between a test strategy and a test plan?
<details><summary>Answer</summary>

A test strategy is the long-lived approach for a product or team: which test levels we use, who owns them, what we automate, environments, CI gates and how we measure quality. It changes rarely. A test plan is for one piece of work, like a release or a feature: scope in and out, risks, approach, people, dates and exit criteria. So the plan applies the strategy to a specific situation. In an agile team the plan is often a short page or a section in the epic, not a big document.

**Follow-up they'll ask:** Who writes the strategy? The QA lead usually drafts it, but developers, tech leads and PMs must agree to it, or nobody will follow it.
</details>

### Q2 `[0-2]` What goes into a test plan for a new feature?
<details><summary>Answer</summary>

- Scope: what is in and what is explicitly out.
- Risks: what could go wrong and how bad it would be.
- Approach: which levels (unit, API, UI, exploratory), what is automated.
- Environments and test data needed.
- Entry criteria (when testing can start) and exit criteria (when we are done).
- People, dates and dependencies.

I keep it to a page so people read it, and I link the test cases or automated tests rather than copy them in.

**Follow-up they'll ask:** What are good exit criteria? Concrete and checkable: "no open critical or major bugs without a waiver, all planned tests run, smoke green on staging", not "testing complete".
</details>

### Q3 `[0-2]` What are entry and exit criteria?
<details><summary>Answer</summary>

Entry criteria say when testing can start, for example: the build is deployed to staging, the story has acceptance criteria, test data exists. Exit criteria say when testing can stop, for example: all high-risk tests run and pass, no open critical bugs, known risks written down. They stop two common problems: starting to test something half-built, and testing forever or stopping only because the deadline came. They are agreed before testing starts, with the PM.

**Follow-up they'll ask:** What if the deadline comes and exit criteria are not met? You do not quietly lower them. You report what is not met and the risk, and the product owner decides to delay, cut scope or ship with known risk.
</details>

### Q4 `[2-4]` You join a team with no written test strategy. What do you do in your first month?
<details><summary>Answer</summary>

I start by listening, not writing. I talk to developers, the PM and support about what breaks and what slows releases. I look at data: last few months of production bugs, CI pass rates, how long stories wait for testing. Then I write a short draft strategy, two pages, focused on the top risks and the biggest pain point, and review it with the team. I pick one visible improvement to deliver early, like a reliable smoke suite on PRs, to build trust. After that the strategy gets a regular review date.

**Follow-up they'll ask:** What if the team says they do not need a document? Then I keep it as a one-page agreement in the repo README or wiki. The value is the agreement, not the document.
</details>

### Q5 `[2-4]` How would you test a feature with a two-day deadline and no time to test everything?
<details><summary>Answer</summary>

I would do a quick risk analysis with the developer and PM: what is new, what touches money or data, what is most used. I would spend most of the time on the top risks, testing the happy path and the most likely failures, and do a short exploratory session on the riskiest area. I would run the existing automated smoke to check nothing else broke. Anything I could not cover I would write down with its risk and tell the PM before release, so the decision to ship is informed. If possible I would suggest a feature flag or a small rollout.

**Follow-up they'll ask:** How do you tell the PM? A short message: what was tested, what was not, the impact if the untested part fails, and a recommendation.
</details>

### Q6 `[4-5]` Walk me through a test strategy you would write for an e-commerce product.
<details><summary>Answer</summary>

I start with quality goals tied to the business: nobody is charged wrongly, checkout works on the browsers our users use, and a feature can ship within a sprint. Then the top risks: payments and refunds, promo rules, login and session, search. From the risks I set the levels: devs own unit tests, API and contract tests cover business rules, a thin Playwright layer covers about a dozen critical journeys, and exploratory sessions target new risky work. I define environments (per-PR previews, staging, prod with synthetic checks), test data (seeded per run, tests own their data), CI gates (smoke on PRs, full regression nightly, flaky tests quarantined within a day) and release exit criteria. Finally the metrics I would watch (escaped bugs by severity, flaky rate, pipeline time) and a quarterly review. The ShopLite example in concepts.md is this shape.

**Follow-up they'll ask:** What would you leave out? Heavy UI automation of rule combinations, test case count metrics, and a separate end-of-sprint test phase.
</details>

---

## Risk-based testing

### Q7 `[0-2]` What is risk-based testing?
<details><summary>Answer</summary>

It means putting test effort where failure is most likely and would hurt most. Risk is usually scored as likelihood times impact. Likelihood is higher for new code, complex logic and areas with a bug history. Impact is higher for money, security, data loss and features many users depend on. High-risk areas get deep testing and automation; low-risk areas get a light check. The key point is that the decision is deliberate and written down, not that low-risk areas are ignored.

**Follow-up they'll ask:** Who decides the scores? The team together: devs know fragile code, PMs and support know user impact.
</details>

### Q8 `[2-4]` How would you get real data into a risk assessment instead of guesses?
<details><summary>Answer</summary>

For likelihood I look at code churn (`git log --name-only` over the last few months shows which files change most), the bug history per component, and how complex the change is. For impact I look at usage analytics, revenue per flow, support ticket volume and whether there is a workaround. Past incidents are strong evidence too. I still use a 1 to 5 scale, because the goal is a ranking and a conversation, but the scores now have reasons attached.

**Follow-up they'll ask:** How often do you redo it? When the scope changes a lot, and at least once per release for the areas being changed.
</details>

### Q9 `[2-4]` A PM asks why you spent two days on promo codes and only an hour on the new wishlist. How do you answer?
<details><summary>Answer</summary>

I explain the risk reasoning: promo codes touch money, have many combinations (stacking, expiry, minimum spend) and have had production bugs before, so a failure is likely and costly. The wishlist is new but low impact: if it breaks, users lose convenience, not money, and it is easy to fix forward. I would show the risk table we agreed, and offer to rebalance if the PM sees the wishlist as more important than I assumed, for example because of a marketing launch.

**Follow-up they'll ask:** What if the PM still disagrees? Then the PM's view of business impact is new information; I update the score and shift effort, and note what moves down as a result.
</details>

### Q10 `[4-5]` How do you communicate residual risk to non-technical stakeholders?
<details><summary>Answer</summary>

I keep it short and in business terms. For each important untested or partly tested area I state what could happen, who it affects, how likely I think it is and why, and the options with their cost: test more and delay, ship behind a flag, ship and monitor. I give a recommendation and name who needs to decide and by when. A traffic-light summary works for executives as long as each colour links to evidence. Afterwards I follow up on whether the risk happened, which builds trust for next time.

**Follow-up they'll ask:** What if they accept a risk you think is wrong? It is their call; I make sure the decision is written down and that monitoring and a rollback are ready.
</details>

---

## Quality metrics

### Q11 `[0-2]` What is an escaped defect?
<details><summary>Answer</summary>

A bug that was not found before release and was found in production, usually by users, support or monitoring. Teams count escaped defects per release, split by severity, to see if quality is improving. The useful part is reviewing each serious one: why did it escape, and which layer could have caught it most cheaply. Counting alone does not improve anything.

**Follow-up they'll ask:** Is an escaped bug always QA's fault? No. Quality is a team outcome; the cause might be a missing requirement, an environment gap or a skipped review.
</details>

### Q12 `[0-2]` What is defect removal efficiency (DRE)?
<details><summary>Answer</summary>

DRE is the percentage of all known defects that were found before release. Formula: bugs found before release divided by (bugs found before release plus bugs found after release), times 100. If we found 8 bugs in development and testing and 2 in production, DRE is 8 / 10 = 80%. It is most useful as a trend for the same product over several releases. It depends on how consistently bugs are logged, so it can be gamed.

**Follow-up they'll ask:** Why can it mislead? Production bugs keep arriving for weeks after a release, so a fresh release looks better than it is; and logging lots of trivial pre-release bugs inflates it.
</details>

### Q13 `[2-4]` Which quality metrics would you track for a team, and which would you avoid?
<details><summary>Answer</summary>

I would track escaped defects by severity, time to detect and fix production issues, flaky test rate, PR pipeline duration, and the DORA delivery metrics like lead time for changes and change failure rate, so speed and stability are seen together. I would avoid test case counts, bugs found per tester and coverage as a target, because people optimise the number instead of quality. Every metric should be tied to a decision; if nobody acts on it, I drop it.

**Follow-up they'll ask:** Why pair metrics? So one cannot be improved by harming another, for example deploying faster by skipping tests shows up in change failure rate.
</details>

### Q14 `[2-4]` How do you calculate and use a flaky test rate?
<details><summary>Answer</summary>

Over a window, count tests that failed and then passed on retry, divided by tests executed. Playwright marks these as `flaky` in its JSON report, so you can parse the report after each CI run and store the numbers. I track the rate as a trend and also the list of top offenders, because a few tests usually cause most of the noise. The rate drives a process: quarantine within a day, owner and ticket, fix or delete within a set time.

**Follow-up they'll ask:** Doesn't turning on retries fix this? Retries hide the symptom. Without tracking, flaky tests grow and real race-condition bugs get ignored.
</details>

### Q15 `[4-5]` Your director wants 90% code coverage across all services. What do you say?
<details><summary>Answer</summary>

I would first ask what problem they want to solve, usually production bugs or fear of changes. Then I would explain that coverage shows code was executed, not that results were checked, and that a global target encourages tests with weak or no assertions. I would propose: coverage as a floor on changed code so it does not drop, mutation testing on critical modules to measure test strength, and outcome metrics like escaped critical bugs and change failure rate. I would offer to report these monthly so the director still gets a clear signal.

**Follow-up they'll ask:** Is coverage useless then? No; low coverage on a risky module is a useful warning. It is a good flashlight and a bad target.
</details>

### Q16 `[4-5]` How do you show leadership that quality is improving?
<details><summary>Answer</summary>

I pick a small set of outcome metrics agreed up front, show them as trends over several releases, and explain each change with cause. For example: escaped critical bugs per release, time to detect production issues (helped by synthetic checks), change failure rate, and time from merge to production. I add one or two stories that show the system working, such as a regression caught on a PR that would have been an incident. I am honest when a number gets worse and say what we are doing about it.

**Follow-up they'll ask:** What if the numbers are flat? Say so, show what was tried, and adjust. Flat numbers with a clear plan are more credible than cherry-picked wins.
</details>

---

## Shift-left and agile

### Q17 `[0-2]` What does "shift left" mean?
<details><summary>Answer</summary>

It means moving testing activities earlier in the development timeline. Instead of testing only after code is finished, testers join refinement to ask questions, help write testable acceptance criteria, review designs for testability, and developers write unit and API tests in the same PR. Bugs found earlier are cheaper to fix: a question in refinement costs minutes, the same bug in production costs a fix, a deploy and support time.

**Follow-up they'll ask:** What is shift right? Testing and learning in production: monitoring, synthetic checks, canary releases and feature flags. You want both.
</details>

### Q18 `[0-2]` What makes an acceptance criterion testable? Give an example.
<details><summary>Answer</summary>

It is testable if two people would agree whether it passed. It names concrete inputs and an observable result. "Search should be user friendly" is not testable. "Given the catalogue contains 'Blue Mug', when I search for 'blue mug', then 'Blue Mug' is the first result" is. Testable criteria often follow Given/When/Then and include edge cases like empty input or no results.

**Follow-up they'll ask:** What about non-functional ones? Same rule: "page loads quickly" becomes "the results page shows within 2 seconds for a user on staging with the seeded catalogue", with numbers the team agrees on.
</details>

### Q19 `[0-2]` What is a three amigos session?
<details><summary>Answer</summary>

A short meeting before a story is built, with three perspectives: business (PM or BA), development and testing. They go through the story with concrete examples and agree what "done" looks like. The tester's role is to ask "what if" questions: what if the cart is empty, the code expired, the user opens two tabs. The output is clearer acceptance criteria, often as examples, and fewer surprises later.

**Follow-up they'll ask:** Does it have to be exactly three people? No; it is three perspectives. It could be four people or a quick chat between two if one wears two hats.
</details>

### Q20 `[2-4]` In your team, all stories reach QA on the last two days of the sprint. How do you fix it?
<details><summary>Answer</summary>

That is a flow problem, not a testing speed problem. I would show the data first: when stories enter the test column. Then I would propose limiting work in progress so the team finishes stories one or two at a time, splitting large stories into thinner slices that can be tested early, testing on per-PR preview environments, and pairing with developers while they build. Developers can also test each other's low-risk stories using a checklist. Test effort goes into each story's estimate rather than being a separate phase.

**Follow-up they'll ask:** What if developers resist WIP limits? Run it as a two-sprint experiment and compare carry-over and cycle time before and after.
</details>

### Q21 `[2-4]` How does QA work in a team with no dedicated testers?
<details><summary>Answer</summary>

Developers own testing of their own work, so the important things are a Definition of Done that includes tests, automated checks in CI that block merges, peer testing of each other's stories, and good production monitoring. If there is a QA engineer shared across teams, they act as a coach: build the framework, write test charters and checklists, review tests in PRs, and run exploratory sessions on risky releases. The risk is that exploratory and end-to-end thinking disappears, so I would schedule it, for example a bug bash before major releases.

**Follow-up they'll ask:** How do you know it is working? Escaped bugs and change failure rate stay flat or improve while delivery speed holds.
</details>

### Q22 `[4-5]` How would you introduce shift-left practices into a team that has always tested at the end?
<details><summary>Answer</summary>

I would start small and with evidence. First, collect data on how many bugs come from unclear requirements and how long stories wait for testing. Then pick one practice, usually three amigos for new stories, and run it as an experiment with one team for two sprints. I would add an "Examples" section to the story template so it sticks. Next I would work with the tech lead to add tests to the Definition of Done and a smoke gate on PRs. I would share results in retros: fewer reopened stories, less carry-over. Change sticks when the team sees it saves them time.

**Follow-up they'll ask:** What if the PM says there is no time for three amigos? Offer 15 minutes per story and show the rework it saved after a sprint.
</details>

---

## Automation strategy and regression

### Q23 `[0-2]` What should you not automate?
<details><summary>Answer</summary>

- Features that are still changing every week.
- Tests you will run only once or twice.
- Things that need human judgement: look and feel, wording, usability.
- Flows depending on a real third party you cannot control, unless there is a sandbox or stub.
- The same rule at several levels: if API tests cover all the combinations, the UI needs one.

Exploratory testing also stays human, because it finds the bugs nobody thought to check.

**Follow-up they'll ask:** Can you automate part of a hard flow? Yes, for example automate data setup and checks via API and leave the visual judgement to a person.
</details>

### Q24 `[0-2]` What is the test pyramid?
<details><summary>Answer</summary>

It is a model for balancing test levels: many fast unit tests at the bottom, fewer API or integration tests in the middle, and a small number of slow UI end-to-end tests at the top. The idea is to check each thing at the lowest level that can catch the bug, because lower tests are faster, cheaper and less flaky. UI tests then cover critical user journeys, not every rule. Some teams prefer a "trophy" shape with more integration tests; the shared message is few slow UI tests.

**Follow-up they'll ask:** What is the ice cream cone? The anti-pattern: mostly manual and UI tests, few unit tests. Slow and flaky.
</details>

### Q25 `[2-4]` How would you calculate the ROI of automating a regression pack?
<details><summary>Answer</summary>

I would estimate the manual hours per run and runs per month to get the monthly time saved, then subtract monthly maintenance and failure triage time. Divide the one-off build cost by that net monthly saving to get a break-even point. For example, if the numbers give 34 hours saved net per month and the build costs 80 hours, it breaks even in under three months. I would also mention returns that are not time: feedback on every PR, consistency, and confidence to refactor. And I would say clearly that the inputs are estimates, and revisit them after a few months with real data.

**Follow-up they'll ask:** When is ROI negative? When the feature changes constantly or runs rarely, so maintenance is higher than the manual effort saved.
</details>

### Q26 `[2-4]` The regression suite takes three hours. How do you bring it down?
<details><summary>Answer</summary>

First measure: list the slowest tests from the report, check for hard waits, check workers and sharding. Quick wins are running in parallel, sharding across CI machines, reusing login state, and creating test data through the API instead of the UI. Then reduce: move rule combinations down to API tests, delete duplicates and tests for retired features. Finally split the suite by tags: a smoke subset on every PR, the full suite nightly or before release. I would track duration weekly so it does not creep back.

**Follow-up they'll ask:** Isn't deleting tests risky? Only if you delete coverage of a risk. Deleting a duplicate, or replacing a UI test by a faster API test of the same rule, keeps coverage and improves signal.
</details>

### Q27 `[2-4]` How do you decide which tests run on every pull request?
<details><summary>Answer</summary>

PR checks must be fast and trusted, so I aim for a set that finishes in minutes and almost never fails for no reason: unit tests, API and contract tests, and a tagged `@smoke` UI set covering the most critical journeys. Tests for the area being changed can run too if the tooling supports it. Slow or less critical tests run on merge to main, nightly or before release. Any test that becomes flaky leaves the PR gate quickly, because one flaky blocker teaches people to ignore failures.

**Follow-up they'll ask:** How small is smoke? Small enough to keep fast; it is about coverage of critical journeys, not a test count target.
</details>

### Q28 `[4-5]` You inherit an automation suite with 2,000 UI tests, 40% flaky, which nobody trusts. What is your plan?
<details><summary>Answer</summary>

First, stop the bleeding: move flaky tests out of any blocking gate so the remaining set is green and red means something. Second, measure: flaky rate per test, failure causes, duration, and which tests map to which risks. Third, triage in groups: delete dead and duplicate tests, rewrite rule-heavy UI tests as API tests, and fix the top flaky causes (shared data, waits, unstable environments). Fourth, rebuild trust with a small critical smoke suite that is green and fast, then grow it slowly with review rules. I would report progress weekly with the flaky rate and suite time, and agree with leadership that some coverage temporarily goes to manual or exploratory while we rebuild.

**Follow-up they'll ask:** Would you rewrite from scratch? Rarely all at once. Rewrite incrementally, starting with the highest-risk journeys, so you never have zero coverage.
</details>

---

## Release and production

### Q29 `[0-2]` What is a smoke test vs a regression test?
<details><summary>Answer</summary>

A smoke test is a small, quick set of checks that the build basically works: the app starts, you can log in, the main pages load, a key journey works. If smoke fails, there is no point testing further. A regression test checks that existing features still work after a change, and can be large. Smoke runs on every build or deploy; full regression runs less often, such as nightly or before a release.

**Follow-up they'll ask:** What is a sanity test? Usually a narrow check that a specific fix or change works, before deeper testing. Terms vary between companies, so I clarify what the team means.
</details>

### Q30 `[2-4]` What do you check before giving a go/no-go recommendation?
<details><summary>Answer</summary>

- Open bugs by severity; any critical is a blocker, majors need a written waiver.
- Smoke and regression results on the release candidate in staging.
- High-risk areas that were not tested, and why.
- Rollback or feature flag off path tested.
- Monitoring and alerts for the new feature.
- Support and on-call aware of the change.

I give a recommendation with the evidence and known risks. The product owner or release manager makes the decision.

**Follow-up they'll ask:** What if you recommend no-go and they ship anyway? I make sure the risk acceptance is written down and push for a safer rollout: flag, small percentage, monitoring.
</details>

### Q31 `[2-4]` What are synthetic checks and how would you build one safely?
<details><summary>Answer</summary>

Synthetic checks are small scripted journeys that run on a schedule against production and alert when they fail, so you find outages before users report them. I would build them with the same tool as our tests, for example a Playwright API or browser test, using a dedicated test account. They must be safe: read-only or cleaning up after themselves, no real payments, not triggering fraud rules or polluting analytics. I would alert only after two failures in a row to reduce noise, and link each alert to a runbook.

**Follow-up they'll ask:** How many? A handful covering the most critical journeys. A full regression suite in production is noisy and risky.
</details>

### Q32 `[4-5]` How do feature flags and canary releases change your test strategy?
<details><summary>Answer</summary>

They let you reduce the blast radius of a bug instead of trying to prove there are none. With flags you can ship code dark, turn it on for staff, then a small percentage of users, and switch it off without a deploy. With canaries you send a small share of traffic to the new version and compare errors and latency before going wider. Testing changes too: you must test with the flag on and off, test the flag switch itself, and plan to remove old flags, because every flag doubles some paths. Monitoring becomes part of the exit criteria, since the canary decision is made on production signals.

**Follow-up they'll ask:** What is the risk of flags? Flag debt: many stale flags and untested combinations. Have an owner and an expiry for each.
</details>

### Q33 `[4-5]` How do you run an escaped-bug retro?
<details><summary>Answer</summary>

I keep it blameless and short. We build a timeline: when the bug was introduced, released, detected and fixed, and how it was detected. Then we ask why it escaped until we reach a system or process cause, not a person. A key question is which layer could have caught it most cheaply: requirement, unit test, API test, review, exploratory, or monitoring. Actions get an owner and a date, and we check later that they were done. Every quarter I group escaped bugs by cause and fix the biggest category.

**Follow-up they'll ask:** Why blameless? If people are blamed, they hide information, and the same bug class escapes again.
</details>

---

## Leadership, hiring and influence

### Q34 `[2-4]` A developer says "that's not a bug, it's how it's designed". How do you handle it?
<details><summary>Answer</summary>

I go back to the source of truth: the acceptance criteria, the design or the product owner. If the AC is unclear, the disagreement is really a requirements gap, so I bring it to the PM with the user impact: "a customer who does X will see Y; is that what we want?" I keep it about the user, not about who is right. If the PM says it is as intended, I close it and suggest we update the AC so the next person does not hit the same question.

**Follow-up they'll ask:** What if the PM is not available and the release is today? Record it as an open question with the impact, and let whoever owns the release decision know.
</details>

### Q35 `[4-5]` How do you influence developers to own quality without authority?
<details><summary>Answer</summary>

I start by making their life easier: fast, reliable tests, clear bug reports with steps and logs, and a framework that is easy to add tests to. I pair with them on tricky tests instead of policing. I bring data to retros, like how much time bug ping-pong costs, so the change is their idea too. I work with the tech lead to put tests in the Definition of Done and in PR templates. And I celebrate when a developer's test catches a regression, so the behaviour is visible and rewarded.

**Follow-up they'll ask:** What if a senior developer refuses? Understand why (time pressure, bad past experience), find a small win in their area, and escalate only with data and through the tech lead.
</details>

### Q36 `[4-5]` You are hired as the first QA engineer at a 20-person startup. What do you do in your first 90 days?
<details><summary>Answer</summary>

First 30 days: listen and map. Talk to every developer, the PM and support; look at production bugs, CI and the release process. Find the biggest pain. Days 30 to 60: a quick visible win, like a Playwright smoke suite on PRs for the top journeys and a synthetic check in production, plus a two-page strategy agreed with the team. Days 60 to 90: build habits that scale: tests in the Definition of Done, API tests for the riskiest business rules, a release checklist and a lightweight escaped-bug review. I would agree success measures with the CTO at the start, such as fewer critical escapes and faster detection, and make it clear I am building a system, not becoming the only tester.

**Follow-up they'll ask:** When would you hire a second QA? When the data shows a gap coaching cannot close, for example a new mobile app or a regulated area, not just "more testing to do".
</details>

### Q37 `[4-5]` How would you interview a QA engineer candidate?
<details><summary>Answer</summary>

I would test what the job needs, with the same structure and a written scorecard for every candidate so it is fair. A short exploratory exercise on a practice site, where I watch how they think and report bugs. A code review of a flawed Playwright test to see if they spot hard waits, weak assertions and shared state. A debugging conversation about a test that fails only in CI. A test design question like "how would you test a refund feature?" to see risk thinking. And behavioural questions about disagreement and owning a mistake. I avoid trivia and tool-name quizzes.

**Follow-up they'll ask:** Take-home or live? Short live exercises respect the candidate's time; if take-home, keep it to a couple of hours and pay attention to the README and trade-offs they explain.
</details>

### Q38 `[2-4]` How do you mentor a junior QA engineer?
<details><summary>Answer</summary>

I pair with them on real tasks first, thinking out loud so they see how I choose what to test. I review their tests and bug reports with explanations, not just fixes. I give them ownership of one small area so they can build confidence, and gradually move them from "writes test cases" to "decides what to test and why". I ask them to present a bug analysis or test design to the team. Regular short one-to-ones help me spot where they are stuck.

**Follow-up they'll ask:** How do you know it is working? They need less review over time, ask better questions in refinement, and start spotting risks before I do.
</details>

### Q39 `[0-2]` How do you report testing status to your team every day?
<details><summary>Answer</summary>

I keep it short and focused on what others need to act on: what I tested, what is blocked and by what, and any risk that might affect the sprint goal. For example: "Refund API tests pass; UI blocked because staging payment sandbox is down, raised with ops; partial refund edge case found a bug, logged as major." I avoid listing test case counts. If something is at risk, I say it early, not on the last day.

**Follow-up they'll ask:** What about written status for a release? A short note with what was tested, results, open bugs by severity, untested risks and a recommendation.
</details>

---

Tag count: `[0-2]` 13, `[2-4]` 15, `[4-5]` 11.
