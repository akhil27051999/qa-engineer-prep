# Coding rounds for QA Engineers and SDETs

> What SDET coding interviews ask, how to work through a task out loud, and 18 practice tasks with runnable TypeScript solutions and tests. Targets `[0-2]` and `[2-4]` most, with a few `[4-5]` design-heavy tasks.

## What the round looks like

Most SDET coding rounds are a mix of three kinds of task. You rarely get hard algorithm puzzles; you almost always get asked how you would test what you wrote.

| Kind | What it looks like | What they are really checking |
|---|---|---|
| **DSA-lite** | Reverse words, palindrome, anagrams, two-sum, valid brackets, LRU cache | Can you write clean, correct code with the basic data structures (array, string, map, set, stack)? Do you think about edge cases before being asked? |
| **Practical automation task** | Parse a test report, find flaky tests in a CSV, write a retry helper, diff two API responses, check URLs concurrently | Can you write the kind of tooling an automation engineer writes every week? Do you handle bad input, timeouts and async code well? |
| **"Write tests for this function"** | You get a small function (often with bugs) and a spec. Write the tests. | Test design under pressure: equivalence partitions, boundaries, invalid input, and turning a spec into a test table |

An SDET answer always includes tests. Even when the task is "reverse a string", finish by listing the cases you would test and writing a few of them. That habit is the single clearest signal that you are interviewing for a test role and not a generic developer role.

## How to approach any task

1. **Clarify before coding (2 to 3 minutes).** Restate the problem. Ask about input size, empty input, duplicates, case sensitivity, Unicode, invalid input (throw, return null, or ignore?), and the expected output shape. Write the answers down as comments.
2. **Write examples, then tests, before or alongside the code.** Turn the examples into test cases first: one normal case, the edges (empty, one element, all the same, boundary values), and the invalid cases. Interviewers like seeing a test table appear before the implementation.
3. **Say the simple solution first.** "The brute force is O(n²): check every pair. I can do it in O(n) with a map." Then write the better one if time allows. A working simple solution beats a broken clever one.
4. **Talk while you code.** Name what each variable means and why you chose the data structure. Silence for five minutes makes the interviewer guess, and they usually guess badly.
5. **Run your tests by hand.** Walk one normal and one edge case through the code line by line. Fix what you find without being defensive about it.
6. **Close with complexity and follow-ups.** State time and space. Then mention what you would add with more time: input validation, a property-based test, logging, a timeout.

## Complexity basics

Big-O describes how cost grows as input grows. You need to state it, not prove it.

| Notation | Name | Typical example in these tasks |
|---|---|---|
| O(1) | Constant | Map lookup, LRU `get`/`put` |
| O(log n) | Logarithmic | Binary search in a sorted array |
| O(n) | Linear | One pass with a map (two-sum, frequency count) |
| O(n log n) | Linearithmic | Sorting, or sorting each word in group-anagrams |
| O(n²) | Quadratic | Nested loops over the same array (brute-force two-sum) |

Rules of thumb:

- Two nested loops over the input usually mean O(n²). A `Map` or `Set` lookup usually turns that into O(n).
- Space counts too. A map that stores every element is O(n) extra space. Say so.
- `array.includes`, `indexOf` and `shift` are O(n) each. Calling them inside a loop hides an O(n²).
- For async tasks (URL checker, retry), "complexity" also means wall-clock time: total time ≈ number of requests ÷ concurrency × typical latency.

## Task index

| # | Task | Level | Kind |
|---|---|---|---|
| 01 | [Reverse a string and reverse words](01-reverse-string-and-words.md) | `[0-2]` | DSA-lite |
| 02 | [Palindrome check](02-palindrome.md) | `[0-2]` | DSA-lite |
| 03 | [Character frequency and first non-repeating character](03-char-frequency.md) | `[0-2]` | DSA-lite |
| 04 | [Group anagrams](04-group-anagrams.md) | `[2-4]` | DSA-lite |
| 05 | [Two-sum](05-two-sum.md) | `[0-2]` | DSA-lite |
| 06 | [Remove duplicates, keep order](06-remove-duplicates.md) | `[0-2]` | DSA-lite |
| 07 | [Valid brackets](07-valid-brackets.md) | `[0-2]` | DSA-lite |
| 08 | [Find the missing number](08-missing-number.md) | `[0-2]` | DSA-lite |
| 09 | [Merge two sorted arrays](09-merge-sorted-arrays.md) | `[2-4]` | DSA-lite |
| 10 | [Flatten nested arrays and objects](10-flatten-nested.md) | `[2-4]` | DSA-lite |
| 11 | [LRU cache](11-lru-cache.md) | `[4-5]` | DSA-lite, design |
| 12 | [Summarise a test report (JUnit XML or JSON)](12-test-report-summary.md) | `[2-4]` | Practical |
| 13 | [Detect flaky tests from run history](13-flaky-tests-from-history.md) | `[4-5]` | Practical |
| 14 | [Retry helper with exponential backoff](14-retry-with-backoff.md) | `[2-4]` | Practical |
| 15 | [Diff two API responses, ignoring volatile fields](15-diff-api-responses.md) | `[4-5]` | Practical |
| 16 | [Check URLs concurrently with a timeout](16-url-status-checker.md) | `[4-5]` | Practical |
| 17 | [Generate boundary-value test inputs](17-boundary-values.md) | `[2-4]` | Practical, test design |
| 18 | [Write tests that find the bugs: discount calculator](18-write-tests-discount.md) | `[2-4]` | Write tests for this |

Suggested order: `[0-2]` candidates do 01 to 08, then 17 and 18. `[2-4]` candidates do everything up to 14 plus 17 and 18. `[4-5]` candidates should be able to do all of it and discuss the follow-ups in 11, 13, 15 and 16.

## How to run the code

Everything runs from this folder. You need Node.js 20 or newer (verified on Node 26.7.0 with tsx 4.23 and TypeScript 7.0).

```bash
cd coding
npm install
npm test                 # every *.test.ts in solutions/, Node's built-in test runner via tsx
npm run typecheck        # tsc --noEmit over all solutions and tests
```

Run one solution against its sample input, or one test file:

```bash
npx tsx solutions/05-two-sum.ts samples/05-two-sum.json
npx tsx --test solutions/05-two-sum.test.ts
```

Layout:

```text
coding/
  NN-task.md                 problem, hints, walkthrough, tests, real output
  solutions/NN-*.ts          solution; runs its sample when started directly
  solutions/NN-*.test.ts     node:test + node:assert tests (picked up by npm test)
  solutions/lib/cli.ts       tiny helper: "am I the entry file?" and "read the sample"
  samples/                   small input files used by the solutions
```

Tests use only `node:test` and `node:assert/strict`, so there is no test framework to learn. The same ideas map directly to Playwright Test (`test`, `expect`) or Jest.

**Try first, then peek.** Each task hides the hints and the walkthrough in collapsible blocks. Write your own tests before you open the solution file.
