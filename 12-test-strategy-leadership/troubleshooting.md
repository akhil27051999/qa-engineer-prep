# Test strategy and leadership: troubleshooting team problems

> Twelve team-level problems a QA engineer or QA lead walks into, with checks you can run and fixes that last. Mostly `[2-4]` and `[4-5]`: these are the "tell me about a time" and "what would you do?" stories interviewers probe.

Team problems rarely have one cause. Gather evidence first, so the fix is aimed at the real bottleneck and so you can show later that it worked.

Notes on the commands below:
- `git` and `jq` commands were tried on a small demo repo and a real Playwright JSON report while writing this guide.
- `gh` commands use the [GitHub CLI](https://cli.github.com/manual/gh_run_list); they need `gh auth login` and a repo. The `--json` field names shown were checked against `gh` itself.
- Jira JQL lines are **examples**: field names like `"Found In"` are custom fields that differ per company. Swap in your own.
- `results.json` means a Playwright JSON report, produced with `reporter: [["json", { outputFile: "results.json" }]]`.

---

## 1. Release is always late "because of testing"

**Symptom:** Every release slips by a few days. In the retro someone says "QA was the bottleneck again". The board shows a pile of stories in "Ready for QA" on the last days of the sprint.

**First checks:**
- Example JQL: `project = SHOP AND sprint in closedSprints() AND status changed to "Ready for QA" AFTER startOfWeek()`: shows *when* stories arrive in test. If most arrive in the final two days, the problem is flow, not testing speed.
- `gh pr list --state merged --limit 100 --json number,createdAt,mergedAt | jq '[.[] | ((.mergedAt|fromdate) - (.createdAt|fromdate))/3600] | add/length'`: average hours from PR open to merge. Long review waits push work late.
- `gh run list --workflow <your-e2e-workflow>.yml --limit 50 --json conclusion,createdAt,updatedAt`: shows how long the test pipeline runs and how often it fails; a slow or red pipeline delays every release.
- Ask: what does "testing" include here? Manual regression of the whole app every release is a different problem from slow story testing.

**Likely causes:**
1. Mini-waterfall inside the sprint: all stories reach test at the end.
2. Full manual regression pass before every release.
3. Unstable test environment or shared staging blocked by other teams.
4. Late requirement changes; testing restarts.
5. Genuinely too few testers for the amount of change (least common once the above are fixed).

**Fix:** Quick unblock: agree the release scope is what is *done* (tested) by the cut-off, not what is coded; anything else ships next release behind a flag. Real fix: limit work in progress so stories finish one at a time, start testing on PR preview environments, automate the regression smoke so the release check is hours not days, and pair QA with developers while a story is built.

**Prevent:** Track "time in Ready for QA" and "stories finished per week" on the team board. Put "tested" inside the Definition of Done. Review a cumulative flow chart in each retro.

---

## 2. The automation suite nobody trusts

**Symptom:** The nightly E2E run is red most mornings. Developers merge anyway. Someone says "it's just the flaky tests". Real bugs have shipped while the suite was red.

**First checks:**
- `jq '.stats' results.json`: counts of `expected`, `unexpected`, `flaky`, `skipped` for the last run.
- `jq -r '.. | objects | select(has("specs")) | .specs[] | select(any(.tests[]; .status=="flaky")) | "\(.file) > \(.title)"' results.json`: lists every test that only passed on retry.
- `gh run list --workflow <your-e2e-workflow>.yml --limit 100 --json conclusion | jq 'group_by(.conclusion) | map({(.[0].conclusion): length}) | add'`: pass/fail counts over the last 100 runs.
- `npx playwright test -g "<test title>" --repeat-each=20 --retries=0`: confirms whether a single test is flaky on its own or only when run with others.

**Likely causes:**
1. Timing: hard waits, missing web-first assertions, racing network calls.
2. Shared test data: tests depend on each other's users or orders.
3. Unstable environment: staging restarts, third-party sandboxes down.
4. Real product bugs (race conditions) dismissed as flakiness.
5. No owner: failures go to a channel nobody reads.

**Fix:** Quick unblock: quarantine the known flaky tests (tag `@quarantine`, exclude from the blocking gate with `--grep-invert @quarantine`), each with an owner and a ticket, so the remaining suite is green and a red build means something again. Real fix: fix the top flaky tests by cause (data isolation, proper waits, stubbing unstable third parties), and investigate each flaky test as a possible product bug before blaming the test.

**Prevent:** Track flaky rate per week (Lab 3). Set a rule: quarantine within one working day, fix or delete within two sprints. Consider `--fail-on-flaky-tests` on main once the rate is low. Review new tests for isolation before merge.

---

## 3. Developers "throw code over the wall"

**Symptom:** Stories arrive in test with obvious bugs: the page does not load, the happy path fails. Developers say "QA will find it". Bug ping-pong takes days.

**First checks:**
- `git log --since="30 days ago" --oneline -- tests/ | wc -l` vs `git log --since="30 days ago" --oneline -- src/ | wc -l`: rough ratio of commits touching tests vs code. Adjust paths to your repo.
- Example JQL: `project = SHOP AND issuetype = Bug AND created >= -30d AND "Found In" = "QA" AND priority in (Highest, High)`: how many serious bugs are found only in the test stage.
- Count reopened stories in the last sprint (JQL example: `status changed from "In QA" to "In Progress" DURING (startOfMonth(), now())`).
- Read the Definition of Done. Does it mention tests at all?

**Likely causes:**
1. Incentives: developers are measured on story points "dev done", not stories finished.
2. No developer testing culture or skills; no unit test examples to copy.
3. Separate QA hand-off makes testing "someone else's job".
4. Unclear acceptance criteria, so devs do not know what "works" means.

**Fix:** Quick unblock: agree a "dev box test" or a short demo: before a story moves to QA, the developer shows the happy path working on their branch, in five minutes, to the tester. Real fix: add "unit and API tests in the PR" to the Definition of Done, pair on the first few, hold three amigos before work starts, and measure the team on stories *done*, not coded.

**Prevent:** PR template with "How was this tested?" section. CI gate that runs the API and smoke tests on every PR. Make the bug ping-pong visible in retro with data, not blame.

---

## 4. Too many bugs in production

**Symptom:** Support tickets about bugs every week. Leadership asks "what is QA doing?". Each incident feels different.

**First checks:**
- Example JQL: `project = SHOP AND issuetype = Bug AND "Found In" = Production AND created >= -90d ORDER BY component`: list escaped bugs by component for the last 90 days.
- `git log --since="90 days ago" --name-only --format= | grep -v '^$' | sort | uniq -c | sort -rn | head -20`: files changed most often (churn). Compare with the components that produce escaped bugs.
- For the last ten escaped bugs, write one line each: which layer could have caught it cheapest (requirement, unit, API, UI, exploratory, monitoring)?
- Compute DRE per release from your bug export (Lab 4) to see the trend, not one bad week.

**Likely causes:**
1. A few hotspots: one or two components produce most escapes.
2. Missing test level: for example no API tests, so business rules are tested only through the UI or not at all.
3. Environment gap: staging does not match production config, data or integrations.
4. Requirements gaps: behaviour nobody specified (refresh, back button, time zones, concurrency).
5. Too little exploratory testing on risky changes.

**Fix:** Quick unblock: for the top hotspot, add focused tests at the cheapest level that would have caught the recent escapes, and add a synthetic check or alert so the next one is caught in minutes. Real fix: run a blameless review for each major escape, group root causes for the quarter and fix the top category (for example "no idempotency tests", "staging lacks feature flag parity").

**Prevent:** Escaped-bug review template with "cheapest layer to catch it". Track escaped bugs by severity as a trend in each sprint review. Add monitoring for new features as part of Done.

---

## 5. No requirements, or requirements too vague to test

**Symptom:** A story says "Improve checkout". You ask what to test and the answer is "you'll know it when you see it". Bugs turn into arguments about intent.

**First checks:**
- Read the story and try to write three concrete Given/When/Then examples. If you cannot, the story is not ready.
- Check for other sources: designs, the old behaviour in production, support tickets, analytics events, competitor behaviour, API contracts.
- Ask the PM one question: "What would make you say this is broken?"

**Likely causes:**
1. PM overloaded; refinement skipped.
2. The team treats requirements as the PM's job only.
3. Discovery not finished; the business does not know yet.

**Fix:** Quick unblock: write the examples yourself, label them "my assumptions", and get a yes/no from the PM in chat before testing. Test against existing behaviour (no regressions) and use oracles: consistency with similar features, the user's expectations, standards. Real fix: introduce three amigos for every story and a "ready" check: no story starts without at least a few examples as ACs.

**Prevent:** Story template with an "Examples" section. Definition of Ready includes testable ACs. Keep a list of assumption-bugs: when vague ACs cause rework, show it in retro.

---

## 6. The regression suite takes hours

**Symptom:** Full E2E takes three hours, so it only runs nightly. PRs wait, and a nightly failure has twenty commits to blame.

**First checks:**
- `jq -r '[.. | objects | select(has("specs")) | .specs[] | {t: .title, d: ([.tests[].results[].duration] | add)}] | sort_by(-.d) | .[:15][] | "\(.d)ms \(.t)"' results.json`: the 15 slowest tests by total duration including retries. Use the report from a real CI run.
- `npx playwright test --list | tail -1`: total number of tests. Run it after the `jq` check: if the JSON reporter is configured, `--list` overwrites `results.json` with every test marked skipped.
- `grep -rn "waitForTimeout" tests/ | wc -l`: hard waits that add fixed time.
- Check `workers` and `fullyParallel` in `playwright.config.ts`, and whether CI runs one machine or shards.

**Likely causes:**
1. Too many UI tests for rules that belong at the API or unit level.
2. Tests run serially or on one CI machine.
3. Every test logs in through the UI and builds data through the UI.
4. Hard waits.

**Fix:** Quick unblock: shard across machines (`--shard=1/4` ... `--shard=4/4`) and turn on parallel workers where tests are isolated. Tag a `@smoke` subset that runs on PRs in minutes. Real fix: reuse login state (`storageState`), create data via API, push rule combinations down to API tests, delete duplicates.

**Prevent:** Track suite duration per week. A review rule: a new UI test must name the journey it protects that cannot be covered lower down.

---

## 7. Stories pile up in "Ready for QA" with one tester for six developers

**Symptom:** You are the only QA engineer. The column grows every day. You test late into the evening and still carry stories over.

**First checks:**
- Count items in each column on the board today; see where work waits.
- Example JQL: `project = SHOP AND status = "Ready for QA" ORDER BY created ASC`: oldest waiting items first.
- List what you personally do that only you can do vs what anyone could do (for example re-running a regression pack by hand).

**Likely causes:**
1. QA is a hand-off stage instead of a shared activity.
2. Manual work that should be automated or done by developers.
3. Work in progress is not limited.

**Fix:** Quick unblock: rank the waiting stories by risk with the PM; low-risk ones get a developer buddy test using your checklist. Real fix: move to "the team tests": developers test each other's stories with your charters, you focus on risky stories, test design and automation, and set a WIP limit on the QA column so devs help clear it before starting new work.

**Prevent:** WIP limits on the board. Testing tasks inside each story estimate. A shared testing checklist for common risks.

---

## 8. The quarantine became a graveyard

**Symptom:** 60 tests carry `@quarantine` or `test.skip`. Some have been there for a year. Nobody knows if the features they covered still work.

**First checks:**
- `grep -rnE "@quarantine|test\.skip|test\.fixme" tests/ | wc -l`: how many tests are switched off.
- `grep -rnE "@quarantine|test\.skip|test\.fixme" tests/ | cut -d: -f1 | sort | uniq -c | sort -rn`: which files and areas hold them.
- `git log -S "@quarantine" --format="%h %ad %an" --date=short -- tests/`: when each quarantine was added (add a file path to narrow it).

**Likely causes:**
1. No owner or deadline for quarantined tests.
2. Fixing tests is never prioritised against features.
3. Tests are for features that were removed.

**Fix:** Quick unblock: triage in one session: delete tests for dead features, fix the ones covering high-risk areas first, and assign owners and dates to the rest. Real fix: quarantine policy with a time limit, visible on a dashboard, and a small fixed budget each sprint for test health.

**Prevent:** Lint or CI check that fails if a `@quarantine` tag has no ticket reference in the title. Report the count in sprint review.

---

## 9. Leadership sets a coverage target

**Symptom:** A director announces "80% code coverage by Q3". Teams start writing tests that call functions and assert nothing.

**First checks:**
- `grep -rLE "expect\(|assert" tests/`: test files with no assertions at all (adjust path and pattern to your stack).
- Look at the coverage report for the components that produced escaped bugs. Is their coverage low, or high but with weak assertions?
- Ask the director what problem the target is meant to solve (bugs in prod? fear of refactoring?).

**Likely causes:**
1. Leadership wants a number to show progress; coverage is easy to get.
2. No agreed quality metrics, so the first available one wins.

**Fix:** Quick unblock: propose keeping coverage as a *floor* on new or changed code (for example "no PR lowers coverage on files it touches") instead of a global target. Real fix: offer paired metrics tied to the real goal: escaped critical bugs per release, change failure rate, and mutation score on critical modules (see domain 13) for test strength.

**Prevent:** A short metrics charter: each metric has a purpose, an owner, and a decision it informs. Review it twice a year.

---

## 10. The same kind of bug keeps escaping

**Symptom:** Third time this quarter: a time-zone bug in order dates, or a double-submit creating duplicate orders. Each was fixed and closed.

**First checks:**
- Example JQL: `project = SHOP AND issuetype = Bug AND "Found In" = Production AND text ~ "timezone" AND created >= -180d`: find the siblings.
- `git log --since="180 days ago" -i --grep="timezone" --oneline`: commits that fixed the same theme.
- Check whether earlier fixes added a test, and at which level: `git show <fix-commit> --stat`.

**Likely causes:**
1. Each bug fixed alone; root cause category never addressed.
2. No shared utility (for example one date-handling module), so each team re-implements.
3. Retros produce action items with no owner or follow-up.

**Fix:** Quick unblock: write one property-style or table-driven test that covers the category (many time zones, DST boundaries) at the unit or API level. Real fix: hold a themed retro on the category, agree a design fix (shared library, idempotency keys), and add the theme to the refinement checklist.

**Prevent:** Tag escaped bugs with a root-cause category. Review categories each quarter and fix the top one.

---

## 11. Stakeholders ignore QA's risk warnings, then blame QA

**Symptom:** You flagged a risk in standup. The release went ahead. The bug hit production and the incident review asks "why didn't QA catch it?"

**First checks:**
- Find where the risk was recorded. A chat message in a busy channel is not a record.
- Check whether the warning stated impact, likelihood and options, or only "this isn't fully tested".
- Check who was meant to decide. Was the decision owner told directly?

**Likely causes:**
1. Risk communicated informally, without impact.
2. No agreed go/no-go process or decision owner.
3. QA has been "the boy who cried wolf" with low-impact warnings before.

**Fix:** Quick unblock: in the incident review, state the facts calmly: when the risk was raised and to whom, without blame. Real fix: introduce a short release readiness note (Lab 6 shape) with known risks, options and a named decision owner who writes "accepted".

**Prevent:** Every release gets a written go/no-go with a risk list. Prioritise warnings: only escalate what has real impact, so people listen when you do.

---

## 12. You are the first QA hire and everything is on fire

**Symptom:** Startup, ten developers, no tests beyond a few unit tests, weekly production incidents, and the CTO expects you to "own quality".

**First checks:**
- `find . -name "*.spec.*" -o -name "*.test.*" | grep -v node_modules | wc -l`: how many test files exist today.
- `gh run list --limit 50 --json workflowName,conclusion`: which CI workflows exist and whether they pass.
- Example JQL (or a spreadsheet of support tickets): last 90 days of production bugs by area.
- Interview each developer and the support lead for 20 minutes: "what breaks, what scares you before a release?"

**Likely causes:**
1. Speed was the only priority so far; quality debt built up.
2. No shared definition of done or release process.
3. Expectation that one person can test everything.

**Fix:** Quick unblock: a 30-minute manual smoke checklist on the top five journeys before each release, and one synthetic check on login and checkout in production. Real fix: in the first 90 days, write the two-page strategy with the team, add API tests for the riskiest rules, a Playwright smoke suite on PRs, and coach developers to test their own work. Be explicit that you will build the system, not be the only tester.

**Prevent:** Agree success measures with the CTO up front (fewer critical escapes, faster detection), not "number of tests". Revisit every month.
