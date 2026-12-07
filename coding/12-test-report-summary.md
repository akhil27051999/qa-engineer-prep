# 12 Summarise a test report (JUnit XML or JSON)

> Read a CI test report, count passed, failed, flaky and skipped tests, and exit non-zero when anything really failed. A very common practical SDET task. Level `[2-4]`.

## Problem

Your CI job produces a test report. Write a small tool that reads it and prints a summary:

- `parseJUnitXml(xml)` reads every `<testcase>` element from a JUnit-style XML report.
- `parseJsonReport(json)` reads a simple JSON report (format below).
- `summarise(attempts)` returns `total`, `passed`, `flaky`, `failed`, `skipped`, `passRate`, total duration, and the names of failed and flaky tests.
- The command-line run exits with code 1 when at least one test failed, so CI can use it as a gate.

Rules:

- A test is identified by `classname > name`.
- When retries are on, the report holds one `<testcase>` per attempt, so the same test can appear more than once.
- **Passed**: passed on its only attempt (or every attempt). **Flaky**: at least one failed attempt, then the last attempt passed. **Failed**: the last attempt failed. **Skipped**: the last attempt was skipped.
- A `<testcase>` with a `<failure>` or `<error>` child failed; with `<skipped>` it was skipped; otherwise it passed.
- `passRate = (passed + flaky) / (total - skipped)`, as a percentage with one decimal. If nothing ran, it is 0.

JSON format used here (an example format for this exercise, not any specific tool's schema):

```json
{ "tests": [ { "suite": "cart", "name": "remove item",
               "attempts": [ { "status": "failed", "durationMs": 2000 }, { "status": "passed", "durationMs": 900 } ] } ] }
```

## Examples

The two sample files, [samples/12-junit.xml](samples/12-junit.xml) and [samples/12-report.json](samples/12-report.json), describe the same run of 7 tests (9 attempts): 4 passed, 1 flaky (`cart > remove item`), 1 failed on both attempts, 1 skipped.

## Constraints

- No third-party packages for this exercise. Say that in a real framework you would use an XML parser library; a regex reader is acceptable for a known, machine-written report, but it would not cope with arbitrary XML (CDATA, comments containing `<testcase`, namespaces).
- Decode the five standard XML entities (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`) in names.
- `time` is in seconds in JUnit XML; convert to milliseconds.

## Hints

<details><summary>Hints</summary>

- Separate parsing from summarising. Both parsers produce the same `Attempt[]` (`{ id, status, durationMs }`), and one `summarise` works for both. That also makes `summarise` easy to unit test without any XML.
- Group attempts by `id` with a `Map<string, Attempt[]>`. The last attempt decides the final state; "any failed attempt" decides flaky.
- Regex for a test case that is either self-closing or has a body: `/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g`.
- Watch for division by zero when everything is skipped.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/12-test-report-summary.ts](solutions/12-test-report-summary.ts)

1. `parseAttributes` pulls `name="value"` pairs with `matchAll` and decodes entities.
2. `parseJUnitXml` loops over `<testcase>` matches. Status comes from the body: `<failure` or `<error` means failed, `<skipped` means skipped. A `<testcase>` without a `name` throws, because silently skipping it would make the summary lie.
3. `summarise` groups by id, classifies each test by its attempts, sums durations over all attempts, and computes the pass rate.
4. The CLI picks the parser by file extension and sets `process.exitCode = 1` when `failed > 0`. Flaky tests do not fail the gate here, but they are listed so someone fixes them.

```ts
export function summarise(attempts: readonly Attempt[]): Summary {
  const byTest = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const list = byTest.get(a.id);
    if (list) list.push(a);
    else byTest.set(a.id, [a]);
  }

  const s: Summary = { total: byTest.size, passed: 0, flaky: 0, failed: 0, skipped: 0, passRate: 0, durationMs: 0, failedTests: [], flakyTests: [] };
  for (const [id, runs] of byTest) {
    const last = runs[runs.length - 1].status;
    if (last === 'skipped') s.skipped++;
    else if (last === 'failed') {
      s.failed++;
      s.failedTests.push(id);
    } else if (runs.some((r) => r.status === 'failed')) {
      s.flaky++;
      s.flakyTests.push(id);
    } else s.passed++;
  }
  s.durationMs = attempts.reduce((sum, a) => sum + a.durationMs, 0);
  const executed = s.total - s.skipped;
  s.passRate = executed === 0 ? 0 : Math.round(((s.passed + s.flaky) / executed) * 1000) / 10;
  return s;
}
```

</details>

## Complexity

O(n) time and space in the number of attempts (plus the size of the XML text for the regex scan).

## The tests you'd write

| Case | Why |
|---|---|
| One passed, failed, error and skipped test case | Every status mapping, including `<error>` counted as failed |
| Self-closing `<testcase/>` and one with a body | Both XML shapes |
| Entities in names (`a&amp;b`, `x &lt; y`) | Decoding |
| `<system-out>` containing the word "failure" | Status comes from elements, not text search |
| Missing `time` attribute | Defaults to 0, not `NaN` |
| `<testcase>` without `name` | Fails loudly |
| Failed then passed | Flaky |
| Failed on every attempt | Failed, not flaky |
| Passed then failed | Failed (last attempt wins), not flaky |
| Empty report, all skipped | No division by zero, pass rate 0 |
| XML and JSON samples give identical summaries | Both parsers agree |

From [solutions/12-test-report-summary.test.ts](solutions/12-test-report-summary.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJUnitXml, summarise, type Attempt } from './12-test-report-summary.ts';

const at = (id: string, status: Attempt['status'], durationMs = 100): Attempt => ({ id, status, durationMs });

test('<system-out> alone does not make a test fail', () => {
  const [a] = parseJUnitXml('<testcase name="t"><system-out>failure in log text</system-out></testcase>');
  assert.equal(a.status, 'passed');
});
test('passed then failed on a later attempt counts as failed, not flaky', () => {
  const s = summarise([at('a', 'passed'), at('a', 'failed')]);
  assert.equal(s.failed, 1);
  assert.equal(s.flaky, 0);
});
test('all skipped: pass rate 0, not NaN', () => assert.equal(summarise([at('a', 'skipped')]).passRate, 0));
```

## Run it

```text
$ npx tsx solutions/12-test-report-summary.ts samples/12-junit.xml; echo "exit=$?"
report: samples/12-junit.xml
total=7 passed=4 flaky=1 failed=1 skipped=1
pass rate=83.3%  time=8.95s
  FAILED  cart > checkout total includes tax
  FLAKY   cart > remove item
exit=1
```

```text
$ npx tsx solutions/12-test-report-summary.ts samples/12-report.json; echo "exit=$?"
report: samples/12-report.json
total=7 passed=4 flaky=1 failed=1 skipped=1
pass rate=83.3%  time=8.95s
  FAILED  cart > checkout total includes tax
  FLAKY   cart > remove item
exit=1
```

## Follow-ups

- **Several report files** (one per CI shard): parse each, concatenate the attempts, summarise once.
- **Post to chat or a PR comment**: render `formatSummary` as Markdown. Keep the gate (exit code) separate from the notification so a chat outage does not fail the build.
- **Real reporters differ.** Playwright's JSON reporter, for example, marks a test as `flaky` when it fails and then passes on retry, and its JUnit reporter output depends on the Playwright version and options. Check the actual file your tool produces before trusting a parser; keep a real report from CI as a test fixture.
- **Trend over time**: store each summary per build. The next task ([13](13-flaky-tests-from-history.md)) uses that history to find flaky tests across runs.
