# Testing fundamentals: interview questions

> 39 questions on principles, levels, types, test design techniques, coverage, risk, oracles and process, with spoken-style answers. Even mix of `[0-2]`, `[2-4]` and `[4-5]`; the fundamentals round is where `[0-2]` candidates are judged hardest.

Answer out loud before you open each block. Concepts behind every answer are in [concepts.md](concepts.md).

---

## Foundations

### Q1 `[0-2]` What is the difference between an error, a defect and a failure?
<details><summary>Answer</summary>

An error is a human mistake, for example a developer misreading the requirement. That mistake can leave a defect, also called a fault or bug, in a work product such as code or a requirement. A failure is what we see when the defective code runs under the right conditions and the system does something wrong. Not every defect causes a failure: a bug in a branch that never runs in production stays hidden. Failures can also come from the environment, like a full disk, without any code defect. The distinction matters because reviews and static analysis find defects directly, while running tests finds failures.

**Follow-up they'll ask:** "Is a bug found in a requirements review a defect or a failure?" A defect. Nothing ran, so nothing failed. That is why static testing is cheap: it finds defects before they can fail.
</details>

### Q2 `[0-2]` Name the seven testing principles and give an example of one you have seen in practice.
<details><summary>Answer</summary>

The seven are: testing shows the presence of defects, not their absence; exhaustive testing is impossible; early testing saves time and money; defects cluster together; tests wear out, which older material calls the pesticide paradox; testing is context dependent; and the absence-of-defects fallacy. An example of clustering: on one project most of our bugs came from the discount module, which had complicated rules and changed every sprint. Once we saw that in the bug tracker, we added decision table tests there and scheduled extra exploratory sessions on it. That is the practical use of the principles: they tell you where to spend limited time.

**Follow-up they'll ask:** "How do you deal with tests wearing out?" Keep the regression tests, because they still protect against regressions, but add new tests and new data, and rotate exploratory charters so you keep finding new bugs.
</details>

### Q3 `[0-2]` What is the difference between verification and validation?
<details><summary>Answer</summary>

Verification asks "are we building the product right?", meaning does it match the specification. Validation asks "are we building the right product?", meaning does it meet the user's real need. For example, if the spec says passwords need eight characters, a test that rejects seven characters verifies the spec. If users in a usability session keep failing signup because the rule is only shown after submit, that is a validation problem: the product meets the spec but not the need. Most automated tests are verification. Validation comes from UAT, demos, usability sessions and production data.

**Follow-up they'll ask:** "Can a product pass verification and fail validation?" Yes, that is the absence-of-defects fallacy. A product can match a wrong spec perfectly.
</details>

### Q4 `[4-5]` A stakeholder asks you, "Is the release bug-free?" How do you answer?
<details><summary>Answer</summary>

I would not say yes, because testing can show defects exist but cannot prove there are none. Instead I give three things. First, what we tested and how deeply, tied to the highest risks, for example "payments, coupons and the new address form, with automated and exploratory coverage". Second, what we know: open defects with their severity and the decision on each. Third, what we did not test or tested lightly, and the residual risk, for example "we only tested the new payment SDK in the sandbox, so we will watch the payment error dashboard for 48 hours after release". That turns a yes/no question into a release decision the business can own, which is the honest answer.

**Follow-up they'll ask:** "What if they insist on a yes or no?" I give my recommendation, such as "I recommend we release, with these two risks", and make sure the decision and the risks are written down.
</details>

### Q5 `[4-5]` What is the difference between QA, QC and testing? How do you explain the QA role in a team that says "developers own quality now"?
<details><summary>Answer</summary>

Quality assurance is about the process: preventing defects by improving how we work. Quality control is about the product: checking that a build meets the bar. Testing is the main form of quality control. I agree that developers own the quality of their code, and that is healthy. My role shifts towards making that ownership effective: helping the team write testable acceptance criteria, designing the test strategy across levels, building the framework and pipeline gates, coaching developers on test design, and doing the exploratory and risk-based testing that people close to the code tend to miss. I would measure success by escaped defects and feedback speed, not by how many bugs I personally filed.

