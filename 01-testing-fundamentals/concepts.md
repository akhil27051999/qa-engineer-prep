# Testing fundamentals: concepts

> How testing works and why: life cycles, levels, types, the pyramid debate, test design techniques with worked examples, coverage, reviews, oracles and quadrants. Targets `[0-2]` most, with the senior angle called out in every section.

Interviewers at every level start here. A junior is asked to define the terms. A senior is asked when the terms stop being useful. Each section below gives you both.

Terms follow the ISTQB Foundation Level syllabus v4.0 where ISTQB defines them. Where the industry uses a word differently (for example "sanity testing"), the section says so.

---

## 1. What testing is: errors, defects, failures and the seven principles

**The idea.** Testing is the activity of finding information about quality so that people can make decisions. It includes running the software (dynamic testing) and examining work products without running them (static testing, such as reviewing a requirement).

ISTQB separates three words that people often mix up:

```
 human makes an ERROR (mistake)
          |
          v
 work product contains a DEFECT (fault, bug)   <- found by reviews and static analysis
          |
          v   (only if the defective code runs under the right conditions)
 system shows a FAILURE                        <- found by dynamic testing
```

Not every defect causes a failure. A wrong branch that never runs in production is a defect with no failure. A failure can also come from the environment (a full disk, a bad config) with no code defect at all.

Testing is not debugging. Testing finds failures and defects. Debugging finds the cause and fixes it. Testers often help by isolating the cause, but the fix belongs to the developer.

Quality assurance (QA) is about the process: preventing defects by improving how the team works. Quality control (QC) is about the product: checking a build. Testing is a form of quality control. In job titles the two are blurred, so "QA engineer" usually means a person who does both.

**The seven testing principles (ISTQB v4.0):**

| # | Principle | What it means in practice |
|---|---|---|
| 1 | Testing shows the presence, not the absence, of defects | Ten green test runs never prove the code is correct. Say "no known defects in the areas tested". |
| 2 | Exhaustive testing is impossible | A form with five fields of 100 values each has 10^10 combinations. You choose with techniques and risk. |
| 3 | Early testing saves time and money | A wrong requirement caught in review costs a conversation. The same error found in production costs a hotfix, a release and support time. |
| 4 | Defects cluster together | A small number of modules usually hold most of the defects. Track where bugs come from and test there harder. |
| 5 | Tests wear out | Running the same tests again finds fewer new defects. Older syllabi called this the "pesticide paradox". Change data, add new tests, explore. |
| 6 | Testing is context dependent | A banking ledger, a game and a marketing page need different testing. There is no one right process. |
| 7 | Absence-of-defects fallacy | Software with no known bugs can still be useless if it solves the wrong problem. That is why validation matters. |

**Why it matters on a real team.** The defect/failure split tells you which activity finds what. Code review and static analysis find defects before they fail. Automated tests find failures. Monitoring finds failures that only production conditions trigger. A team that only does one of these has a blind spot.

**Common misconceptions.**
- "Testing proves the software works." It cannot. It reduces uncertainty.
- "QA owns quality." Quality is built by the whole team. A tester owns the information about quality.
- "The pesticide paradox means old regression tests are useless." No. Old tests still guard against regressions. They just stop finding *new* defects.

**What a senior answer adds.** A senior ties principle 4 (clustering) and principle 5 (wear-out) to data: defect counts per module from the tracker, escaped defects per release, and a plan to rotate exploratory focus. They also say the honest version of principle 1 to stakeholders: "Here is what we tested, what we did not, and the risk left over."

---

## 2. SDLC vs STLC

**The idea.** The **SDLC** (software development life cycle) is the whole path from idea to retired product: requirements, design, build, test, release, operate. The **STLC** (software testing life cycle) is the testing work that runs inside it.

The STLC phases you will hear in interviews (an industry convention, not an ISTQB term):

```
Requirement   ->  Test       ->  Test case     ->  Environment  ->  Test        ->  Test cycle
analysis          planning       development       setup            execution       closure
(what to test)    (how, who,     (cases, data,     (builds, data,   (run, log,      (report,
                   when, risk)    automation)       access)          retest)         lessons)
```

ISTQB v4.0 describes the same work as a test process with seven activity groups: test planning, test monitoring and control, test analysis (what to test), test design (how to test), test implementation (get ready: data, environment, scripts), test execution, and test completion. They overlap and repeat. They are not strict phases.

How it maps to delivery models:

| Model | Where testing sits |
|---|---|
| Waterfall | A separate phase after build. Late feedback, expensive fixes. |
| V-model | Each development level has a matching test level planned at the same time (requirements pair with acceptance tests, design pairs with integration tests, code pairs with unit tests). |
| Agile / Scrum | Testing happens inside every sprint. The STLC runs per story, in small loops. |
| Continuous delivery | Most checks are automated in the pipeline. Humans explore and judge risk. |

**Why it matters on a real team.** In an Agile team nobody hands you a test plan document. You still do every STLC activity, just per story and in hours instead of weeks. Knowing the activities stops you skipping one, for example closing a story without checking that test data and environment were ready.

**Common misconceptions.**
- "STLC starts after coding." Requirement analysis and planning start as soon as the story exists.
- "Agile has no test planning." It has less paper, not less thinking. Planning is the conversation in refinement.
- "STLC is an ISTQB standard." The six-phase STLC is common in training courses. ISTQB uses the test process instead.

