# 18 Write tests that find the bugs: discount calculator

> You get a spec and a small function with bugs in it. Write unit tests from the spec that expose every bug. This is the most "SDET" of all coding-round formats. Level `[2-4]`.

## Problem

ShopLite's checkout uses `applyDiscount(subtotal, code, isMember)`. Write tests for it **from the spec**, run them, and report the bugs you find.

**Spec**

1. `subtotal` must be a finite number `>= 0`. Anything else throws `RangeError`.
2. `code` may be `null` or `""`, meaning no code.
3. `SAVE10` takes 10% off the subtotal.
4. `FLAT20` takes 20 off, but only when the subtotal is **100 or more**. Below 100 the code is ignored (no error).
5. Codes are case-insensitive, and surrounding spaces are ignored.
6. Any other code throws `Error("Unknown discount code: <code>")`.
7. Members get an extra 5% off the price **after** the code discount.
8. The result is rounded to the nearest cent.

**The function you are given** ([solutions/18-discount-buggy.ts](solutions/18-discount-buggy.ts)):

```ts
export function applyDiscount(subtotal: number, code: string | null, isMember: boolean): number {
  let total = subtotal;
  if (code === 'SAVE10') {
    total = subtotal * 0.9;
  } else if (code === 'FLAT20') {
    if (subtotal > 100) total = subtotal - 20;
  } else if (code) {
    throw new Error(`Unknown discount code: ${code}`);
  }
  if (isMember) total = total - subtotal * 0.05;
  return Math.round(total * 100) / 100;
}
```

Do not read the code first. Write the test table from the spec, then run it. Reading the code first tends to make you test what it does instead of what it should do.

## Examples

```text
applyDiscount(50, null, false)       -> 50
applyDiscount(50, 'SAVE10', false)   -> 45
applyDiscount(100, 'SAVE10', true)   -> 85.5   (100 * 0.9 * 0.95)
applyDiscount(-10, null, false)      -> throws RangeError
```

## Constraints

- Each test checks one rule, and its name says which.
- Prefer a table of cases (data-driven tests) so adding a case is one line.

## Hints

<details><summary>Hints</summary>

- Go rule by rule. For each rule, write one normal case and the cases at its edges.
- Rule 4 has a boundary: test 100 exactly, just below (99.99) and above.
- Rule 5: lowercase, mixed case, leading/trailing spaces.
- Rule 7 is about **order of operations**. Only a case that combines a code **and** membership can tell "5% of the discounted price" from "5% of the original subtotal".
- Rule 1 is about invalid input: negative, `NaN`. Bugs hide where nobody wrote a test for "should throw".
- Also combine rules (member + FLAT20 at exactly 100). Bugs often appear only when two rules interact.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Files:

- Case table and runner: [solutions/18-discount-cases.ts](solutions/18-discount-cases.ts)
- Tests: [solutions/18-discount.test.ts](solutions/18-discount.test.ts): every case passes on the fixed version, and exactly the expected cases fail on the buggy one.
- What a candidate would write live: [solutions/18-discount-candidate.spec.ts](solutions/18-discount-candidate.spec.ts) (named `.spec.ts` so `npm test` stays green; run it on its own to watch it fail).
- Fixed implementation: [solutions/18-discount-fixed.ts](solutions/18-discount-fixed.ts)

**The four bugs**

| # | Bug | Spec rule | Case that exposes it |
|---|---|---|---|
| 1 | Code compared with `===`: case-sensitive, no trim | 5 | `'save10'` and `' SAVE10 '` throw "Unknown discount code" |
| 2 | `subtotal > 100` instead of `>= 100` | 4 | FLAT20 at exactly 100 returns 100, not 80 |
| 3 | Member discount is 5% of the original subtotal, not of the discounted price | 7 | 100 with SAVE10 as member returns 85, not 85.5 |
| 4 | No input validation | 1 | -10 returns -10 and `NaN` returns `NaN` instead of throwing |

Notice which cases did **not** catch anything: "member only" (190 is correct either way, because with no code the two formulas agree) and "FLAT20 at 150" (far from the boundary). A test suite that only had those would be green while the code is wrong. That is the point of boundary and combination cases.

**The case table** (excerpt from `18-discount-cases.ts`):

```ts
export const CASES: readonly Case[] = [
  { name: 'no code, not a member', subtotal: 50, code: null, member: false, expected: 50 },
  { name: 'codes are case-insensitive', subtotal: 50, code: 'save10', member: false, expected: 45 },
  { name: 'FLAT20 at exactly 100', subtotal: 100, code: 'FLAT20', member: false, expected: 80 },
  { name: 'FLAT20 just below 100 is ignored', subtotal: 99.99, code: 'FLAT20', member: false, expected: 99.99 },
  { name: 'member + SAVE10 stack on the discounted price', subtotal: 100, code: 'SAVE10', member: true, expected: 85.5 },
  { name: 'negative subtotal is rejected', subtotal: -10, code: null, member: false, expected: 'RangeError' },
  { name: 'NaN subtotal is rejected', subtotal: NaN, code: null, member: false, expected: 'RangeError' },
];
```