**Follow-up they'll ask:** "So do we still need testers?" We need testing skills. Whether they sit in a dedicated person depends on the team's risk and maturity, and I would argue for it with escape data, not opinion.
</details>

---

## Life cycles, levels and types

### Q6 `[0-2]` What is the difference between the SDLC and the STLC?
<details><summary>Answer</summary>

The SDLC is the whole life of the software: requirements, design, build, test, release and maintenance. The STLC is the testing work inside it. The common STLC phases are requirement analysis, test planning, test case development, environment setup, test execution and test cycle closure. ISTQB describes similar activities as a test process: planning, monitoring and control, analysis, design, implementation, execution and completion. In Agile, all of these still happen, but per story and in small loops, not as long phases. For example, requirement analysis is the questions I ask in refinement, and closure is the sprint test summary.

**Follow-up they'll ask:** "When does testing start?" As soon as there is a requirement to review. Waiting for code throws away the cheapest defects to fix.
</details>

### Q7 `[0-2]` What are the test levels? Give an example of each for an online shop.
<details><summary>Answer</summary>

ISTQB lists component testing, component integration testing, system testing, system integration testing and acceptance testing. For a shop: a component test checks that the shipping fee function returns 9.50 for 2001 grams. A component integration test checks that the cart service passes the right fields to the pricing module. A system test places an order end to end in a test environment. A system integration test checks that the order reaches the payment provider's sandbox and the warehouse API. Acceptance testing is when business users confirm they can do their job, plus operational checks like backup and monitoring. Each level finds different kinds of bugs, so you need more than one.

**Follow-up they'll ask:** "Who does each level?" Usually developers own component and component integration, testers own system and system integration, and business users or product own acceptance, but in Agile teams these lines blur.
</details>

### Q8 `[0-2]` What is the difference between smoke, sanity and regression testing?
<details><summary>Answer</summary>

A smoke test is a quick, broad check of the most important functions to decide whether a build is stable enough to test further, for example log in, open a product, add to cart. Regression testing checks that a change has not broken things that worked before, and it is usually larger. Sanity testing is used differently by different teams. Many teams mean a narrow, quick check of one changed area before deeper testing. ISTQB does not give sanity a separate meaning from smoke. So in an interview I say which usage my team followed. In our pipeline, smoke ran on every deploy and blocked further testing if it failed, while regression ran before release.

**Follow-up they'll ask:** "Should smoke tests be automated?" Yes, they run on every deployment, so they should be automated and fast, ideally a few minutes.
</details>

### Q9 `[0-2]` What is the difference between retesting and regression testing?
<details><summary>Answer</summary>

Retesting, which ISTQB calls confirmation testing, checks that a specific defect is fixed. I re-run the exact steps and data from the bug report on the build that contains the fix. Regression testing checks that the fix, or any change, did not break something else. For example, after a coupon rounding fix, retesting means applying the coupon from the bug report again. Regression means re-running the pricing, cart and checkout tests, because they share the same code. You need both: a fix can work and still break a neighbour.

**Follow-up they'll ask:** "Should the retest become an automated test?" Ideally yes. A test that reproduces the original bug stops it from coming back silently.
</details>

### Q10 `[2-4]` What non-functional tests would you plan for a checkout page?
<details><summary>Answer</summary>

I would start from the risks of checkout. Performance: response time of the place-order call under expected and peak load, run against a test environment, never a public site. Security: authentication and authorisation on the order API, input validation, no card data in logs, and basic checks from the OWASP list. Accessibility: keyboard-only checkout, screen reader labels on fields and errors, colour contrast. Compatibility: the browsers and devices our analytics show customers use. Reliability: what happens when the payment provider is slow or times out, and that retries do not double-charge. Usability: clear error messages and no lost cart on failure.

**Follow-up they'll ask:** "Which would you automate first?" Accessibility checks with an automated scanner in the UI suite and the payment-timeout behaviour at API level, because both are cheap to run on every build and the failures are expensive.
</details>

