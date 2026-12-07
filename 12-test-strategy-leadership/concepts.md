# Test strategy and QA leadership: concepts

> How a QA engineer decides what to test, how much, and when to say "ship it", and how they lead without authority. Weighted to `[4-5]`, with the `[0-2]` and `[2-4]` foundations every interviewer still checks.

This domain is less about tools and more about judgement. A junior engineer is asked "how would you test this?". A senior one is asked "how would you make this team ship with fewer bugs?". Both questions use the same ideas: risk, feedback speed, evidence, and clear communication.

---

## 1. Test strategy vs test plan `[0-2]`

**The idea.** A **test strategy** is the long-lived "how we test here" for a product or team. It changes rarely: test levels, what gets automated, environments, entry and exit rules, who owns what. A **test plan** is short-lived and specific: "how we test release 2.6" or "how we test the new refund feature". It names scope, dates, people, risks and the exact exit criteria for that piece of work.

```
          TEST STRATEGY (product-wide, changes yearly)
          - test levels and who owns them
          - automation approach and tools
          - environments and test data
          - quality gates in CI
          - metrics we watch
                     |
     +---------------+----------------+
     |               |                |
 TEST PLAN       TEST PLAN        TEST PLAN
 Release 2.6     Refund feature   Payment provider migration
 (weeks)         (one sprint)     (one quarter)
```

Under ISTQB terms the strategy is often split into an organisation-level *test policy* and a *test approach* per project. Most teams just call it "the strategy". Do not get stuck on the vocabulary in an interview: show you know one is stable and the other is per-piece-of-work.

### Filled example: test strategy for ShopLite (fictional)

ShopLite is a made-up online shop: a React web app, a mobile web view, a `checkout-api` (Node), a `catalogue-api`, a Postgres database and a third-party payment provider used in sandbox mode for tests. Two squads of six developers, two QA engineers, one PM per squad, releases every two weeks behind feature flags.

| Section | ShopLite strategy |
|---|---|
| **Quality goals** | No customer can be charged wrongly. Checkout works on the last two versions of Chrome, Safari and Firefox and on mobile Safari. A new feature can go live in one sprint without a separate "test phase". |
| **Top risks** | Payment and refund (money), promo code rules (many combinations), login and session (security), search relevance (revenue, but low harm per bug). |
| **Test levels and owners** | Unit tests: developers, in the same PR. API and contract tests for `checkout-api` and `catalogue-api`: developers write, QA reviews coverage of edge cases. UI end-to-end (Playwright): QA owns the framework, both write tests. Exploratory testing: QA leads, PM and devs join on "bug bash" days. |
| **What we automate** | Business rules at API level (prices, discounts, stock). A thin UI layer: about a dozen critical journeys (browse, add to cart, checkout, refund, login). Accessibility smoke with axe on key pages. |
| **What we do not automate** | One-off migrations, visual polish, new UI still changing every day, anything checked once a year. |
| **Environments** | Per-PR preview environment with seeded data; shared staging that mirrors prod config; prod with synthetic checks. Payment provider in sandbox everywhere except prod. |
| **Test data** | Seed script creates users, products and promo codes per run. Tests create their own orders; no test depends on another test's data. |
| **CI gates** | PR: lint, unit, API, contract, Playwright smoke (`@smoke`) must pass. Main: full regression nightly and before release. Flaky tests are quarantined within one working day with an owner and a ticket. |
| **Entry / exit for a release** | Entry: feature flag off by default, ACs written as examples, PR checks green. Exit: no open critical or major bugs without a written waiver, smoke green on staging, rollback path checked, dashboards and alerts exist for new endpoints. |
| **Metrics we watch** | Escaped bugs by severity per release, time to detect and fix them, flaky rate of the suite, PR pipeline time. Coverage is a hint, not a target. |
| **Production** | Synthetic checks every few minutes on login, search and a sandbox checkout. Canary release for `checkout-api`. Each escaped critical bug gets a blameless review within a week. |
| **Review** | The two QA engineers and the tech leads review this document every quarter. |

### Filled example: test plan for one release item