**What a senior answer adds.** A senior describes how the activities change with delivery speed: with daily deploys, "test cycle closure" becomes a dashboard and a short retro, and "environment setup" becomes ephemeral preview environments built by the pipeline.

---

## 3. Verification vs validation

**The idea.**

- **Verification:** "Are we building the product right?" Does the work product meet its specification? Examples: reviewing code against a design, running a test that checks a stated rule.
- **Validation:** "Are we building the right product?" Does it meet the user's real need in its real use? Examples: user acceptance testing, usability sessions, beta feedback.

These phrasings come from Barry Boehm. ISTQB defines both as confirmation with objective evidence: verification against specified requirements, validation against the requirements for a specific intended use.

Worked example. The spec says "Password must be at least 8 characters." A test that rejects a 7-character password verifies the spec. A usability session where users keep failing because the error message only appears after submit is validation: the product meets the spec but not the need.

**Why it matters on a real team.** Most automated tests are verification. If a team only verifies, it ships exactly what was written down, even when what was written down is wrong. Validation activities (demos, UAT, exploratory sessions with a user's eye, production analytics) catch the gap.

**Common misconceptions.**
- "Verification is static and validation is dynamic." Not quite. You can verify with dynamic tests and validate with a static walkthrough of a prototype.
- "Validation is the customer's job." Testers bring a user's view into every sprint.

**What a senior answer adds.** A senior links validation to measurable outcomes after release: feature adoption, support tickets, task completion rates. They argue for a cheap validation step (a prototype review) before expensive verification (a full automated suite) on uncertain features.

---

## 4. Test levels

**The idea.** A test level is a group of test activities organised around one stage of the system. ISTQB v4.0 lists five:

| Level | Test object | Typical owner | Example on ShopLite |
|---|---|---|---|
| Component (unit) testing | One function, class or module, in isolation | Developers | `shippingFeeCents(2001)` returns 950 |
| Component integration testing | Interfaces between components | Developers | Cart service calls pricing module with the right fields |
| System testing | The whole system against its requirements, functional and non-functional | Testers | Place an order end to end in a test environment |
| System integration testing | Interfaces to other systems and services | Testers, with partner teams | Order flows to the payment provider sandbox and the warehouse API |
| Acceptance testing | Readiness for use and deployment | Business users, product owners, operations | UAT; operational acceptance (backup, restore, monitoring); contractual and regulatory acceptance; alpha and beta testing |

```
   Acceptance        "Does it meet the need?"           few, slow, business-facing
   System + SIT      "Does the whole thing work?"
   Integration       "Do the parts talk correctly?"
   Component         "Does this unit do its job?"       many, fast, code-facing
```

**Why it matters on a real team.** Each level finds a different class of defect. A unit test will never find that two services disagree on a date format. A UAT session will never cheaply pin down an off-by-one in a loop. Mapping a bug to the lowest level that could have caught it tells you where to add the regression test.

**Common misconceptions.**
- "Integration testing means testing with real external systems." Component integration often uses fakes or contract tests. System integration is where real (or sandbox) partners appear.
- "Levels are done in order." In Agile they overlap. A story can have unit, API and UI tests written in the same day.
- "UAT is a re-run of system tests by business users." UAT asks a different question: can the user do their job with this?

**What a senior answer adds.** A senior defines levels by *scope and ownership* in their own architecture, not by the textbook. For microservices that might be: unit, service-level (one service with fakes), contract (consumer-driven), and a thin end-to-end layer. They also make the escape analysis a habit: "this production bug should have been caught at the contract level, so we added a contract test there."

---

## 5. Test types

**The idea.** A test type is defined by *what quality you check*, not by the level. Any type can appear at any level.

| Type | Question it answers | Example |
|---|---|---|
| Functional | Does it do what it should? | Applying coupon `SAVE15` takes 15% off |
| Non-functional | How well does it do it? (performance, security, usability, accessibility, reliability, compatibility) | Checkout responds in under the agreed time at expected load |
| Black-box | Based on the specification, not the code | Partition and boundary tests from the shipping rules |
| White-box | Based on the internal structure | Tests that drive every branch of the pricing function |
| Confirmation testing (retesting) | Is this specific defect fixed? | Re-run the failing steps from bug report BUG-142 |
| Regression testing | Did the change break something that used to work? | Re-run the cart and checkout suite after a pricing change |
| Smoke testing | Is the build stable enough to test further? | Login, open product page, add to cart. Takes minutes. |
| Sanity testing | Is this changed area rational enough to test in depth? | After a coupon fix, quickly try a few coupons before the full suite |

On **smoke vs sanity**: ISTQB defines a smoke test as a set of tests covering the main functions, run to decide whether further testing is worthwhile, and its glossary does not give sanity testing a separate meaning. In industry, many teams use "smoke" for a broad, shallow check of the whole build and "sanity" for a narrow, quick check of one changed area. In an interview, give both readings and say which one your team used.

**Why it matters on a real team.** Pipelines are built from test types: a smoke stage gates deployment to a test environment, a regression stage gates release, non-functional checks run on a schedule. Confusing retesting with regression testing leads to "we verified the fix" while three other flows broke.

**Common misconceptions.**
- "Regression testing means re-running everything." It means re-running what is at risk from the change. Full runs are one option, not the definition.
- "Non-functional testing is the performance team's job." Accessibility, compatibility and basic security checks belong in every tester's toolkit.
- "Smoke tests are manual." Most teams automate them as the first CI gate.

**What a senior answer adds.** A senior designs the regression *selection* strategy: tag tests by feature and risk, run a fast smoke on every commit, impacted suites on merge, the full suite nightly, and explains the cost and the gaps of each tier.

---

## 6. The test pyramid and its critics

**The idea.** Mike Cohn's test automation pyramid (from *Succeeding with Agile*, 2009) says: write many fast, cheap tests at the bottom and few slow, expensive tests at the top.

```
            /\
           /UI\          few: slow, brittle, high confidence per test
          /----\
         /Service\       some: API and integration tests
        /--------\
       /   Unit   \      many: fast, isolated, cheap to run and debug
      /------------\
```

The anti-pattern is the **ice-cream cone**: mostly manual and UI tests, few unit tests. Suites shaped like that are slow and flaky and give late feedback.

Critics argue that the pyramid's layers are the wrong thing to optimise:

| Model | Who | Main claim |
|---|---|---|
| Testing trophy | Kent C. Dodds | Static analysis at the base, a thin unit layer, **integration tests as the biggest layer**, a few end-to-end tests. Integration tests give the best confidence per cost for front-end apps. |
| Testing honeycomb | Spotify engineering (2018) | For microservices: mostly **integration tests** of each service through its API, few "implementation detail" tests, very few "integrated" tests that span many services. |
| "Test shapes don't matter" | Martin Fowler's site (2021, "On the Diverse And Fantastical Shapes of Testing") | The arguments are mostly about what people mean by "unit" and "integration". Focus on fast, reliable, meaningful tests. |

**Why it matters on a real team.** The shape is a budget. End-to-end tests cost the most to write, run and debug, and they flake the most. If your suite takes an hour and fails randomly, the fix is usually to push checks down a level, for example testing coupon maths through the API rather than the UI.

**Common misconceptions.**
- "The pyramid prescribes exact ratios." It never did. Ratios like 70/20/10 are folklore.
- "The trophy says unit tests are bad." It says unit tests that mock everything give less confidence than tests that exercise real collaborations.
- "More end-to-end tests means more confidence." Past a point, more flaky tests means less trust in the suite.

**What a senior answer adds.** A senior picks the shape from the architecture and the failure history. A UI-heavy single-page app may need a trophy. A set of services with clear APIs may want a honeycomb plus consumer-driven contract tests. They measure it: run time per stage, flake rate per layer, and which layer caught each escaped defect.

---

## 7. Black-box, white-box and grey-box testing

**The idea.**

| Approach | Based on | Typical techniques | Who usually does it |
|---|---|---|---|
| Black-box | Behaviour and specification. Internals unknown or ignored. | Equivalence partitioning, boundary values, decision tables, state transitions, use cases | Testers, business users |
| White-box | Internal structure: code, branches, data flow | Statement and branch coverage, condition coverage, path analysis | Developers, SDETs |
| Grey-box | Partial knowledge of internals used to design black-box tests | Reading the DB schema to pick data, checking logs and API calls behind a UI action | SDETs, most automation engineers |

Grey-box example: you know the cart total is calculated by an API, not the browser. So you test rounding rules at the API level and keep one UI test to confirm the number is displayed.

**Why it matters on a real team.** Most automation engineers work grey-box every day: reading the network tab, seeding data through an API, asserting on the database. Black-box thinking keeps tests tied to user value. White-box knowledge keeps them efficient.

**Common misconceptions.**
- "White-box testing is only unit testing." You can measure branch coverage of a whole service while running API tests.
- "Black-box testers do not need technical skills." Good black-box design needs precise reasoning about partitions and states.

**What a senior answer adds.** A senior combines them on purpose: black-box techniques to choose cases, coverage data to find code the black-box design never reached, then a conversation about whether that code is dead, risky or simply untested.

---

## 8. Test design techniques with worked examples

ISTQB v4.0 groups techniques as **black-box** (equivalence partitioning, boundary value analysis, decision table testing, state transition testing), **white-box** (statement and branch testing), **experience-based** (error guessing, exploratory testing, checklist-based testing) and **collaboration-based** (user stories, acceptance criteria, ATDD). Use case testing and pairwise testing were in older Foundation syllabi and now sit in the Advanced Test Analyst syllabus. Interviewers still ask about all of them.

All examples use the made-up shop **ShopLite**. The [labs](labs.md) turn each one into runnable tests.

### 8.1 Equivalence partitioning (EP)

**The idea.** Split inputs (or outputs) into groups the system should treat the same way. Test one value per group. If one value in a group finds a bug, others in the group would probably find the same bug.

**Worked example.** Requirement: "Shipping fee by parcel weight in whole grams: 1–2000 g costs 5.00, 2001–10000 g costs 9.50, 10001–30000 g costs 20.00. Other weights are rejected."

| Partition | Range | Valid? | Representative value | Expected |
|---|---|---|---|---|
| P1 | ≤ 0 | invalid | -5 | reject |
| P2 | 1–2000 | valid | 1000 | 5.00 |
| P3 | 2001–10000 | valid | 5000 | 9.50 |
| P4 | 10001–30000 | valid | 20000 | 20.00 |
| P5 | > 30000 | invalid | 50000 | reject |
| P6 | not a whole number | invalid | 1.5 | reject |
| P7 | not a number | invalid | "abc" / empty | reject |

EP coverage = partitions tested / partitions identified. Seven tests give 100% EP coverage here.

**Why it matters on a real team.** It turns "test the weight field" into a short, defensible list. It also exposes missing requirements: what about 1.5 g? The spec did not say. That question is worth more than the test.

**Common misconceptions.**
- "EP is only for numeric ranges." It works for any input: file types, user roles, currencies, browser types.
- "Test invalid partitions together to save time." Combine valid values freely, but test invalid values one at a time. Otherwise the first error hides the second (this is called defect masking).

**What a senior answer adds.** Partition outputs and hidden inputs too: the fee bands are output partitions, the user's country and membership are inputs the form does not show. A senior asks "what partitions does the *code* actually have?" and checks with a developer.

### 8.2 Boundary value analysis (BVA)

**The idea.** Bugs gather at the edges of partitions, because that is where developers write `<` instead of `<=`. Only works for ordered partitions.

ISTQB v4.0 defines two variants:
- **2-value BVA:** each boundary value and its closest neighbour in the adjacent partition.
- **3-value BVA:** each boundary value and both neighbours.

**Worked example** (same shipping rule, step is 1 g):

```
 invalid |      5.00      |       9.50       |       20.00        | invalid
   ...  0| 1 ....... 2000 | 2001 ..... 10000 | 10001 ...... 30000 |30001 ...
         ^          ^ ^                ^ ^                  ^ ^
```

| Boundary | 2-value tests | 3-value tests |
|---|---|---|
| Lower valid edge (1) | 0, 1 | 0, 1, 2 |
| 2000 / 2001 | 2000, 2001 | 1999, 2000, 2001, 2002 |
| 10000 / 10001 | 10000, 10001 | 9999, 10000, 10001, 10002 |
| Upper valid edge (30000) | 30000, 30001 | 29999, 30000, 30001 |

2-value BVA gives eight tests. In the [mutation lab](labs.md#lab-6-do-your-tests-catch-bugs-hand-rolled-mutation-testing), four middle-of-partition tests catch 1 of 5 seeded bugs, while the boundary suite catches all 5.

**Why it matters on a real team.** Off-by-one errors are among the most common defects in business rules: age limits, free-shipping thresholds, rate limits, date ranges. BVA finds them with very few tests.

**Common misconceptions.**
- "BVA means testing min and max only." It means testing each edge and its neighbour, at every boundary, including the internal ones (2000/2001).
- "The step is always 1." For money it may be 0.01. For dates it may be one day or one second. Ask what precision the system stores.

**What a senior answer adds.** A senior asks where boundaries really are: in the UI validation, the API validation and the database constraint. They are often different, and the mismatch is the bug. They also name hidden boundaries: maximum string length, page size limits, time zone midnight, leap days.

### 8.3 Decision table testing

**The idea.** When the outcome depends on a *combination* of conditions, list every combination in a table and decide the expected action for each. Each column (or row) is a rule. Covering every feasible rule is 100% decision table coverage.

**Worked example.** ShopLite pricing rules:
- R1: Members get 10% off.
- R2: A valid coupon gives 15% off.
- R3: Discounts do not stack. The larger one wins.
- R4: Shipping is free for members, or when the cart total is 100 or more.

Three yes/no conditions give 2³ = 8 rules:

| Rule | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| C1 Member? | Y | Y | Y | Y | N | N | N | N |
| C2 Valid coupon? | Y | Y | N | N | Y | Y | N | N |
| C3 Cart ≥ 100? | Y | N | Y | N | Y | N | Y | N |
| **A1 Discount** | 15% | 15% | 10% | 10% | 15% | 15% | 0% | 0% |
| **A2 Free shipping** | Y | Y | Y | Y | Y | N | Y | N |

**Collapsing.** When a condition does not change the outcome, merge the rules and mark it `–` (don't care). Rules 1 and 2 have identical actions, and so do rules 3 and 4, because members get free shipping whatever the cart total. That gives six rules:

| Rule | 1+2 | 3+4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|
| Member? | Y | Y | N | N | N | N |
| Valid coupon? | Y | N | Y | Y | N | N |
| Cart ≥ 100? | – | – | Y | N | Y | N |
| Discount | 15% | 10% | 15% | 15% | 0% | 0% |
| Free shipping | Y | Y | Y | N | Y | N |

Building the table exposed questions the story never answered: does "cart ≥ 100" mean before or after discount? Can a coupon be valid for a guest? Those go back to the product owner.

**Why it matters on a real team.** Business rules (pricing, eligibility, permissions, feature flags) are where combinatorial bugs live. The table is also a great review artefact: product owners can read it and correct it before any code exists.

**Common misconceptions.**
- "Decision tables are for testers only." They are one of the best ways to write acceptance criteria.
- "Always collapse." Collapse when the cost of a test is high. When tests are cheap unit tests, run all eight. The collapsed form hides the assumption that a condition does not matter, and that assumption can be wrong in the code.

**What a senior answer adds.** A senior watches for infeasible rules (combinations that cannot occur, such as "guest user" and "member discount applied") and for conditions with more than two values, where the table grows fast and pairwise or classification trees become better tools.

### 8.4 State transition testing

**The idea.** When behaviour depends on history (what happened before), model the system as states, events and transitions. Then test the transitions.

**Worked example.** ShopLite order life cycle:

```
             pay               ship              deliver
  [Created] ------> [Paid] ----------> [Shipped] ----------> [Delivered]
      |                |
      | cancel         | cancel (refund)
      v                v
  [Cancelled] <--------+
```

State table (rows are states, columns are events, `–` means the event is invalid in that state):

| State \ Event | pay | ship | deliver | cancel |
|---|---|---|---|---|
| Created | Paid | – | – | Cancelled |
| Paid | – | Shipped | – | Cancelled |
| Shipped | – | – | Delivered | – |
| Delivered | – | – | – | – |
| Cancelled | – | – | – | – |

ISTQB v4.0 coverage criteria:
- **All states coverage:** visit every state. Here a single path cannot reach both Delivered and Cancelled, so you need at least two tests.
- **Valid transitions coverage** (also called 0-switch coverage): exercise every valid transition once. Five transitions here.
- **All transitions coverage:** every valid transition, *plus* an attempt at every invalid one. Here 5 valid + 15 invalid = 20 tests. This is the strongest of the three and is what you want for anything involving money.

The most valuable tests are often the invalid ones: "cancel a shipped order", "pay twice", "deliver a cancelled order".

**Why it matters on a real team.** Workflows (orders, tickets, subscriptions, login lockout) produce the expensive bugs: double refunds, orders stuck in a state, accounts that cannot unlock. Drawing the diagram in refinement often shows the team that nobody decided what happens on "cancel after ship".

**Common misconceptions.**
- "Covering all states is enough." You can visit every state without trying a single invalid transition.
- "Invalid transitions are impossible from the UI." The UI may hide the button, but the API often still accepts the call, and two browser tabs can race.

**What a senior answer adds.** A senior tests sequences (1-switch coverage: pairs of consecutive transitions), concurrency (two events at once on the same order), and time-based events (an unpaid order auto-cancels after 30 minutes). They push for the state machine to be explicit in code so that tests can enumerate it.

### 8.5 Use case testing

**The idea.** A use case describes how an actor achieves a goal, step by step, with a main success scenario plus alternative and exception flows. Derive at least one test per flow.

**Worked example.** Use case "Guest checks out":

```
Main success scenario
 1. Guest opens cart and clicks Checkout
 2. System asks for shipping address
 3. Guest enters a valid address
 4. System shows shipping options and total
 5. Guest pays by card
 6. System confirms the order and sends an email

Extensions
 3a. Address is outside the shipping area -> system explains and offers pickup
 5a. Card is declined -> system shows the reason, cart is kept
 5b. Payment provider times out -> system does not charge twice on retry
 6a. Email service is down -> order still confirmed, email retried later
```

Tests: one for the main path, one per extension (3a, 5a, 5b, 6a). Extension 5b is the one most likely to be missed and most expensive if wrong.

**Why it matters on a real team.** Use cases (or user journeys) shape end-to-end tests and UAT scripts. They are the bridge between "the API returns 402" and "the customer was charged twice".

**Common misconceptions.**
- "One end-to-end test per use case is enough." The main path is the least likely to be broken. Extensions find the bugs.

**What a senior answer adds.** A senior uses use cases to pick the *few* end-to-end tests worth automating, and pushes extension checks down to API level where they run faster and more reliably.

### 8.6 Pairwise (combinatorial) testing

**The idea.** Many defects are triggered by a single parameter value or by an interaction between two parameters. Pairwise testing picks a small set of combinations that covers every pair of values for every pair of parameters at least once.

**Worked example.** Checkout must work across:

| Parameter | Values | Count |
|---|---|---|
| Browser | chromium, firefox, webkit | 3 |
| OS | windows, macos, linux | 3 |
| Locale | en-US, de-DE, ja-JP | 3 |
| Payment | card, paypal, giftcard, cod | 4 |

All combinations: 3 × 3 × 3 × 4 = **108**. A pairwise tool (the lab uses `allpairspy`) produces **12** rows that still cover every pair, checked independently in [Lab 4](labs.md#lab-4-pairwise-from-108-combinations-to-12). Twelve is the floor here: the two largest parameters alone have 4 × 3 = 12 value pairs.

**Why it matters on a real team.** Configuration matrices explode: browsers, devices, feature flags, user roles, plans. Pairwise turns an impossible matrix into a CI-sized one.

**Common misconceptions.**
- "Pairwise finds all bugs." It finds single-value and two-way interaction bugs. A bug that needs three specific values together can be missed. Tools can generate 3-way sets when the risk justifies it.
- "Just pick random combinations." Random sets of the same size usually miss some pairs. That is exactly what Lab 4 checks.

**What a senior answer adds.** A senior adds **constraints** (for example "cash on delivery is not offered in ja-JP") so the tool does not generate impossible rows, and pins **must-have** combinations (the top real-user configuration from analytics) on top of the generated set.

### 8.7 Error guessing

**The idea.** Use experience of how software usually fails to guess inputs that will break it. ISTQB describes a methodical form called a fault attack: list likely defects, then design tests to trigger them.

**Worked example.** Error-guessing list for the ShopLite signup form:
- Empty fields, only spaces, leading and trailing spaces in email
- Very long input (10,000 characters), emoji, right-to-left text, `<script>`, `' OR 1=1 --`
- Email in different case for an existing account (`Ana@Example.com` vs `ana@example.com`)
- Double-click on Submit (duplicate account?)
- Back button after submit, refresh on the confirmation page
- Session expires while the form is open
- Paste vs type, autofill by the browser password manager

**Why it matters on a real team.** Experience-based testing finds what specs never mention. Keep the list as a team checklist so knowledge does not leave when a person leaves.

**Common misconceptions.**
- "Error guessing is random." Good error guessing is based on defect history, known weak spots and taxonomies.

**What a senior answer adds.** A senior turns repeated guesses into reusable assets: a shared data file of nasty strings used by every form test, and a bug taxonomy built from the team's own escaped defects.

---

## 9. Risk-based testing

**The idea.** You cannot test everything (principle 2), so spend effort where failure would hurt most. ISTQB defines risk level as a combination of **likelihood** (how probable the problem is) and **impact** (how bad it is if it happens).

Two kinds of risk:
- **Product risk:** the product may fail. Example: wrong tax calculation.
- **Project risk:** the project may fail. Example: the payment sandbox is not ready until the last week.

Simple worked example for a ShopLite release (scores 1–3, agreed in a short meeting with dev and product):

| Area | Likelihood | Impact | Score (L × I) | Testing response |
|---|---|---|---|---|
| New coupon engine | 3 (new code) | 3 (money) | 9 | Decision table tests at unit and API level, exploratory session, monitoring after release |
| Checkout payment | 2 (provider SDK upgraded) | 3 | 6 | Full regression on payment flows, sandbox end-to-end tests |
| Product search | 2 | 2 | 4 | Existing regression suite |
| Footer links | 1 | 1 | 1 | Smoke check only |

```
  Impact
    3 |  6      9      <- test first and deepest
    2 |  4      6
    1 |  1      2      <- light touch
      +-------------
         low   high   Likelihood
```

**Why it matters on a real team.** It gives you a defensible answer to "why didn't you test X?" and "can we release?" It also orders your work when the sprint is cut short.

**Common misconceptions.**
- "Risk scores are objective." They are structured judgment. The value is in the conversation and in writing it down.
- "Low-risk areas get no testing." They get less, not none. Automated regression usually covers them cheaply.

**What a senior answer adds.** A senior updates the risk register with evidence: escaped defects, incident history, code churn and complexity. They report residual risk at release ("payment retries were tested only in the sandbox; we will watch the duplicate-charge alert for 48 hours") instead of a green/red status.

---

## 10. Coverage: requirements, code and why 100% is not the goal

**The idea.** Coverage measures how much of something your tests exercised. It tells you what was *not* tested. It never tells you that what *was* tested is correct.

**Requirement coverage.** Each requirement or acceptance criterion is traced to at least one test. A traceability matrix (requirement ID ↔ test IDs ↔ results) answers "is every story tested?" and "which tests break if this requirement changes?".

**Code coverage criteria**, from weakest to strongest:

| Criterion | Every ... is exercised | Example for `if (isMember \|\| hasCoupon)` |
|---|---|---|
| Statement | executable statement | One test with `isMember = true` runs every line |
| Branch (decision) | outcome of every decision, true and false | Add a test where the whole condition is false |
| Condition | true and false of each individual condition | `isMember` T and F, `hasCoupon` T and F, in any tests |
| Condition/decision | both of the above | |
| MC/DC (modified condition/decision coverage) | each condition shown to **independently** change the decision outcome | (T,F), (F,T), (F,F): three tests |

Facts worth stating precisely:
- 100% branch coverage implies 100% statement coverage. The reverse is not true.
- Condition coverage does not imply branch coverage. For `A || B`, the tests (T,F) and (F,T) give every condition both values, but the decision is true both times.
- MC/DC is required for the most critical avionics software (DO-178C Level A). For `n` independent conditions it can often be reached with `n + 1` tests.

[Lab 5](labs.md#lab-5-statement-branch-and-the-condition-your-tool-does-not-show) shows a function at 100% branch coverage whose second condition is never tested. A mutant that deletes it survives.

**Why 100% coverage is not the goal.**
- Coverage counts execution, not checking. A test with no assertions can reach 100%.
- It cannot find missing code. If the spec says "reject expired coupons" and nobody wrote that check, there is no line to cover.
- The last few percent are usually error handling and defensive code, which is costly to reach and may be better tested another way.
- A hard target invites gaming: trivial tests written to move the number.

Google's testing blog ("Code Coverage Best Practices", 2020) describes its general guideline as 60% acceptable, 75% commendable and 90% exemplary, and says teams should pick what fits their business instead of following a top-down mandate. Use numbers like these as conversation starters, not as quality gates you cannot explain.

**Why it matters on a real team.** Coverage is most useful as a *diff* signal: "this pull request adds 200 lines and 0% of them are covered" is a review question worth asking.

**Common misconceptions.**
- "High coverage means good tests." Mutation testing is a better measure of whether tests check anything.
- "Requirement coverage and code coverage are the same." One asks "did we test what we promised?", the other asks "did we run what we wrote?". You need both views.

**What a senior answer adds.** A senior sets coverage policy on *new and changed* code, pairs it with mutation testing on critical modules, and reviews uncovered code as a list of decisions (dead, risky, or accepted) rather than chasing a global number.

---

## 11. Static testing and reviews

**The idea.** Static testing examines work products without running them: requirements, user stories, designs, code, test cases. It finds **defects** directly, before they become failures. It includes **reviews** (people) and **static analysis** (tools: linters, type checkers, security scanners).

Review types in ISTQB v4.0, from least to most formal:

| Type | Formality | Typical use |
|---|---|---|
| Informal review | No process, no records | Pair review, "can you look at this story?" |
| Walkthrough | Led by the author | Teach the team a design, gather feedback |
| Technical review | Led by a moderator, technical peers | Agree on a technical solution |
| Inspection | Most formal: roles, entry/exit criteria, metrics | Safety-critical specs, contracts |

Review roles include manager, author, moderator (facilitator), scribe (recorder), reviewers and review leader.

Static analysis example from [Lab 8](labs.md#lab-8-static-testing-find-a-bug-without-running-anything): the TypeScript compiler with strict checks reports `'customer.coupon' is possibly 'undefined'` before any test runs.

**What to look for when reviewing a user story:**
- Ambiguous words: "fast", "user-friendly", "valid", "etc.", "should"
- Missing negative cases and error messages
- Untestable criteria (no observable outcome)
- Conflicts with other stories or existing behaviour
- Missing data rules: limits, formats, time zones, rounding

**Why it matters on a real team.** A question asked in refinement ("what happens when the coupon expires mid-checkout?") costs a minute. The same gap found in production costs an incident. Static analysis in CI catches whole classes of bugs (null access, unused variables, injection patterns) for free on every commit.

**Common misconceptions.**
- "Static testing is only code review." Reviewing requirements and test cases is often more valuable.
- "Linters are a developer concern." Testers should know which classes of bug are already blocked by tools, so they do not spend time testing for them.

**What a senior answer adds.** A senior makes reviews cheap and routine: a story-readiness checklist, three-amigos sessions (product, dev, test) before sprint start, and static checks as required CI gates. They also track defects found by reviews as part of the quality picture.

---

## 12. Entry and exit criteria

**The idea.** Entry criteria are the preconditions for starting a test activity. Exit criteria say when it is done. ISTQB v4.0 notes that in Agile, exit criteria are often called the **Definition of Done** and entry criteria for a story the **Definition of Ready**.

| Entry criteria (examples) | Exit criteria (examples) |
|---|---|
| Story has testable acceptance criteria | All acceptance criteria have passing tests |
| Build deployed to the test environment and smoke test passes | No open critical or high-severity defects; others triaged with an agreed decision |
| Test data and accounts available | Planned regression suite run, failures analysed |
| Dependencies (sandbox, feature flag) ready | Agreed coverage reached on new code |
| | Test summary shared, residual risks stated |

**Why it matters on a real team.** Without entry criteria, testers burn days on a broken build. Without exit criteria, "done" means "the deadline arrived". Clear criteria turn a release argument into a checklist review.

**Common misconceptions.**
- "Exit criteria mean zero bugs." They mean zero *unaccepted* risk. Known minor bugs can ship with an explicit decision.
- "Criteria are fixed for the whole project." Adjust them per risk: a hotfix and a new payment feature need different bars.

**What a senior answer adds.** A senior automates the checkable criteria (smoke gate, coverage on new code, no open blockers via the tracker API) and keeps human judgment for the rest. They also define what happens when criteria are not met: who decides, and how the decision is recorded.

---

## 13. Defect life cycle

**The idea.** A defect moves through states from discovery to closure. The exact states depend on the tracker workflow, but a common one looks like this:

```
 New --> Triaged/Open --> Assigned --> In progress --> Fixed --> Ready for retest
  |           |                                                      |
  |           +--> Rejected (not a bug / works as designed)          v
  |           +--> Duplicate                                    Retest passes? -- yes --> Closed (Verified)
  |           +--> Deferred (fix later)                              |
  |           +--> Cannot reproduce (needs info)                     no
  |                                                                  v
  +------------------------------------------------------------- Reopened --> Assigned
```

Key decisions in the life cycle:
- **Triage:** confirm it is a defect, set severity (impact) and priority (urgency), assign an owner.
- **Retest (confirmation testing):** the tester confirms the fix in the environment where it will ship.
- **Regression:** check that the fix did not break related areas.
- **Closure:** record the root cause category if the team tracks it.

Severity and priority are explained in depth in [02-manual-exploratory](../02-manual-exploratory/concepts.md#5-severity-vs-priority).

**Why it matters on a real team.** A clean life cycle makes the defect data trustworthy: how long fixes take, how many are reopened, which modules produce the most. Reopen rate is a useful signal of rushed fixes or vague bug reports.

**Common misconceptions.**
- "The developer closes the bug once fixed." The person who verifies the fix (usually the tester or reporter) closes it.
- "Rejected means the tester was wrong." Often it means the requirement was unclear. That is a finding too.

**What a senior answer adds.** A senior keeps the workflow small (every extra state is a place for bugs to stall), sets service levels for triage per severity, and uses the closed-defect data for root cause analysis: which test level should have caught this, and what test now guards it.

---

## 14. Test oracles

**The idea.** A test oracle is the source of truth used to decide whether a result is correct. The **oracle problem** is that for many outputs nobody can easily say what the correct answer is.

| Oracle type | Example |
|---|---|
| Specification | The story says fee = 9.50 for 2001–10000 g |
| Reference implementation | Compare the new tax engine with the old one on the same inputs |
| Comparable product | A competitor's currency converter gives a different rounding |
| Consistency heuristics | FEW HICCUPPS (see [02 concepts](../02-manual-exploratory/concepts.md#3-heuristics-and-oracles-sfdpot-and-few-hiccupps)): consistent with history, claims, users' desires, the product itself |
| Metamorphic relation | A heavier parcel never costs less than a lighter one; sorting an already sorted list changes nothing |
| Property | Every valid weight maps to one of the published prices |
| Golden master / approval | Today's PDF invoice must match the approved snapshot |
| Human judgment | A designer decides whether the layout "looks right" |

[Lab 7](labs.md#lab-7-oracles-without-expected-values-property-based-testing) uses metamorphic and property oracles with `fast-check`: no hard-coded expected values, yet a seeded price bug is caught and shrunk to a small counterexample.

**Why it matters on a real team.** Automation is only as good as its oracle. A test that asserts "page loaded" has a weak oracle. Machine learning features, search ranking, reports and recommendations need creative oracles because exact expected values do not exist.

**Common misconceptions.**
- "The expected result is always in the requirement." Often it is not, and the tester must find or build an oracle.
- "Snapshot tests are free oracles." They are only as good as the review of the snapshot. People approve wrong snapshots all the time.

**What a senior answer adds.** A senior names the oracle for each test layer, mixes partial oracles (properties, invariants, cross-checks against the database) where exact answers are not available, and treats oracle quality as a design concern in the framework.

---

## 15. Shift-left and shift-right

**The idea.**
- **Shift-left:** move testing activities earlier: reviews of stories, testable acceptance criteria, TDD and BDD, static analysis, contract tests, tests running on every commit.
- **Shift-right:** extend testing into and after release: feature flags, canary releases, synthetic monitoring, production smoke checks, A/B experiments, observability, chaos experiments, learning from real user behaviour.

```
  idea -> refine -> code -> CI -> staging -> release -> production
  <------- shift-left ------->           <------- shift-right ------->
   reviews, ATDD, TDD,                     canary, flags, monitoring,
   static analysis, unit and               synthetic checks, error
   contract tests                          tracking, user analytics
```

**Why it matters on a real team.** Shift-left lowers the cost of defects. Shift-right catches what pre-production cannot: real data, real scale, real devices, real third parties. Modern teams need both.

**Common misconceptions.**
- "Shift-right means testing in production instead of before." It is *in addition to*, with safety nets such as flags and fast rollback.
- "Shift-left means developers do all testing and testers are not needed." Testers move earlier into refinement and design, and coach the team on test design.

**What a senior answer adds.** A senior designs the feedback loop end to end: which risks are retired before merge, which by canary metrics, and which alerts would detect each high-risk failure in production. They check that production checks use dedicated test accounts and never touch real customer data or money.

---

## 16. Agile testing quadrants

**The idea.** Brian Marick proposed the quadrants in 2003, and Lisa Crispin and Janet Gregory popularised them in *Agile Testing* (2009). Two axes: is the test **business-facing or technology-facing**, and does it **support the team** (guide development) or **critique the product** (evaluate it)?

```
                    Business-facing
                          |
     Q2                   |                 Q3
  Functional tests,       |       Exploratory testing,
  examples, story tests,  |       usability testing, UAT,
  prototypes, BDD         |       alpha / beta
  (automated & manual)    |       (mostly manual)
Supporting ---------------+--------------- Critiquing
the team                  |                the product
     Q1                   |                 Q4
  Unit tests,             |       Performance, load,
  component tests         |       security, reliability,
  (automated)             |       "-ility" testing (tools)
                          |
                   Technology-facing
```

The numbers are labels, not an order. A team may start a story in Q4 with a performance spike.

**Why it matters on a real team.** It is a quick gap check during planning: "we have Q1 and Q2 covered for this story, but nobody planned Q3 exploration or Q4 load testing." It also explains why manual exploratory testing still exists in a highly automated team.

**Common misconceptions.**
- "Q3 is manual testing, so it is less important." Exploration finds the defects that scripted tests cannot know to look for.
- "You must do all four quadrants for every story." Use it to *decide*, not as a checklist to tick every time.

**What a senior answer adds.** A senior uses the quadrants to plan team skills and tooling (who owns Q4 performance checks? do we have a usability budget?) and to explain the test strategy to non-testers in one picture.

---

Next: [troubleshooting.md](troubleshooting.md) for test-design problems, then [interview-qa.md](interview-qa.md).