### Q11 `[2-4]` How does testing fit into a two-week Scrum sprint?
<details><summary>Answer</summary>

Testing starts in refinement, before the sprint: I review stories, ask for examples and make sure acceptance criteria are testable. At sprint start I plan tests per story and agree with the developer which checks go at unit, API and UI level. During the sprint I write automated tests alongside development, often against an API stub or a feature branch environment, and I explore each story as soon as it is deployable rather than waiting for the end. Bugs found in-sprint are usually fixed in-sprint without heavy tickets. Before the review, the story meets the Definition of Done, which includes passing automated tests and no open critical bugs. Regression runs in CI continuously, not as a phase at the end.

**Follow-up they'll ask:** "What if all stories land on the last day?" That is a flow problem, and I raise it in the retro: smaller stories, limiting work in progress, and pairing with developers so testing starts earlier.
</details>

### Q12 `[4-5]` Is the V-model still relevant in a team that deploys daily?
<details><summary>Answer</summary>

The strict phase-by-phase V-model is not how a daily-deploy team works, because there are no long requirement and design phases to pair with test phases. But the core idea still matters: every level of specification has a matching level of testing, and you plan the test at the same time as the specification. In a continuous delivery team that becomes acceptance criteria written with the story, contract tests written with the API design, and unit tests written with the code. Where the V-model still fits directly is regulated or safety-critical work, where traceability from requirement to test evidence is mandatory. So I would keep the principle and drop the timeline.

**Follow-up they'll ask:** "What do you lose without the formal V?" Traceability, unless you build it in, for example by tagging tests with story IDs and generating the report from CI.
</details>

### Q13 `[2-4]` A rule says "maximum five coupons per order". At which test level would you test it?
<details><summary>Answer</summary>

Mostly at the lowest level that can see the rule. If the limit lives in a pricing module, I would test the boundaries there with unit tests: 0, 1, 5 and 6 coupons. Then one API test to confirm the server enforces it, because a UI-only check can be bypassed with a direct request. Finally, at most one UI test to confirm the user sees a clear message when they try the sixth coupon. I would not write the boundary cases as UI tests, because they would be slower and flakier while checking the same logic. This is the test pyramid applied to one rule.

**Follow-up they'll ask:** "What if the rule is enforced in three places, UI, API and database?" Then I test the boundary in each, because a mismatch between layers, for example the UI allows six, is a common bug.
</details>

---

## Test design techniques

### Q14 `[0-2]` Explain equivalence partitioning with an example: an age field that accepts 18 to 60.
<details><summary>Answer</summary>

Equivalence partitioning splits the inputs into groups the system should treat the same way, then tests one value from each group. For an age field accepting 18 to 60 whole years, the valid partition is 18 to 60. The invalid partitions are below 18, above 60, non-whole numbers like 25.5, non-numeric input like "abc", and empty. So I would test, for example, 30, 10, 70, 25.5, "abc" and empty: six tests covering every partition. If 30 works, I assume 31 also works, because they are in the same partition. That assumption is what makes the technique efficient, and boundary value analysis covers the places where it is most likely to be wrong.

**Follow-up they'll ask:** "Would you test two invalid values in one test?" No. If the form rejects the first one, I never learn whether it would reject the second. That is called defect masking.
</details>

### Q15 `[0-2]` Apply boundary value analysis to the same 18–60 field. What is the difference between 2-value and 3-value BVA?
<details><summary>Answer</summary>

Boundaries are where developers write `<` instead of `<=`, so I test the edges. With 2-value BVA I take each boundary value and its nearest neighbour across the edge: 17 and 18 at the bottom, 60 and 61 at the top. That is four tests. With 3-value BVA I take the boundary and both neighbours: 17, 18, 19 and 59, 60, 61, six tests. 3-value is stronger, because it can catch mistakes like `== 18` instead of `>= 18`. I would combine BVA with the invalid partitions from equivalence partitioning, like empty and "abc", which have no boundary.