The full table has 16 cases; `Case` is the interface defined above it in the file.

**The fix:**

```ts
export function applyDiscount(subtotal: number, code: string | null, isMember: boolean): number {
  if (!Number.isFinite(subtotal) || subtotal < 0) {
    throw new RangeError(`subtotal must be a finite number >= 0, got ${subtotal}`);
  }
  const normalised = code?.trim().toUpperCase() ?? '';
  let total = subtotal;
  if (normalised === 'SAVE10') {
    total = subtotal * 0.9;
  } else if (normalised === 'FLAT20') {
    if (subtotal >= 100) total = subtotal - 20;
  } else if (normalised !== '') {
    throw new Error(`Unknown discount code: ${code}`);
  }
  if (isMember) total = total * 0.95;
  return Math.round(total * 100) / 100;
}
```

</details>

## Complexity

Not the point here. Each call is O(1); the test table is linear in the number of cases.

## The tests you'd write

This task *is* the tests. What a strong answer shows:

| Technique | Applied here |
|---|---|
| Equivalence partitions | No code / SAVE10 / FLAT20 / unknown code; member / not member |
| Boundary values | FLAT20 at 99.99, 100, 150; subtotal 0 |
| Invalid input | Negative, `NaN`, unknown code |
| Combinations | Member with each code, member with FLAT20 at the boundary |
| Rounding | 33.33 with SAVE10 gives 30 (29.997 rounded) |
| Spec ambiguity raised | "Is `''` the same as no code?" "Is 99.995 rounded before or after the FLAT20 check?" Ask, do not guess |

The candidate-style file, run against the buggy code:

```ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDiscount } from './18-discount-buggy.ts';

describe('applyDiscount (ShopLite spec)', () => {
  test('no code, not a member: price unchanged', () => assert.equal(applyDiscount(50, null, false), 50));
  test('SAVE10 takes 10% off', () => assert.equal(applyDiscount(50, 'SAVE10', false), 45));
  test('codes are case-insensitive', () => assert.equal(applyDiscount(50, 'save10', false), 45));
  test('FLAT20 applies at exactly 100', () => assert.equal(applyDiscount(100, 'FLAT20', false), 80));
  test('FLAT20 ignored just below 100', () => assert.equal(applyDiscount(99.99, 'FLAT20', false), 99.99));
  test('member 5% stacks on the discounted price', () => assert.equal(applyDiscount(100, 'SAVE10', true), 85.5));
  test('unknown code throws', () => assert.throws(() => applyDiscount(50, 'FREEBIE', false), /Unknown discount code/));
  test('negative subtotal throws RangeError', () => assert.throws(() => applyDiscount(-10, null, false), RangeError));
});
```

## Run it

The full case table against both versions:

```text
$ npx tsx solutions/18-discount-cases.ts
buggy: 9/16 cases pass
  FAIL  codes are case-insensitive                     expected 45, got Error
  FAIL  surrounding spaces in code are ignored         expected 45, got Error
  FAIL  FLAT20 at exactly 100                          expected 80, got 100
  FAIL  member + SAVE10 stack on the discounted price  expected 85.5, got 85
  FAIL  member + FLAT20 at exactly 100                 expected 76, got 95
  FAIL  negative subtotal is rejected                  expected RangeError, got -10
  FAIL  NaN subtotal is rejected                       expected RangeError, got NaN
fixed: 16/16 cases pass
```

The candidate-style tests against the buggy code (first part of the output; the stack traces that follow are cut here):

```text
$ npx tsx --test solutions/18-discount-candidate.spec.ts
▶ applyDiscount (ShopLite spec)
  ✔ no code, not a member: price unchanged (0.602333ms)
  ✔ SAVE10 takes 10% off (0.094625ms)
  ✖ codes are case-insensitive (0.130208ms)
  ✖ FLAT20 applies at exactly 100 (0.819375ms)
  ✔ FLAT20 ignored just below 100 (0.082417ms)
  ✖ member 5% stacks on the discounted price (0.155083ms)
  ✔ unknown code throws (0.285084ms)
  ✖ negative subtotal throws RangeError (0.123125ms)
✖ applyDiscount (ShopLite spec) (3.330584ms)
ℹ tests 8
ℹ suites 1
ℹ pass 4
ℹ fail 4
```

## Follow-ups

- **Money as floats**: `Math.round(x * 100) / 100` is fine for an interview, but real money code usually works in integer cents (or a decimal library) to avoid cases like `1.005` rounding down because it is stored as `1.00499999...`. Mention it; it is a common follow-up.
- **How would you report these bugs?** One bug report per root cause (four, not seven), each with the spec rule, the input, expected vs actual, and the failing test name.
- **Mutation testing** answers "would my tests catch a bug if one were introduced?" by changing the code automatically (`>=` to `>`, `0.95` to `0.05`) and checking that some test fails. Tools such as StrykerJS do this for TypeScript.
- **Which bug is most serious?** Bug 4: a negative total could issue a refund or a negative charge. Bug 2 costs money at exactly the threshold customers aim for. Prioritising by impact is part of the answer.
