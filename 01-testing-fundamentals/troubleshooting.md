# Testing fundamentals: troubleshooting test design

> Twelve test-design problems a QA engineer meets on real teams: vague requirements, tests that miss bugs, combinatorial explosion, coverage that lies. Targets `[0-2]` and `[2-4]`, with process fixes a `[4-5]` lead would push.

Each problem follows the same shape: **Symptom**, **First checks**, **Likely causes**, **Fix**, **Prevent**. Commands assume a Playwright + TypeScript repo with tests under `tests/` and Git history. Adjust paths to your project.

---

## 1. Acceptance criteria are ambiguous

**Symptom**
The story says "Search should be fast and return relevant results" or "User enters a valid email". Two testers write different expected results. The developer says "it works as I understood it".

**First checks**
- Read each criterion and underline words with no observable outcome: *fast, relevant, valid, user-friendly, etc., should, appropriate*. Each one is a question, not a test.
- Ask "how would I know it failed?" for each criterion. If you cannot name an observable result (a status code, a message, a time limit), it is not testable yet.
- `grep -rniE "fast|valid|relevant|user.friendly|etc\.|appropriate" docs/stories/` shows vague words across story files, if your team keeps stories in the repo.
- Check whether an example exists. A criterion without a concrete example ("given cart total 99.99, then shipping is charged") is usually ambiguous.

**Likely causes**
1. The story was written for developers, not tested against examples in refinement.
2. The product owner has the answer in their head but did not write it down.
3. The rule genuinely is not decided yet (for example, rounding of discounts).

**Fix**
- Quick unblock: write your assumptions as concrete examples in the story ("I am testing that `name@sub.example.com` is valid and `name@` is invalid") and ask the product owner to confirm or correct in writing.
- Real fix: rewrite the criteria as Given/When/Then examples with numbers. "Fast" becomes "the first results page renders within the agreed time on the reference test environment".

**Prevent**
- Add a Definition of Ready item: every criterion has at least one concrete example and an observable outcome.
- Run a short three-amigos session (product, developer, tester) for each story before it enters the sprint.

---

## 2. There are no written requirements at all

**Symptom**
"Just test the new export feature." No story, no design, no criteria. The release is in two days.

**First checks**
- Open the pull request and read the description, the diff summary and the code comments: `git log --oneline main..feature/export` shows what changed and why, in the developers' own words.
- `git diff --stat main...feature/export` shows which files and modules the change touched, which tells you the blast radius.
- Look for indirect sources: the UI itself, API docs or OpenAPI spec, support tickets that asked for the feature, the design file, a similar existing feature.
- Ask the developer for a ten-minute demo and write down every rule they mention.

**Likely causes**
1. The team treats the code as the specification.
2. The feature came from a direct request (sales, an executive) and skipped refinement.

**Fix**
- Quick unblock: use oracles other than a spec. Compare against a comparable feature, against the product's own conventions, and against what a user would reasonably expect (see FEW HICCUPPS in [02 concepts](../02-manual-exploratory/concepts.md#3-heuristics-and-oracles-sfdpot-and-few-hiccupps)). Run a time-boxed exploratory session with a charter.
- Write down the requirements you inferred as a short list, and send it to the product owner: "Here is what I tested against. Anything wrong?" That list becomes the requirement.

**Prevent**
- Make "no story, no testing commitment" a team agreement, with an expedite lane for genuine emergencies that still needs a one-paragraph description.
- Keep a living feature description (a README section, a wiki page) that the tests link to.

---

## 3. Every test passed but a bug escaped to production

**Symptom**
A customer reports that a 15% coupon gave 25% off for members. The regression suite was green for that release.

**First checks**
- Find the tests for the area: `npx playwright test --list --grep "coupon|discount"` lists every test whose title mentions coupons, without running them.
- Read the assertions, not just the titles: `grep -rn "expect(" tests/pricing*` shows what each test actually checks. Look for weak oracles like `toBeVisible()` where a value should be checked.
- Rebuild the condition table for the feature (member, coupon, cart total) and mark which combinations have a test. The missing cell is usually the escaped bug.
- `git log -p --since="2 weeks ago" -- src/pricing.ts` shows the change that introduced the bug, which tells you which test level could have caught it.