**Follow-up they'll ask:** "What is the step size for money?" Whatever precision the system stores, usually 0.01. So for a free shipping threshold of 100.00, I test 99.99 and 100.00.
</details>

### Q16 `[2-4]` Why should invalid values be tested one at a time, while valid values can be combined?
<details><summary>Answer</summary>

Because of defect masking. Most systems stop validating at the first error, or show one combined error. If I submit a form with an invalid email and an invalid postcode together, and the form rejects the email, I have not learned whether the postcode validation works at all. It may be missing entirely. So each invalid value goes in its own test, with all other fields valid. Valid values can be combined, because if the form accepts everything, every valid value was accepted. That keeps the number of tests small without hiding failures.

**Follow-up they'll ask:** "Is there ever a reason to combine invalid values?" Yes, as an extra test of how the system reports several errors at once, but not as a replacement for the single-error tests.
</details>

### Q17 `[0-2]` What is decision table testing and when do you use it?
<details><summary>Answer</summary>

I use a decision table when the result depends on a combination of conditions. Each condition is a row, each column is one combination, called a rule, and at the bottom I write the expected actions. For example, members get 10% off, a coupon gives 15% off, discounts do not stack, and shipping is free for members or carts of 100 or more. Three yes/no conditions give eight rules, and I write the expected discount and shipping for each. The table often exposes gaps, like "is the 100 before or after the discount?". Then I can collapse rules where a condition does not matter, or just test all eight if the tests are cheap.

**Follow-up they'll ask:** "What do you do when there are too many conditions?" Collapse don't-care conditions, remove infeasible combinations, and if it is still too large, switch to pairwise or test the rule at unit level where many tests are cheap.
</details>

### Q18 `[2-4]` How would you test "the account locks after three failed login attempts"?
<details><summary>Answer</summary>

I would model it as a state machine: Active with zero failures, one failure, two failures, Locked, and Logged in. The valid transitions are a wrong password moving one failure count up, the third wrong password locking the account, and a correct password before the lock logging in and resetting the count. Then the tests: two failures and a success, and check that the counter reset, so that one more failure does not lock. Three failures lock. A correct password while Locked is still rejected. And whatever unlocks it, an admin action or a timeout, returns it to Active. I would also check invalid and tricky transitions: does the counter reset on success, is it per account or per session, and do parallel attempts from two browsers count correctly. Finally, the error message should not reveal whether the username exists.

**Follow-up they'll ask:** "Which coverage level are you aiming for?" All transitions coverage: every valid transition plus attempts at the invalid ones, such as logging in while locked.
</details>

### Q19 `[2-4]` A feature has six settings with four values each. How do you test it?
<details><summary>Answer</summary>

All combinations would be 4 to the power of 6, which is 4,096 tests, so that is not realistic. First I would check which settings actually interact: if two settings feed completely separate code, they do not need to be combined. For the ones that interact, I would use pairwise testing, which picks a set of combinations covering every pair of values across every pair of settings. A tool such as PICT or allpairspy generates that set, usually a few dozen rows instead of thousands. Then I would add constraints for impossible combinations and pin the configurations real users use most, from analytics. If a defect history shows three-way interactions, I can raise the strength to 3-way for the riskiest settings.

**Follow-up they'll ask:** "How do you know the tool covered all pairs?" Check it independently. A short script that lists every pair and confirms each appears in some row is easy to write, and is what Lab 4 does.
</details>

### Q20 `[4-5]` Pairwise testing can miss three-way interaction bugs. How do you decide when it is good enough?
<details><summary>Answer</summary>

I treat the strength as a risk decision, not a default. Pairwise is a strong baseline because many interaction defects involve one or two parameters, but it is not a guarantee. I look at three things. The cost of failure: for payment or safety settings, I would consider 3-way coverage for the parameters that touch money. The defect history: if past escapes needed three conditions together, that is evidence for higher strength in that area. And the cost of a test: if each combination is a cheap unit test, I can run all combinations and skip the question. I also add constraints so the tool does not waste rows on impossible combinations, and I add must-have rows for the top real configurations, because pairwise does not know which combinations your customers actually use.