| Section | ShopLite plan: "Refund to original card" (sprint 14) |
|---|---|
| Scope in | Full and partial refunds from the order page; refund email; refund in admin panel. |
| Scope out | Refunds to gift cards (next sprint); refunds older than 180 days (blocked by policy). |
| Risks | Double refund on double-click; partial refund larger than order total; refund on an order that used a promo code; provider timeout. |
| Approach | API tests for amount rules and idempotency (same request twice = one refund). Two Playwright journeys. One exploratory session (60 min charter: "refund under bad network and double clicks"). |
| Environments | PR preview + staging with provider sandbox. |
| Exit criteria | All the above pass; no open major bugs; finance stakeholder has seen the refund email; alert on refund error rate exists. |
| People | QA: one engineer. Dev pair writes API tests. PM signs off the email wording. |
| Dates | Test ready by day 7 of the sprint; flag turned on for 5% of users on day 10. |

**Why it matters on a real team.** Without a strategy, every feature restarts the same arguments: "should we automate this?", "who tests the API?", "is staging good enough?". Without a plan, nobody knows when testing is "done", so it ends when the deadline arrives.

**Common misconceptions.**
- "A strategy is a 40-page document." A good one fits on two pages and people actually read it.
- "The plan lists every test case." It lists scope, risks, approach and exit criteria. Test cases live in the test code or test management tool.
- "Strategy is QA's document." It must be agreed with developers and the PM, or it is a wish list.

**What a senior answer adds.** They tie each part of the strategy to a risk or a goal, they say how often it is reviewed, and they mention what the team deliberately does *not* do and why.

---

## 2. Risk-based prioritisation `[0-2]` to `[2-4]`

**The idea.** You never have time to test everything. Risk-based testing spends effort where failure is most likely *and* most harmful.

```
risk score = likelihood (1-5) x impact (1-5)

               impact ->
             1    2    3    4    5
likelihood 5 .    .    M    H    H
   |       4 .    M    H    H    H
   v       3 .    M    M    H    H
           2 .    .    M    M    M
           1 .    .    .    .    M

H (12-25): automate + deep exploratory every release
M (6-11):  automate happy path + key negatives
. (1-5):   smoke or sample only
```

**Likelihood** goes up with: new or changed code, complex logic, many integrations, a history of bugs, a new developer or team, unclear requirements. **Impact** goes up with: money, security, legal or privacy, data loss, number of users affected, no workaround.

The thresholds above are a team's choice, not a standard. Lab 2 in [labs.md](labs.md) runs a small script that scores a risk list.

**Why it matters on a real team.** It gives you a defensible answer when a PM asks "why did you spend two days on promo codes and ten minutes on the wishlist?" It also makes the risk you *did not* cover visible, which is what stakeholders need.

**Common misconceptions.**
- "Low risk means untested." It means lighter testing, and the decision is written down.
- "The QA engineer scores risk alone." Developers know where code is fragile; PMs and support know what hurts users. Score it together, in 15 minutes.
- "The scores are precise." They are a conversation tool. Two people arguing 3 vs 4 is the useful part.

**What a senior answer adds.** They feed real data into likelihood (bug history by component, code churn from `git log`, incidents), revisit the scores when the code changes, and report "residual risk": what is still untested and what could happen.

---

## 3. Quality metrics that help vs harm `[2-4]` to `[4-5]`