**Likely causes**
1. Only single conditions were tested, never the combination (member **and** coupon).
2. The test checked that a discount appeared, not the amount.
3. Test data never hit the case (no test user was both a member and a coupon holder).
4. The rule changed and the tests were not updated.

**Fix**
- Quick unblock: add a regression test for the exact escaped case at the lowest level that can see it (unit or API), and confirm it fails on the old build and passes on the fix.
- Real fix: apply decision table testing to the whole rule set (see [concepts 8.3](concepts.md#83-decision-table-testing) and [Lab 2](labs.md#lab-2-decision-table-for-pricing-rules)), not just to the one escaped case.

**Prevent**
- Make escape analysis routine: for every production bug, record which level should have caught it and which test now does.
- Use mutation testing on critical rules ([Lab 6](labs.md#lab-6-do-your-tests-catch-bugs-hand-rolled-mutation-testing)) to find tests that run code without checking it.

---

## 4. Off-by-one bug escaped even though the feature "had tests"

**Symptom**
Free shipping should start at a cart total of 100.00. A customer with exactly 100.00 was charged shipping. Tests existed for 50 and 150.

**First checks**
- List the input values the tests use: `grep -rnE "cartTotal|total:" tests/` and look for values at and around each boundary (99.99, 100.00, 100.01).
- Read the requirement wording: "over 100" and "100 or more" are different rules. Check which one the code uses: `grep -rn "100" src/shipping*`.
- Check every layer that validates the same rule: the UI, the API and the database constraint can each have their own boundary.

**Likely causes**
1. Tests picked values from the middle of each partition (equivalence partitioning without boundary value analysis).
2. The requirement said "over 100" and product meant "100 or more", or the reverse.
3. Floating-point money: `99.999999` displayed as `100.00`.

**Fix**
- Quick unblock: add tests at the boundary and its neighbours with the real precision of the data (for money, 0.01).
- Real fix: confirm the rule in writing, store money as integer cents or a decimal type, and use the same boundary constant in every layer.

**Prevent**
- Add BVA to your test case review checklist: "for every ordered input, are both sides of every edge tested?"
- Keep boundary values in one shared test data table so UI and API tests use the same edges.

---

## 5. Combinatorial explosion: the matrix is too big to test

**Symptom**
The feature must work across 3 browsers, 3 operating systems, 3 locales, 4 payment methods and 2 user types. That is 216 combinations. The plan asks for "full coverage".

**First checks**
- Write down each parameter and its values in a table. Count the full product.
- Ask which parameters actually change code paths. For example, does the OS matter for a server-side payment rule? If not, drop it from that test.
- Look at analytics for the real distribution of browsers and locales so you know which combinations matter most.
- Generate a pairwise set and check its size, as in [Lab 4](labs.md#lab-4-pairwise-from-108-combinations-to-12): `python pairwise.py` prints the number of rows and confirms no pair is missing.

**Likely causes**
1. Every parameter is treated as if it interacts with every other.
2. Nobody separated "platform" risk (rendering, input) from "business rule" risk (payment, locale formatting).

**Fix**
- Quick unblock: run a pairwise set (12 rows for the 108-combination example in the lab) plus the top real-user combinations from analytics.
- Real fix: split the matrix by risk. Test business rules once at API level across all payment and locale values. Test rendering across browsers with a small UI smoke set.

**Prevent**
- Record constraints (impossible combinations) in the generator so they never appear.
- Review the matrix each quarter against analytics, and drop configurations nobody uses.

---

## 6. Coverage is high, but bugs still get through

**Symptom**
The dashboard shows 92% line coverage. Two pricing bugs reached production this month.

**First checks**
- Run branch coverage, not only line coverage: `coverage run --branch -m pytest && coverage report -m` (Python) shows partially covered branches in the `BrPart` column and the missing arcs, such as `4->6`.
- Pick one well-covered module and look for assertions: `grep -c "expect(" tests/pricing.spec.ts` versus the number of tests. Tests with few or no assertions inflate coverage.
- Seed a small bug by hand (change `<=` to `<`) and run the suite. If it still passes, coverage was hiding weak checks. [Lab 6](labs.md#lab-6-do-your-tests-catch-bugs-hand-rolled-mutation-testing) automates this.
- Check compound conditions such as `a || b`. Branch coverage can be 100% while one condition was never tested ([Lab 5](labs.md#lab-5-statement-branch-and-the-condition-your-tool-does-not-show)).

**Likely causes**
1. Tests execute code without asserting on its results.
2. Line coverage counts a compound condition as covered after one evaluation.
3. The bugs are in *missing* code (an unhandled case), which coverage cannot show.

**Fix**
- Quick unblock: add assertions on exact values to the tests around the escaped bugs.
- Real fix: track branch coverage on changed code, and run mutation testing on critical modules (for TypeScript, Stryker is a common choice).

**Prevent**
- Make "what does this test assert?" a standard question in test code review.
- Report coverage alongside escaped defects, so nobody reads coverage as a quality score on its own.

---

## 7. Nobody knows what the correct result should be

**Symptom**
You are testing a sales report, a search ranking or a recommendation list. The story says "show accurate totals". You cannot work out the expected numbers by hand for a realistic data set.

**First checks**
- Look for an independent way to compute the same answer: a SQL query against the source tables, a spreadsheet on an export, the previous version of the report.
- Look for properties that must always hold: totals equal the sum of the rows, a filter never increases the count, sorting twice gives the same order.
- Ask the users how *they* check the report today. Their sanity checks are oracles.

**Likely causes**
1. The feature has no exact specification of its output.
2. The data set is too large to reason about by hand.

**Fix**
- Quick unblock: build a tiny data set where you *can* compute the answer by hand (three orders, two currencies), and test against it.
- Real fix: combine partial oracles: a reference query, metamorphic relations and invariants. [Lab 7](labs.md#lab-7-oracles-without-expected-values-property-based-testing) shows the pattern with `fast-check`.

**Prevent**
- Make "how will we know it is right?" part of refinement for data-heavy features.
- Keep small, hand-verified golden data sets in the repo and reuse them.

---

## 8. A workflow bug: the order did something "impossible"

**Symptom**
Support reports an order that was refunded after it shipped, and another that is stuck in "Paid" forever. Testers say those flows are "not possible from the UI".

**First checks**
- Draw the state diagram from the code or the developer, not from memory. List every state and event.
- Build the state table (states × events) and mark which cells have a test. Invalid cells usually have none.
- Try the invalid transition through the API directly, bypassing the UI. Example with a local service: `curl -i -X POST http://localhost:3000/orders/123/cancel` after the order has shipped, then read the status code and the order's new state.
- Try two events at once: open the order in two tabs and press Cancel and Ship together.

**Likely causes**
1. Only the happy path (valid transitions) was tested.
2. The UI hides a button, but the API still accepts the call.
3. No timeout or recovery transition exists for a state the system can get stuck in.

**Fix**
- Quick unblock: add tests for the reported invalid transitions at API level, and fix the server to reject them.
- Real fix: apply **all transitions coverage**: every valid transition plus an attempt at every invalid one. [Lab 3](labs.md#lab-3-state-transition-testing-for-an-order) generates those tests from the state table.

**Prevent**
- Keep the state machine explicit in code (one table of allowed transitions) so tests can enumerate it.
- Add a monitoring alert for orders sitting in one state longer than expected.

---

## 9. The regression run missed something the change broke

**Symptom**
A change to the address form broke the invoice PDF, which reads the same address model. The team ran "the checkout regression suite" and it was green.

**First checks**
- `git diff --name-only main...release/2.4` lists the files the release changed.
- Search for other users of the changed code: `grep -rn "formatAddress" src/` shows every caller, including the invoice generator.
- Check which tests cover those callers: `npx playwright test --list --grep "invoice"`. No results means no coverage of that path.

**Likely causes**
1. Regression selection was based on the feature name, not on what the code change touches.
2. Shared components (models, formatters, libraries) have many consumers nobody listed.
3. The invoice path has no automated tests at all.

**Fix**
- Quick unblock: run the tests for every caller of the changed code, and manually check the paths with no tests.
- Real fix: tag tests by feature and component (`@invoice`, `@address`) and select by the changed components, not by the story title.

**Prevent**
- Keep a simple map from shared modules to features, or use a test impact tool that maps tests to the code they execute.
- Run the full suite on a schedule (for example nightly) to catch what selection missed.

---

## 10. Test cases no longer match the product

**Symptom**
Half of the manual regression cases fail on first run, but nobody thinks the product is broken. Testers mark them "not applicable" and move on.

**First checks**
- Sort cases by last-updated date in the test management tool and count those not touched in the last two releases.
- Check traceability: does each case link to a requirement or story? Pick five failing cases and look up their stories. Changed or closed stories mean stale cases.
- `git log --since="3 months ago" --oneline -- src/checkout/` shows how much the area changed while the cases stayed the same.

**Likely causes**
1. Stories change the product, but no step in the workflow updates the existing cases.
2. Cases are too detailed (exact button labels, pixel positions), so every UI change breaks them.

**Fix**
- Quick unblock: triage the failing cases into "update", "delete" and "real bug". Do not leave them in a "skipped" pile.
- Real fix: rewrite cases at the level of intent and rules ("discount is applied once") rather than clicks, and move stable checks into automation.

**Prevent**
- Add "update or retire affected test cases" to the Definition of Done for each story.
- Review the suite each quarter and delete cases that have not found a bug or protected a risk.

---

## 11. Fixed bugs keep coming back as "Reopened"

**Symptom**
About a third of the bugs marked Fixed are reopened after retest. Developers say testers are "moving the goalposts".

**First checks**
- Read five reopened bugs side by side. Compare the original expected result with the reason for reopening. Is it the same failure, or a new one?
- Check the environment and build number in the retest comment. Was the fix actually deployed where it was retested?
- Look at whether the original report had exact steps, data and expected results (see the bug anatomy in [02 concepts](../02-manual-exploratory/concepts.md#4-bug-reports-that-get-fixed)).

**Likely causes**
1. The original report described a symptom, and the developer fixed only one path to it.
2. Retesting happened on an environment without the fix.
3. Reopening is used for new, related bugs that should be separate tickets.

**Fix**
- Quick unblock: agree with developers on what "fixed" means for each open item, in a short call, and record it in the ticket.
- Real fix: every bug fix ships with an automated test that reproduces the original report. Retest only on a build that includes the fix commit.

**Prevent**
- Rule: reopen only when the same expected result still fails. New behaviour gets a new ticket linked to the old one.
- Add the build or commit identifier to the "Ready for retest" transition.

---

## 12. Test suite keeps growing, runs take an hour, nobody trusts it

**Symptom**
The UI suite has 900 tests, takes about an hour, and fails a few tests on most runs. People re-run until green.

**First checks**
- `npx playwright test --list | tail -1` shows the total test count.
- Count tests per layer (unit, API, UI) from your CI reports. A UI-heavy count is the ice-cream cone shape.
- `npx playwright test --reporter=json > report.json` then look at the slowest tests in the JSON (`duration` fields) to see where the time goes.
- Pick a UI test and ask: does it check a business rule that an API or unit test could check faster?

**Likely causes**
1. Every new rule got a new end-to-end test, because that is the layer the testers own.
2. Duplicate tests: the same rule is checked through many UI paths.
3. Flaky tests are retried instead of fixed.

**Fix**
- Quick unblock: quarantine known flaky tests into a separate, non-blocking job with an owner and a deadline.
- Real fix: move rule checks down the pyramid (unit or API), keep a thin UI layer for the user journeys that matter, and delete duplicates.

**Prevent**
- Agree on a test-level decision guide in test design reviews: "test this rule at the lowest level that can see it".
- Track suite run time and flake rate as team metrics, with an agreed budget.

---

Back to [concepts](concepts.md) · Next: [interview-qa.md](interview-qa.md)