**Follow-up they'll ask:** "How would you present this to a manager?" As a table: full combination count, chosen count, what the chosen set guarantees, and which risk is left over.
</details>

### Q21 `[0-2]` What is error guessing? Give some guesses for a search box.
<details><summary>Answer</summary>

Error guessing means using experience of how software usually breaks to choose tests. For a search box I would try: an empty search and one with only spaces; a single character; a very long string; special characters like quotes, `%`, `_` and `<script>`; emoji and non-Latin text like Japanese; leading and trailing spaces; upper versus lower case; a search that should return no results; pressing Enter twice quickly; and searching, going back, and checking the results page. ISTQB also describes a more methodical version called a fault attack, where you list likely defects first and then design tests for each. I keep a team list of these so it improves over time.

**Follow-up they'll ask:** "Isn't that just random testing?" No. It is based on known failure patterns and defect history. Random testing has no such guidance.
</details>

### Q22 `[2-4]` How would you test a password field on a signup form?
<details><summary>Answer</summary>

I would first get the rules: minimum and maximum length, required character types, banned passwords, and whether spaces or Unicode are allowed. Then equivalence partitions and boundaries on length, for example 7, 8 and the maximum and maximum plus one. A decision table for the character rules, one missing type per test so failures are not masked. Then behaviour around the field: the password is masked, the show/hide toggle works, paste is allowed, the browser's password manager can save it, and error messages are clear and appear at the right time. Security: the password is not in the URL, logs or analytics calls, which I can check in the DevTools network tab, and it is sent over HTTPS. Accessibility: labels and error messages are read by a screen reader. And the end-to-end check: I can log in with exactly what I set, including Unicode characters.

**Follow-up they'll ask:** "What would you automate?" The rule boundaries at API level, one UI test for the error message, and a network check that the password never appears in a request URL.
</details>

### Q23 `[2-4]` What is the difference between black-box, white-box and grey-box testing? What does grey-box look like in your automation?
<details><summary>Answer</summary>

Black-box testing designs tests from the behaviour and specification without looking inside. White-box testing designs them from the internal structure, such as code branches. Grey-box uses some internal knowledge to design better black-box tests. Most of my automation is grey-box. For example, I know the cart total is calculated by an API, so I test rounding rules at API level and keep one UI test to check display. I read the network tab to find which request to wait for instead of using a fixed sleep. And I create test data through the API or database rather than clicking through the UI, which makes tests faster and more reliable.

**Follow-up they'll ask:** "Is grey-box a risk?" It can be if tests copy the implementation's logic to compute expected results. Expected results should come from the requirement, not from the code.
</details>

### Q24 `[4-5]` You are coaching a team of developers on test design. Which techniques do you teach first, and why?
<details><summary>Answer</summary>

I would start with boundary value analysis together with equivalence partitioning, because off-by-one and range bugs are very common and the technique pays off in the unit tests developers already write. Second, decision tables, because business rules are where our escaped defects tend to come from, and a table is something a product owner can review. Third, state transition thinking for any workflow, mainly to make them test invalid transitions through the API. I would teach with their own code and a real escaped bug, not slides, and use a quick mutation exercise to show the difference between tests that run code and tests that check it. Then I would add a test design question to code review, such as "where are the boundaries?", so it sticks.

**Follow-up they'll ask:** "How would you know it worked?" Fewer escaped defects in those categories over the next few releases, and mutation scores going up on the modules we focused on.
</details>

### Q25 `[2-4]` You have a checkout use case with a main flow and six extensions. Which do you automate end to end?
<details><summary>Answer</summary>

I would automate the main success path end to end, because it proves the whole journey works and it is the flow that hurts most if broken. For the extensions, I would ask where each one's logic lives. A declined card or an address outside the shipping area is mostly server logic, so I would test those at API level with a mocked or sandbox provider, which is faster and more reliable. I would add one or two UI tests for extensions where the user experience is the risk, for example that the cart is kept after a declined payment. Extensions like a payment timeout with retry are high risk, so they get API tests that check no double charge happens, even if they are hard to reproduce in the UI.