**The idea.** A metric is useful when it changes a decision. It is harmful when people start optimising the number instead of the outcome (Goodhart's law, usually paraphrased as "when a measure becomes a target, it ceases to be a good measure").

| Metric | How it is computed | Helps when | Harms when |
|---|---|---|---|
| **Escaped defects** | Bugs found in production per release, split by severity | Tracked as a trend and each one is reviewed for "which layer could have caught it?" | Used to blame the QA engineer for each one, so people stop reporting or re-label bugs |
| **Defect removal efficiency (DRE)** | Bugs found before release / all bugs found (before + after release) x 100 | Compared over several releases for the same product | Compared across teams, or gamed by logging many trivial bugs before release |
| **Flaky rate** | Tests that failed then passed on retry / tests executed, over a window | Drives a quarantine and fix process | Hidden by turning up retries until it reads zero |
| **Lead time for changes** | Time from commit to running in production (a DORA metric) | Shows testing as part of flow, not a separate phase | Reduced by skipping checks |
| **Change failure rate** | Share of deployments that cause a failure needing a fix or rollback (DORA) | Balances speed metrics | Lowered by redefining "failure" |
| **Mean time to detect / restore** | How fast a production problem is noticed and fixed | Shows value of monitoring and synthetic checks | Averages hide the one six-hour outage |
| **Code coverage** | Lines or branches run by tests | Finding untested *risky* code | Made a target: tests that execute code but assert nothing |
| **Test case count / bugs found per tester** | Counts | Almost never | Rewards splitting tests and filing duplicates |
| **Pass rate** | Passed / executed | Seen together with what was not run | Reported as "98% pass" while the 2% is checkout |

DORA (DevOps Research and Assessment) publishes its key delivery metrics at [dora.dev](https://dora.dev/guides/dora-metrics-four-keys/). The exact set and names have been revised over the years, so check the site rather than quoting from memory.

**Why it matters on a real team.** Leaders ask "is quality getting better?". If you have no numbers, the answer becomes opinion. If you have the wrong numbers, you get the wrong behaviour.

**Common misconceptions.**
- "80% coverage means well tested." Coverage says code ran, not that the result was checked. See [Martin Fowler on test coverage](https://martinfowler.com/bliki/TestCoverage.html).
- "Zero escaped bugs is the goal." Zero usually means slow releases or bugs nobody reports. The goal is fewer *harmful* escapes and fast recovery.
- "More bugs found means QA is doing well." It may mean developers are not testing.

**What a senior answer adds.** They pair metrics so one cannot be gamed alone (speed + change failure rate; DRE + escaped critical count), they show trends, not single numbers, and they retire metrics nobody acts on.

---

## 4. Shift-left practices `[0-2]` to `[2-4]`

**The idea.** "Shift left" means finding problems earlier in the timeline, when they are cheaper to fix: in the requirement, the design or the developer's own tests, not in a test phase at the end.

```
idea -> refinement -> design -> code + PR -> merge -> staging -> prod
  ^         ^            ^          ^
  |         |            |          +-- dev tests, PR checks, pair testing
  |         |            +-- testability review: logs, IDs, test hooks, flags
  |         +-- three amigos, examples, testable acceptance criteria
  +-- "what could go wrong?" in the first conversation
```

Key practices:

- **Three amigos.** A short meeting before work starts with a business person (PM or BA), a developer and a tester. They walk through the story with concrete examples and agree on acceptance criteria. The tester's job is to ask "what if?": empty cart, expired code, two tabs, slow network.
- **Testable acceptance criteria.** An AC is testable if two people would agree whether it passed. "Checkout should be fast" is not testable. "Given a cart with 3 items, when I press Pay, then the confirmation page shows within 3 seconds on staging" is. The Given/When/Then shape is from BDD (behaviour-driven development), but you can use it without Cucumber.
- **Developer testing.** Developers write unit and API tests in the same PR. QA reviews tests the way developers review code, and coaches on edge cases.
- **Testability.** Stable `data-testid` attributes, test-only seed endpoints in non-prod, feature flags, good logs. Ask for these in design, not after the UI ships.

**Why it matters on a real team.** A bug found in refinement costs a sentence. The same bug found in production costs a fix, a deploy, support time and sometimes refunds.

**Common misconceptions.**
- "Shift left means developers do all the testing and QA disappears." QA moves earlier and becomes a coach and risk analyst; exploratory and end-to-end testing still happen.
- "Three amigos is a long meeting." 15 to 30 minutes per story is normal.
- "Shift right is the opposite." Shift right (testing in production with monitoring, canaries and flags) complements shift left. You need both.

**What a senior answer adds.** They describe how they made it happen: added an "examples" section to the story template, got one team to try three amigos for two sprints, then showed fewer bugs reopened or fewer stories stuck in test.

---

## 5. QA in Agile/Scrum and in teams without QA `[2-4]`

**The idea.** In Scrum (see the [Scrum Guide](https://scrumguides.org/scrum-guide.html)) there is no "tester" role: the developers as a whole own a "Done" increment each sprint. Testing is part of Done, not a later phase. A QA engineer in Scrum is one of the developers who specialises in testing.

```
Waterfall-ish (testing as a phase):
  [ build build build ] -> [ test test ] -> release      (bugs found late)

Agile (testing inside every story):
  story A: [refine|build+test|done]
  story B:      [refine|build+test|done]
  story C:           [refine|build+test|done]   -> release any time
```

Where the QA engineer adds value in a sprint:

| Ceremony | QA contribution |
|---|---|
| Refinement | Examples, edge cases, "how will we test this?", testability asks |
| Planning | Test effort counted inside each story's estimate, not as a separate story |
| Daily | Flags stories that will be "dev done" but not testable in time |
| Review | Demonstrates with real data, shows risk still open |
| Retro | Brings data: escaped bugs, flaky tests, time stories sat waiting for test |

**Teams without QA.** Many teams have no dedicated tester. Quality then depends on: a clear Definition of Done that includes tests, developers testing each other's stories ("buddy testing"), automated gates in CI, and a QA engineer (if any) acting as a coach across several teams. The [Agile Testing Quadrants](https://lisacrispin.com/2011/11/08/using-the-agile-testing-quadrants/) help such teams see which kinds of testing they skip.

**Why it matters on a real team.** The classic failure is "mini-waterfall inside a sprint": devs code for 8 days, QA gets everything on day 9. Stories carry over and testing is blamed.

**Common misconceptions.**
- "Agile means no documentation." It means just enough: ACs, a test charter, the automated tests themselves.
- "QA should only test after dev says done." Pairing on a story while it is built finds bugs earlier.
- "A team without QA cannot have good quality." Plenty do, with strong developer testing and good monitoring.

**What a senior answer adds.** They talk about limiting work in progress so stories finish one by one, and about measuring "time waiting for test" to show the bottleneck is flow, not tester speed.

---

## 6. Test automation strategy, ROI and what not to automate `[2-4]` to `[4-5]`

**The idea.** Automation is a product you build and maintain. Decide what to automate by value (risk covered, feedback speed, runs per month) against cost (build, maintenance, triage time, CI minutes).

```
          /\        few UI end-to-end: critical journeys only
         /  \
        /----\      more API / contract / integration tests
       /      \
      /--------\    many unit tests, fast, written by devs
     /__________\
```

This is the [test pyramid](https://martinfowler.com/articles/practical-test-pyramid.html). It is a guide for *where* to put a check: push each check to the lowest level that can catch the bug. Some teams draw a "trophy" or "honeycomb" with more integration tests; the shared point is that slow UI tests should be few.

**A simple ROI view** (all numbers are your team's estimates; see Lab 5):

```
monthly saving  = manual hours per run x runs per month
monthly cost    = maintenance hours + failure triage hours
break-even      = build hours / (monthly saving - monthly cost)
```

Time saved is not the only return. Faster feedback on every PR, consistent checks at 2 a.m., and confidence to refactor are often worth more. Say so when you present ROI.

**What not to automate:**
- Features still being redesigned every week.
- Checks you will run once or twice (a data migration, a one-time import). Script it if useful, then throw it away.
- Things humans judge better: visual polish, "does this copy make sense", usability.
- Flows that need a real third party you cannot control (real card payments, real SMS) unless you have a sandbox or stub.
- Exploratory testing itself. Automation checks what you already know; exploration finds what you did not.
- The same rule at three levels. If the API test covers 40 promo code combinations, the UI test needs one.

**Why it matters on a real team.** Teams that automate "everything manual testers did" end up with slow, flaky UI suites nobody trusts. Teams that automate nothing ship slowly.

**Common misconceptions.**
- "100% automation is the goal." The goal is fast, trusted feedback on the risks that matter.
- "Automation finds lots of new bugs." Mostly it catches regressions. New bugs are found by people.
- "Record-and-playback tools remove maintenance." Maintenance moves; it does not disappear.

**What a senior answer adds.** They describe an automation roadmap (what first, why), who owns test code, how flaky tests are handled, and how they will know the suite is helping (time to feedback, regressions caught before merge, trust measured by how often failures are ignored).

---

## 7. Managing regression suites `[2-4]`

**The idea.** A regression suite grows every sprint. Without pruning it becomes slow, flaky and full of duplicates. Manage it like a garden.

Practices:
- **Tag by purpose.** `@smoke` (minutes, every PR), `@regression` (full, nightly or pre-release), `@slow`, `@quarantine`. Playwright supports `--grep` and tag annotations ([docs](https://playwright.dev/docs/test-annotations)).
- **Run what is relevant.** Smoke on every PR; impacted tests by changed area where you can map it (Playwright has `--only-changed` for changed test files and their imports; check your version); the full suite on a schedule.
- **Shard and parallelise** before you delete coverage for speed (`--shard=1/4`).
- **Prune.** Every quarter look for tests that never failed, tests that duplicate an API test, and tests for retired features. Never failing is not proof of useless, but it is a reason to ask.
- **Quarantine with rules.** A flaky test leaves the blocking gate within a day, gets an owner and a ticket, and is fixed or deleted within a set time. Otherwise quarantine becomes a graveyard.
- **Own it.** Each test file has an owning team.

**Why it matters on a real team.** A 3-hour suite gets run less often, so bugs are found later, so the suite is blamed. Fast and trusted beats big.

**Common misconceptions.**
- "Deleting a test lowers quality." Deleting a duplicate or dead test raises signal.
- "Retries fix flakiness." Retries hide it. Use them to keep CI moving, but track flaky results (Playwright marks them `flaky` in reports; `--fail-on-flaky-tests` can make them block).

**What a senior answer adds.** They track suite health as data: duration, flaky rate, failures ignored, and report it like a product owner reports their backlog.

---

## 8. Release readiness and go/no-go `[2-4]` to `[4-5]`

**The idea.** A release decision weighs evidence against risk. QA provides the evidence and a recommendation. The decision usually belongs to the product owner or release manager, not to QA alone.

```
evidence                         decision          if GO
--------                         --------          -----
open bugs by severity     \                        flag on for a few users first
test results + coverage    \                       watch dashboards
untested risk areas         >--> GO / NO-GO /  --> rollback ready
rollback tested            /     GO WITH RISK     owner on call
monitoring + alerts ready /
```

A readiness checklist that works:
- No open critical bugs; majors have a written waiver with owner and fix date.
- Smoke and regression green on the release candidate in staging.
- Known untested areas listed, with why.
- Rollback or flag-off path tried at least once.
- Dashboards and alerts exist for new endpoints and jobs.
- Support and on-call know what changed.

Lab 6 turns this into a script that prints GO or NO-GO with reasons.

**Why it matters on a real team.** If QA says "not ready" with no evidence, they become a blocker. If QA says "ready" with no evidence, they become the scapegoat. Evidence plus clear residual risk protects everyone.

**Common misconceptions.**
- "QA signs off quality." QA reports risk; the business accepts it.
- "No-go means failure." A no-go based on evidence is the process working.
- "Exit criteria are fixed." They should be agreed up front and changed only on purpose, in writing.

**What a senior answer adds.** "Go with known risk" as an option: ship behind a flag to 5% of users, with monitoring and a rollback owner, rather than a binary yes/no.

---

## 9. Production monitoring and synthetic checks `[2-4]`

**The idea.** Some bugs only show in production: real data, real traffic, real third parties. Testing does not stop at release. **Synthetic checks** are small scripted journeys (often Playwright or API tests) that run every few minutes against production and alert when they fail. **Real user monitoring** and error tracking show what actual users hit.

```
 scheduler (CI cron / monitoring tool)
       |
       v  every N minutes
 synthetic check: login -> search -> add to cart (test account, no real payment)
       |
   pass? ---- yes ----> record duration
       |
       no
       v
   alert on-call  ->  dashboard + logs + traces  ->  incident
```

Good synthetic checks: use a dedicated test account, are read-only or clean up after themselves, never make real purchases, avoid triggering fraud or rate limits, and alert only after a confirmed failure (for example two runs in a row) to limit noise.

A **canary release** sends a small share of traffic to the new version and compares errors and latency to the old one before rolling out further ([Google SRE workbook](https://sre.google/workbook/canarying-releases/)). **Feature flags** let you turn a feature off without a deploy ([Martin Fowler on feature toggles](https://martinfowler.com/articles/feature-toggles.html)).

**Why it matters on a real team.** Mean time to detect often matters more than whether a bug escaped. A bug caught by a synthetic check in five minutes affects a few users; the same bug reported by customers the next morning affects many.

**Common misconceptions.**
- "Testing in production means not testing before." It is an extra safety net, not a replacement.
- "Copy the whole regression suite into prod." Keep it to a few critical, safe journeys.

**What a senior answer adds.** They connect checks to service-level objectives (what "working" means to users) and make sure every alert has an owner and a runbook.

---

## 10. Incident and escaped-bug retros `[2-4]` to `[4-5]`

**The idea.** When a bug reaches production, hold a short **blameless** review: what happened, why it was not caught, and what will change. Blameless means you look for system causes, not a person to blame, because blame makes people hide information ([Google SRE book: postmortem culture](https://sre.google/sre-book/postmortem-culture/)).

A simple escaped-bug template:

```
Title:         Promo code applied twice on refresh
Severity:      Major. Impact: customers got double discount (count from order data).
Detected by:   Support ticket / alert / synthetic check
Timeline:      introduced (PR, date) -> released -> detected -> fixed -> verified
Why it escaped (ask "why" until you hit a process or system cause):
  1. No test for page refresh during checkout.
  2. AC did not mention refresh or back button.
  3. Our three amigos checklist has no "state and navigation" prompt.
Which layer should have caught it cheapest?  unit / API / UI / review / refinement
Actions (each with owner and date):
  - API test: applying the same code twice is idempotent       (dev, sprint 15)
  - Add "refresh/back/double-click" to refinement checklist   (QA, this week)
Follow-up check: action done? similar bugs in next 3 releases?
```

**Why it matters on a real team.** Without retros, the same class of bug escapes again. With blame, people stop raising problems.

**Common misconceptions.**
- "The fix is always 'add an E2E test'." Often the cheapest catch is a unit test, an AC, or a code review prompt.
- "Retros are only for big outages." A 20-minute review of each escaped major bug pays off.

**What a senior answer adds.** They group escaped bugs by root cause category over a quarter and fix the top category, rather than reacting to each bug alone.

---

## 11. Building a QA function, hiring and mentoring `[4-5]`

**The idea.** Building a QA function means deciding the model, not only hiring testers.

| Model | How it works | Works well when | Risk |
|---|---|---|---|
| Embedded QA | One QA engineer inside each product team | Teams are stable and product is complex | QA becomes the team's "tester of last resort" |
| Central QA team | Separate team receives builds to test | Regulated releases, hardware | Hand-offs, slow feedback, "throw it over the wall" |
| Enabling / platform QA | A small group builds frameworks, CI gates, coaching; teams test their own work | Many teams, strong developers | Coaching gets ignored without leadership support |
| Hybrid | Embedded QA plus a small enabling group | Medium to large orgs | Needs clear ownership of the shared framework |

A first 90 days for a new QA lead might be: listen and map (where do bugs come from, what slows releases), fix one visible pain (for example the flaky PR gate), write the two-page strategy with the teams, then hire or coach to fill the gaps.

**Hiring.** Test what the job needs: a short exploratory exercise on a practice site, a code review of a flawed test, a debugging conversation about a failing CI run, and a "how would you test X?" design question. Avoid trivia. Use the same questions and a written scorecard for every candidate so decisions are fair and comparable.

**Mentoring.** Pair on real work, review test code with explanations, give juniors ownership of one area, and let them present a bug analysis or a test design to the team. Grow them from "writes tests" to "decides what to test".

**Why it matters on a real team.** The wrong model can make quality worse: a central QA team can teach developers that testing is someone else's job.

**Common misconceptions.**
- "More testers = more quality." More testers at the end of the pipe can mean more waiting and less developer ownership.
- "A QA lead's job is to test the most." It is to make testing effective for everyone.

**What a senior answer adds.** They choose a model with trade-offs for the specific org, say how they would measure if it works, and plan how the model changes as the company grows.

---

## 12. Influencing developers and PMs; communicating risk `[4-5]`

**The idea.** QA rarely has authority over what ships. Influence comes from credibility (you were right before), evidence (data, reproductions) and framing (talk about the other person's goals).

- **With developers:** make their life easier first: fast, reliable tests, clear bug reports with steps, logs and a suspected cause. Pair, do not police. Offer to write the first test for a tricky area with them.
- **With PMs:** talk in user and business impact, not test counts. "If promo codes stack, a customer can get 70% off. We have not tested stacking with gift cards" lands better than "12 test cases are blocked".
- **With leaders:** short, regular, honest status. Bad news early.

**A risk statement that works:**

```
What:      Refund flow not tested against the provider's timeout behaviour.
Impact:    A timeout could refund twice. Money loss and finance clean-up.
Likelihood: Medium. Provider sandbox cannot simulate timeouts.
Options:   1) Ship behind flag to staff only, test with a stub (2 days)
           2) Ship now, add alert on duplicate refunds, fix forward
           3) Delay release by one sprint
Recommendation: Option 1.
Decision needed from: PM, by Thursday.
```

A simple traffic-light status (green / amber / red) per risk area is easy for stakeholders to read, as long as each colour links to evidence.

**Why it matters on a real team.** The best test results are useless if nobody acts on them. Many escaped bugs were known to someone who could not get heard.

**Common misconceptions.**
- "Saying no is QA's power." Repeated "no" without options makes people route around you.
- "Stakeholders want detail." They want the decision, the options and the impact. Keep the detail one click away.

**What a senior answer adds.** They give options with costs, recommend one, name who decides, and later follow up on whether the risk happened, which builds credibility for the next decision.

---

Next: [troubleshooting.md](troubleshooting.md) for team problems, [interview-qa.md](interview-qa.md) to practise answers, [labs.md](labs.md) to run the scripts.
