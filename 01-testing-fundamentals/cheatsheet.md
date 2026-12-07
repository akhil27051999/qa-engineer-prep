# Testing fundamentals: cheatsheet

> One page of definitions, technique recipes, checklists and commands for test design. Targets `[0-2]` for recall before an interview, `[2-4]` for daily use.

## Terms that interviewers mix on purpose

| Pair | Short answer |
|---|---|
| Error / defect / failure | Human mistake → flaw in a work product → wrong behaviour when it runs |
| Verification / validation | Built right (matches spec) / right thing built (meets real need) |
| Retesting / regression | Is this bug fixed? / Did the change break anything else? |
| Smoke / sanity | Broad, shallow "is the build testable?" / narrow, quick check of one changed area (industry usage; ISTQB does not separate sanity from smoke) |
| Severity / priority | Impact on the system / urgency of the fix |
| QA / QC | Improve the process / check the product |
| Static / dynamic testing | Examine without running (reviews, linters) / run it |
| Test level / test type | *Where* in the system (unit … acceptance) / *what quality* (functional, performance, …) |

## Seven principles (ISTQB v4.0)

1. Testing shows presence, not absence, of defects
2. Exhaustive testing is impossible
3. Early testing saves time and money
4. Defects cluster together
5. Tests wear out (old name: pesticide paradox)
6. Testing is context dependent
7. Absence-of-defects fallacy

## Which technique for which problem

| You see in the requirement | Reach for |
|---|---|
| Ranges, limits, thresholds, lengths | Equivalence partitioning + boundary value analysis |
| "If A and B but not C, then …" | Decision table |
| Statuses, workflows, "after N attempts" | State transition |
| Actor + goal + steps + "if it fails …" | Use case (main flow + every extension) |
| Many settings × many values | Pairwise (add constraints, pin top real configs) |
| Nothing written down | Exploratory charter + error guessing + FEW HICCUPPS oracles |
| Output with no exact expected value | Metamorphic / property / reference oracle |

## Recipes

**EP:** list valid and invalid partitions for each input (and output) → one value per partition → test invalid values **one at a time** (avoid defect masking).

**BVA:** for each ordered partition edge, 2-value = boundary + nearest neighbour across the edge; 3-value = boundary + both neighbours. Step = stored precision (1, 0.01, one day, one second).

```
Rule 18–60:   2-value -> 17 18 | 60 61      3-value -> 17 18 19 | 59 60 61
```

**Decision table:** conditions (rows) → 2^n rules (columns) → expected actions per rule → remove infeasible → collapse don't-care (`–`) only if tests are costly → one test per remaining rule.

**State transition coverage (ISTQB v4.0):**

| Criterion | Covers |
|---|---|
| All states | Every state visited |
| Valid transitions (0-switch) | Every valid transition once |
| All transitions | Every valid transition + an attempt at every invalid one |

**Pairwise:** every pair of values of every pair of parameters appears in at least one row. Minimum rows ≥ product of the two largest value counts.

## Code coverage ladder

| Criterion | Needs | `if (a \|\| b)` minimum |
|---|---|---|
| Statement | Each statement runs | 1 test (any true case) |
| Branch / decision | Each decision true and false | 2 tests |
| Condition | Each condition true and false | 2 tests (may miss a branch) |
| MC/DC | Each condition independently flips the decision | 3 tests: (T,F) (F,T) (F,F) |

100% branch ⇒ 100% statement. Coverage shows what did **not** run; it never proves what ran was checked. Use mutation testing for that.

## Risk score

```
risk = likelihood (1-3) × impact (1-3)
9-6: test first and deepest   4-3: standard regression   2-1: light check
```

Product risk = the software may fail. Project risk = the project may fail.

## Story review checklist (static testing)

- [ ] Every criterion has an observable outcome (message, status, value, time limit)
- [ ] No vague words: fast, valid, user-friendly, appropriate, etc., should
- [ ] Concrete examples with numbers, including a boundary
- [ ] Negative cases and error messages specified
- [ ] Data rules: limits, formats, rounding, time zone, currency
- [ ] Conflicts with existing behaviour checked
- [ ] Non-functional expectations stated if they matter (performance, accessibility, security)

## Entry / exit criteria starters

| Entry (Definition of Ready) | Exit (Definition of Done) |
|---|---|
| Testable acceptance criteria | Every criterion has a passing test |
| Build deployed, smoke passes | No open critical/high bugs; rest triaged with a decision |
| Test data and accounts ready | Regression run, failures analysed |
| Dependencies (sandbox, flags) ready | Residual risks written in the test summary |

## Defect life cycle (typical)

```
New → Triaged → Assigned → In progress → Fixed → Ready for retest → Closed
          ↘ Rejected / Duplicate / Deferred / Cannot reproduce      ↘ Reopened → Assigned
```

## Agile testing quadrants

```
            Business-facing
   Q2 functional, examples,   |  Q3 exploratory, usability,
      story tests, BDD        |     UAT, alpha/beta
 support ---------------------+--------------------- critique
   Q1 unit, component         |  Q4 performance, security,
                              |     reliability
            Technology-facing
```

## Commands

```bash
# Playwright runner as a test-design tool
npx playwright test --list                        # every test title, no run; last line = total
npx playwright test --list --grep "coupon"         # which tests mention a feature
npx playwright test tests/pricing.spec.ts          # run one file
npx playwright test --grep @REQ-142                # tests tagged with a requirement ID
npx playwright test --reporter=json > report.json  # machine-readable results for traceability

# Coverage (Python)
coverage run --branch -m pytest -q                 # run tests with branch measurement
coverage report -m                                 # Missing column shows lines and arcs like 4->6
coverage html                                      # browsable report in htmlcov/

# Static analysis (TypeScript)
npx tsc --noEmit --strict                          # type errors, possible null access, no build output

# Change impact for regression selection
git diff --name-only main...HEAD                   # files changed on this branch
git log --oneline --since="2 weeks ago" -- src/pricing/   # recent changes to an area
grep -rn "formatAddress" src/                      # every caller of a changed function
```

## Pairwise with allpairspy (Python)

```python
from allpairspy import AllPairs
for row in AllPairs([["chromium", "firefox", "webkit"], ["en-US", "de-DE"], ["card", "paypal"]]):
    print(row)
```