**Follow-up they'll ask:** "How do you simulate a payment timeout?" Use the provider's sandbox test values if it offers them, or intercept the call in a test environment, for example with Playwright's route handling, and delay or fail it.
</details>

---

## Coverage, risk and oracles

### Q26 `[0-2]` What is the difference between statement coverage and branch coverage?
<details><summary>Answer</summary>

Statement coverage measures the share of executable statements your tests ran. Branch coverage measures the share of decision outcomes they ran, both true and false for every `if`. Take `discount = 0; if (isMember) discount = 10; return price - discount;`. A single test with a member runs every statement, so statement coverage is 100%, but the false branch of the `if` never ran, so branch coverage is 50%. That untested false branch is where a bug like a missing reset could hide. 100% branch coverage always gives 100% statement coverage, but not the other way round.

**Follow-up they'll ask:** "What does 100% branch coverage still miss?" Individual conditions inside a compound decision, and any behaviour the code does not have at all, such as a missing validation.
</details>

### Q27 `[2-4]` Your manager wants a 100% code coverage gate in CI. How do you respond?
<details><summary>Answer</summary>

I would support the goal of better testing but push back on 100% as a gate. Coverage only says code was executed, not that anything was checked, so a test with no assertions counts the same as a good one. The last few percent are usually error handling that is expensive to reach, and a hard target encourages trivial tests written just to move the number. It also cannot show missing code. I would propose instead: a threshold on new and changed code, branch rather than line coverage, and mutation testing on the critical modules such as pricing, because mutation shows whether tests actually catch bugs. And I would report coverage next to escaped defects so we see whether it is improving quality.

**Follow-up they'll ask:** "What number would you choose?" There is no universal right number. I would start from where the codebase is now, require new code not to lower it, and review uncovered code as a list of conscious decisions.
</details>

### Q28 `[4-5]` Explain MC/DC. Where is it required, and is it worth it in web applications?
<details><summary>Answer</summary>

MC/DC is modified condition/decision coverage. On top of branch coverage, it requires each condition in a decision to take both values and to be shown to change the decision's outcome on its own, with the other conditions held fixed. For `A or B`, the tests (true, false), (false, true) and (false, false) achieve it: comparing the first and third shows A alone flips the result, and the second and third show B does. For n independent conditions it can often be done with n plus one tests, instead of 2 to the n for all combinations. It is required for the most critical airborne software under DO-178C. For a typical web app I would not mandate it everywhere, but I use the thinking on complex permission or pricing conditions, because it catches the case where one condition is never really tested even though branch coverage is 100%.

**Follow-up they'll ask:** "Does your coverage tool measure it?" Most common JavaScript and Python tools report statement and branch coverage, not MC/DC, so I reason about it in test design, or use mutation testing as a proxy.
</details>

### Q29 `[2-4]` What is a test oracle? How do you test something when you do not know the expected result?
<details><summary>Answer</summary>

A test oracle is whatever tells you whether a result is right: the specification, a previous version, a comparable product, a calculation you do independently, or a person's judgment. When there is no exact expected value, for example a search ranking or a big sales report, I use partial oracles. Metamorphic relations: adding a filter can never increase the result count, and a heavier parcel never costs less. Invariants: the report total equals the sum of its rows. A reference: a SQL query that computes the same total independently. And small hand-built data sets where I can work out the answer exactly. Combined, these catch most real bugs even without a full expected result.

**Follow-up they'll ask:** "Isn't a snapshot test an oracle?" It is, but only as good as the person who approved the snapshot. If a wrong output was approved, the test will protect the bug.
</details>

### Q30 `[0-2]` What is risk-based testing?
<details><summary>Answer</summary>

Risk-based testing means using risk to decide what to test, how deeply, and in what order. Risk is a combination of likelihood, how likely a problem is, and impact, how bad it would be. For example, a new coupon engine touching money is high likelihood because it is new code, and high impact because it is money, so it gets the deepest testing first. A footer link change is low on both, so a quick check is enough. I usually score areas with the developer and product owner in a short meeting. That way, if time runs out, the most important testing is already done, and I can explain what was left.

