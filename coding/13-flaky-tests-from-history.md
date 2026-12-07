# 13 Detect flaky tests from run history

> Given a CSV of test results across many CI runs, find tests that both passed and failed on the same commit, and rank them. Level `[4-5]`.

## Problem

You have a CSV export of test results:

```text
run_id,commit,test,status
101,a1f3c9e,cart > remove item,fail
102,a1f3c9e,cart > remove item,pass
```

- `parseHistoryCsv(text)` reads it. Columns are found by header name (any order). `status` is `pass`, `fail` or `skip` (case-insensitive). Any malformed row throws an error with its line number.
- `findFlakyTests(rows)` returns every test that is flaky on at least one commit: on that **same commit** it has at least one `pass` and at least one `fail`. For each, report the flaky commits, total passes and fails, and the fail rate. Sort by number of flaky commits (descending), then fail rate (descending), then name.

## Examples

With [samples/13-history.csv](samples/13-history.csv):

- `cart > remove item` fails and passes on `a1f3c9e`, and again on `b7d2e41`: flaky on 2 commits.
- `cart > checkout total includes tax` fails on every run of `a1f3c9e` and passes on `b7d2e41`: **not flaky**. It was a real bug, fixed in the next commit.
- `search > filters by price` fails once and is skipped once on `b7d2e41`, then passes and fails on `c0e88aa`: flaky on 1 commit.

## Constraints

- Simple CSV: no quoted fields and no commas inside values. Say this assumption out loud; for real exports use a CSV library.
- Skipped results are ignored for flakiness and for the fail rate.
- Blank lines and Windows line endings (`\r\n`) are allowed.

## Hints

<details><summary>Hints</summary>

- The key idea is the definition. "Failed sometimes" is not flaky; the code might have changed. "Passed and failed **on the same code**" is the useful signal. That is why the commit is part of the key.
- Group by `(test, commit)` with a `Map` whose value is `{ pass: boolean, fail: boolean }`. A composite key can be a string joined with a separator that cannot appear in names, such as `\u0000`.
- Keep a second map of totals per test for the fail rate.
- Parse defensively. A row with `status=passed` silently ignored would hide exactly the data you are looking for.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/13-flaky-from-history.ts](solutions/13-flaky-from-history.ts)

1. Parse the header, find each required column's index, and throw `missing column "test"` if one is absent.
2. For each data row, check the cell count and the status, and include the line number in the error.
3. One pass over the rows fills `perCommit` (seen pass / seen fail) and `totals` (counts).
4. A second pass over `perCommit` collects commits where both flags are true, grouped by test.
5. Build the result objects and sort with a chained comparator: `b.flakyCommits.length - a.flakyCommits.length || b.failRate - a.failRate || a.test.localeCompare(b.test)`.

```ts
export function findFlakyTests(rows: readonly HistoryRow[]): FlakyTest[] {
  const perCommit = new Map<string, { pass: boolean; fail: boolean }>();
  const totals = new Map<string, { passes: number; fails: number }>();

  for (const r of rows) {
    if (r.status === 'skip') continue;
    const key = `${r.test}\u0000${r.commit}`;
    const seen = perCommit.get(key) ?? { pass: false, fail: false };
    seen[r.status] = true;
    perCommit.set(key, seen);
    const t = totals.get(r.test) ?? { passes: 0, fails: 0 };
    if (r.status === 'pass') t.passes++;
    else t.fails++;
    totals.set(r.test, t);
  }

  const flaky = new Map<string, string[]>();
  for (const [key, seen] of perCommit) {
    if (!(seen.pass && seen.fail)) continue;
    const [test, commit] = key.split('\u0000');
    flaky.set(test, [...(flaky.get(test) ?? []), commit]);
  }

  return [...flaky]
    .map(([test, flakyCommits]) => {
      const { passes, fails } = totals.get(test) as { passes: number; fails: number };
      return { test, flakyCommits, passes, fails, failRate: Math.round((fails / (passes + fails)) * 1000) / 10 };
    })
    .sort((a, b) => b.flakyCommits.length - a.flakyCommits.length || b.failRate - a.failRate || a.test.localeCompare(b.test));
}
```

(`HistoryRow` and `FlakyTest` are the interfaces defined at the top of the solution file.)

</details>

## Complexity

O(n) time to parse and group n rows, plus O(f log f) to sort f flaky tests. O(n) space in the worst case (every row a new test/commit pair).

## The tests you'd write

| Case | Why |
|---|---|
| Pass and fail on the same commit | The definition, positive case |
| Fail on one commit, pass on the next | Not flaky: the most important negative case |
| Always failing | A real failure, not flaky |
| Skip plus pass | Skips ignored |
| Same test flaky on two commits, stable on a third | Commits tracked separately; fail rate over all runs |
| Ranking order | Sort keys in the right priority |
| Columns in a different order, uppercase status | Header-based parsing, case-insensitive status |
| `\r\n` line endings and blank lines | Real exports from Windows tools |
| Missing column, unknown status, wrong cell count | Errors name the problem and the line |
| No rows | Empty result, no crash |

From [solutions/13-flaky-from-history.test.ts](solutions/13-flaky-from-history.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findFlakyTests, parseHistoryCsv, type HistoryRow } from './13-flaky-from-history.ts';

const row = (commit: string, testName: string, status: HistoryRow['status'], runId = 'r'): HistoryRow => ({ runId, commit, test: testName, status });

test('fail on one commit and pass on the next is NOT flaky (the code changed)', () => {
  assert.deepEqual(findFlakyTests([row('c1', 'cart', 'fail'), row('c2', 'cart', 'pass')]), []);
});
test('unknown status is reported with its line number', () => {
  assert.throws(() => parseHistoryCsv('run_id,commit,test,status\n1,a,t,pass\n2,a,t,passed\n'), /line 3/);
});
```

## Run it

```text
$ npx tsx solutions/13-flaky-from-history.ts samples/13-history.csv
20 rows from samples/13-history.csv, 2 flaky test(s):
  cart > remove item                 flaky on a1f3c9e, b7d2e41  (pass 3 / fail 2, fail rate 40%)
  search > filters by price          flaky on c0e88aa  (pass 3 / fail 2, fail rate 40%)
```

## Follow-ups

- **Same commit is not always the same conditions.** Different runners, browsers or shards can turn an environment problem into apparent flakiness. Add `browser` or `runner` to the key to see whether a test is flaky everywhere or only on one machine.
- **Retries inside one run**: if the report has attempts (task [12](12-test-report-summary.md)), "failed then passed in the same run" is the strongest flakiness signal of all.
- **What do you do with the list?** Quarantine (tag the test so it runs but does not block merges), open a ticket with the history attached, fix the root cause (waits, shared test data, order dependence), then un-quarantine. Track the count of quarantined tests so the list does not only grow.
- **Scale**: for millions of rows, run the same grouping as SQL (`GROUP BY test, commit HAVING bool_or(status='pass') AND bool_or(status='fail')`, PostgreSQL syntax) instead of loading the file into memory.
