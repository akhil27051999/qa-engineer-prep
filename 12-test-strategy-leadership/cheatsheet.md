# Test strategy and leadership: cheatsheet

> One page of formulas, templates, commands and checklists for strategy, metrics, release decisions and team problems. Useful at every level; the templates are what `[4-5]` interviews probe.

## Strategy vs plan

| | Test strategy | Test plan |
|---|---|---|
| Scope | Product or team | One release, feature or project |
| Lifetime | Months to years | Days to weeks |
| Contains | Levels and owners, automation approach, environments, data, CI gates, metrics | Scope in/out, risks, approach, people, dates, entry/exit criteria |

**Strategy headings:** Quality goals · Top risks · Test levels and owners · What we automate · What we do not automate · Environments · Test data · CI gates · Exit criteria · Metrics · Review date.

## Risk scoring

```
score = likelihood (1-5) x impact (1-5)
12-25 HIGH    automate + deep exploratory every release
 6-11 MEDIUM  automate happy path + key negatives
 1-5  LOW     smoke or sample only        (thresholds = team choice)
```
Likelihood up: new/changed code, complexity, integrations, bug history, churn. Impact up: money, security, privacy, data loss, users affected, no workaround.

## Metrics

| Metric | Formula | Pair it with |
|---|---|---|
| DRE | found before release / (before + after) x 100 | escaped critical count |
| Escaped defects | prod bugs per release by severity | time to detect / fix |
| Flaky rate | passed-on-retry / executed, over a window | top flaky offenders list |
| Lead time for changes | commit to running in prod (DORA) | change failure rate |
| Coverage | lines/branches executed | assertions, mutation score; never a global target |

Avoid: test case counts, bugs per tester, pass rate without "what was not run".

## Commands

```bash
# Flaky and suite health from a Playwright JSON report
jq '.stats' results.json
jq -r '.. | objects | select(has("specs")) | .specs[] | select(any(.tests[]; .status=="flaky")) | "\(.file) > \(.title)"' results.json
npx playwright test --fail-on-flaky-tests          # flaky = failed run
npx playwright test -g "<title>" --repeat-each=20 --retries=0
npx playwright test --grep @smoke                  # PR gate subset
npx playwright test --grep-invert @quarantine      # keep quarantined tests out of the gate
npx playwright test --shard=1/4                    # split across CI machines
npx playwright test --list | tail -1               # test count (overwrites a JSON report)

# Hotspots and test activity from git
git log --since="90 days ago" --name-only --format= | grep -v '^$' | sort | uniq -c | sort -rn | head -20
git log --since="30 days ago" --oneline -- tests/ | wc -l
git log --since="180 days ago" -i --grep="timezone" --oneline

# CI and PR flow (GitHub CLI, needs gh auth login)
gh run list --workflow <your-e2e-workflow>.yml --limit 100 --json conclusion | jq 'group_by(.conclusion) | map({(.[0].conclusion): length}) | add'
gh pr list --state merged --limit 100 --json createdAt,mergedAt | jq '[.[] | ((.mergedAt|fromdate) - (.createdAt|fromdate))/3600] | add/length'

# Switched-off tests
grep -rnE "@quarantine|test\.skip|test\.fixme" tests/ | wc -l
```

Example JQL (custom field names differ per company):
```
project = SHOP AND issuetype = Bug AND "Found In" = Production AND created >= -90d ORDER BY component
```

## Testable acceptance criteria

```
Given <concrete starting state with values>
When  <one user action>
Then  <observable result with values>
```
Red flags: fast, easy, user friendly, properly, should work, etc. Always ask: empty, max, expired, twice, two tabs, refresh/back, slow network, other role.

## Automation decision

Automate if: runs often, stable feature, high risk, deterministic result, checkable at API/unit level.
Do not automate: changing UI, one-off checks, human judgement (look, wording, usability), uncontrollable third parties, the same rule at several levels.
```
break-even months = build hours / (manual hours per run x runs per month - maintenance - triage)
```

## Go / no-go checklist

- [ ] No open critical bugs; majors have a written waiver (owner + fix date)
- [ ] Smoke and regression green on the release candidate in staging
- [ ] Untested high-risk areas listed with reason
- [ ] Rollback or flag-off path tried
- [ ] Dashboards and alerts for new endpoints and jobs
- [ ] Support and on-call briefed
- [ ] Decision owner named; risk acceptance written down

## Risk message template

```
What:  <untested thing>     Impact: <who, what harm>     Likelihood: <L/M/H + why>
Options: 1) <test more, cost>  2) <ship behind flag + monitor>  3) <delay>
Recommendation: <n>         Decision needed from: <role>, by <date>
```

## Escaped-bug retro

Timeline (introduced, released, detected, fixed) → how detected → whys until a process/system cause → cheapest layer to catch it (requirement · unit · API · UI · review · exploratory · monitoring) → actions with owner + date → check later. Blameless.

## Team problem → first move

| Problem | First move |
|---|---|
| Release late "due to testing" | Measure when stories reach test; limit WIP |
| Suite nobody trusts | Quarantine flaky with owner + ticket; make red mean red |
| Code thrown over the wall | Tests in Definition of Done; dev demo before QA |
| Too many prod bugs | Group escapes by component and cheapest layer |
| No requirements | Write examples, label assumptions, get PM yes/no |
| Coverage target imposed | Offer floor on changed code + outcome metrics |