**Follow-up they'll ask:** "What is the difference between product risk and project risk?" Product risk is the software failing, like a wrong tax amount. Project risk is the project failing, like the test environment arriving late.
</details>

### Q31 `[4-5]` Release is tomorrow. You have two days of planned testing left. What do you do?
<details><summary>Answer</summary>

First I would not quietly cut corners. I would rank the remaining testing by risk: what is new, what touches money, data or security, and what changed most. In the time left I run the highest-risk testing first, and lean on automation for broad regression while I do focused exploration on the riskiest changes. Then I tell the release owner early, not at the deadline, exactly what will and will not be tested and what risk that leaves. I would offer options: release on time with named risks and extra monitoring, release with the riskiest feature behind a flag, or slip the release. The decision is the business's, but it has to be an informed one, and I make sure it is written down.

**Follow-up they'll ask:** "What if they choose to release and something breaks?" Then the residual risk we documented points straight to what to check, and we treat it as a learning, for example adjusting estimates or moving testing earlier, not as blame.
</details>

### Q32 `[4-5]` How do you know whether your team's test design is any good?
<details><summary>Answer</summary>

I look at outcomes rather than counts of test cases. The main signal is escaped defects: how many bugs reach production, how severe they are, and for each one, which test level should have caught it. A related measure is defect detection percentage: bugs found before release divided by all bugs found, including those found after. Mutation testing on critical modules tells me whether tests actually assert behaviour. Coverage on changed code tells me what was not exercised at all. I also look at how often tests fail for reasons that are not bugs, because flaky or brittle tests mean design problems too. And I review test design in pull requests, the same way we review code.

**Follow-up they'll ask:** "Which one would you show leadership?" Escaped defects by severity over time, with one or two examples of what changed because of the analysis.
</details>

---

## Process and strategy

### Q33 `[0-2]` Describe the defect life cycle.
<details><summary>Answer</summary>

A bug is created as New. In triage it is confirmed and given a severity and priority, then assigned to a developer. Triage can also reject it as not a bug, mark it as a duplicate, defer it to a later release, or send it back as cannot reproduce with a request for more information. The developer fixes it and moves it to ready for retest. The tester retests it on a build that includes the fix: if it passes, it is closed, and if it still fails, it is reopened and goes back to the developer. The exact states depend on the tool and the team's workflow. The important parts are triage, retest by the reporter or a tester, and a clear rule for reopening.

**Follow-up they'll ask:** "Who closes a bug?" The person who verifies the fix, usually the tester, not the developer who fixed it.
</details>

### Q34 `[4-5]` What are entry and exit criteria? What happens when exit criteria are not met by the release date?
<details><summary>Answer</summary>

Entry criteria are what must be true to start a test activity, for example the build passes the smoke test, test data exists, and acceptance criteria are testable. Exit criteria say when it is done, for example all acceptance criteria have passing tests, no open critical bugs, regression run and failures analysed. In Agile these map to the Definition of Ready and Definition of Done. If exit criteria are not met by the date, that is not a testing decision to hide; it is a business decision to make visibly. I present which criteria are not met, the risk each one leaves, and the options: delay, release with a feature flag off, or release with an explicit waiver and extra monitoring. Whoever owns the release signs off on the choice, and we note it for the retrospective.

**Follow-up they'll ask:** "Can exit criteria be automated?" Partly. The smoke gate, coverage on new code and "no open blockers" from the tracker API can be checked in CI. The risk judgment stays human.
</details>

### Q35 `[2-4]` What is static testing? What kinds of review are there?
<details><summary>Answer</summary>

Static testing examines work products without running them. It covers reviews by people and static analysis by tools, like linters, type checkers and security scanners. ISTQB lists four review types, from least to most formal: informal review, walkthrough led by the author, technical review led by a moderator, and inspection, which has defined roles, entry and exit criteria and metrics. As a tester, the review I do most is of user stories: I look for vague words like "fast" or "valid", missing error cases, untestable criteria and conflicts with existing behaviour. Static analysis is valuable too: in TypeScript, the compiler's strict checks can find a possible null access before any test runs.

**Follow-up they'll ask:** "Why is static testing cheaper?" It finds defects directly, before they become failures that need debugging, fixing, retesting and redeploying.
</details>

### Q36 `[4-5]` What do shift-left and shift-right mean? What are the risks of testing in production?
<details><summary>Answer</summary>

Shift-left means moving testing earlier: reviewing stories, writing acceptance criteria as examples, test-driven development, static analysis and fast tests on every commit. Shift-right means continuing to learn after release: feature flags, canary releases, synthetic monitoring, production smoke checks and observability. You need both, because some risks, like real traffic patterns or third-party behaviour, only show up in production. The risks of testing in production are real: test data leaking into customer-facing views or reports, actions with real effects like charges or emails, and performance impact. I would mitigate with dedicated test accounts that are filtered from analytics, flags that limit exposure, read-only checks wherever possible, and a fast rollback path that has been tested.

**Follow-up they'll ask:** "Give an example of a production check you would add." A synthetic test that logs in with a dedicated account and loads the order history every few minutes, alerting on failures or slow responses.
</details>

### Q37 `[2-4]` What are the Agile testing quadrants? How would you use them for a new story?
<details><summary>Answer</summary>

The quadrants come from Brian Marick and were popularised by Lisa Crispin and Janet Gregory. One axis is business-facing versus technology-facing, the other is supporting the team versus critiquing the product. Q1 is technology-facing tests that support the team, like unit tests. Q2 is business-facing tests that support the team, like functional tests and examples. Q3 is business-facing critique, like exploratory testing, usability and UAT. Q4 is technology-facing critique, like performance and security testing. For a new story, say a saved-cards feature, I would use them as a gap check: Q1 and Q2 are planned by developers and me, but the quadrants remind me to plan an exploratory session for Q3 and a security review of card storage for Q4.

**Follow-up they'll ask:** "Do the numbers mean order?" No, they are just labels. You can start with Q4, for example a performance spike, if that is the biggest risk.
</details>

### Q38 `[4-5]` Test pyramid, testing trophy or honeycomb: which shape would you choose for a React single-page app with a microservices backend?
<details><summary>Answer</summary>

I would not pick one shape for the whole system, because the shapes come from different architectures. For the React front end, the trophy fits well: static checks with TypeScript and linting at the base, a thin layer of unit tests for pure logic, most tests at the component and integration level with the network mocked, and a few real end-to-end journeys. For each microservice, the honeycomb fits: most tests exercise the service through its API with real or containerised dependencies, few tests of implementation details, and very few tests that span many services. Between them I would add consumer-driven contract tests, so the front end and services can change without a big end-to-end suite. Then I would measure it, with run time per stage, flake rate per layer and which layer caught each escaped bug, and adjust.

**Follow-up they'll ask:** "What about the original pyramid?" Its core message still holds: many fast tests, few slow ones. The newer shapes argue mainly about what "unit" and "integration" should mean.
</details>

### Q39 `[4-5]` Is requirement traceability worth the effort?
<details><summary>Answer</summary>

It depends on the context, which is the testing-is-context-dependent principle. In regulated domains like medical, finance or aviation, traceability from requirement to test to result is usually mandatory evidence, so the question is how to make it cheap, not whether to do it. In a fast product team, a heavy traceability matrix maintained by hand becomes stale and costs more than it gives. There I would use lightweight traceability: tag automated tests with the story or requirement ID, link manual charters to the story, and generate the report from CI results. That still answers the useful questions, like "which tests cover this requirement?" and "which requirements have no tests?", without a spreadsheet nobody updates.

**Follow-up they'll ask:** "How would you tag Playwright tests?" With tags in the title or the tag option, for example `@REQ-142`, then filter with `--grep` and build the report from the JSON reporter output.
</details>

---

Back to [concepts](concepts.md) · Practice: [labs.md](labs.md)
