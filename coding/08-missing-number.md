# 08 Find the missing number

> Find the one number missing from 0..n, then the practical version: which build numbers in a range have no test report. Level `[0-2]`.

## Problem

1. `missingNumber(nums)`: `nums` contains n distinct numbers taken from `0..n`, so exactly one is missing. Return it.
2. `findMissingInRange(nums, lo, hi)`: return every integer in `[lo, hi]` that does not appear in `nums`, ascending. The input may be unsorted, contain duplicates, or contain values outside the range.

## Examples

```text
missingNumber([3, 0, 1])                         -> 2
missingNumber([0, 1])                            -> 2
findMissingInRange([105, 101, 101, 103], 100, 106) -> [100, 102, 104, 106]
```

## Constraints

- `missingNumber`: exactly one value is missing; aim for O(1) extra space.
- `findMissingInRange`: `lo` and `hi` are integers with `lo <= hi`; otherwise throw `RangeError`.

## Hints

<details><summary>Hints</summary>

- The sum of `0..n` is `n * (n + 1) / 2`. Subtract the actual sum; what is left is the missing number.
- XOR also works: `a ^ a = 0` and `a ^ 0 = a`. XOR every index and every value together and only the missing number survives. It never builds a large intermediate sum.
- The range version cannot use a sum (more than one value may be missing). Put the input in a `Set`, then walk the range.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/08-missing-number.ts](solutions/08-missing-number.ts)

1. Sum version: start from the expected total and subtract each value.
2. XOR version: start with `n`, then `acc ^= i ^ nums[i]` for each index. Mention that in JavaScript the sum version is safe up to `Number.MAX_SAFE_INTEGER`, which is far beyond any realistic array, but in languages with 32-bit ints the sum can overflow and XOR cannot.
3. Range version: `new Set(nums)`, then a `for` loop from `lo` to `hi` collecting values not in the set.

```ts
export function missingNumber(nums: readonly number[]): number {
  const n = nums.length;
  let expected = (n * (n + 1)) / 2;
  for (const x of nums) expected -= x;
  return expected;
}
```

</details>

## Complexity

- `missingNumber`: O(n) time, O(1) space (both versions). Sorting first would be O(n log n).
- `findMissingInRange`: O(n + r) time and O(n) space, where r = `hi - lo + 1`.

## The tests you'd write

| Case | Why |
|---|---|
| Missing in the middle, missing `0`, missing `n` | The two ends are where formula and loop bounds go wrong |
| Empty input (missing `0`), single element | Smallest inputs |
| Every possible gap position for n = 50, input reversed | Exhaustive for a small n; order does not matter |
| Range: unsorted with duplicates | Practical input is messy |
| Range: values outside `[lo, hi]` | Must be ignored |
| Range: nothing missing, single-value range | Edges |
| `lo > hi`, non-integer bounds | Invalid input throws instead of returning `[]` silently |

From [solutions/08-missing-number.test.ts](solutions/08-missing-number.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findMissingInRange, missingNumber } from './08-missing-number.ts';

test('every position across 0..50', () => {
  for (let gap = 0; gap <= 50; gap++) {
    const nums = Array.from({ length: 51 }, (_, i) => i).filter((x) => x !== gap).reverse();
    assert.equal(missingNumber(nums), gap);
  }
});
test('finds several gaps, unsorted input with duplicates', () => {
  assert.deepEqual(findMissingInRange([105, 101, 101, 103], 100, 106), [100, 102, 104, 106]);
});
test('rejects lo > hi', () => assert.throws(() => findMissingInRange([], 3, 1), RangeError));
```

## Run it

```text
$ npx tsx solutions/08-missing-number.ts samples/08-builds.json
classic [9,6,4,2,3,5,7,0,1] -> missing 8 (xor: 8)
builds with reports: [1201,1202,1204,1205,1205,1208]
builds 1201..1208 with no report: [1203,1206,1207]
```

## Follow-ups

- **One number missing and one duplicated**: use both the sum and the sum of squares, or mark seen indices by negating values.
- **Input is sorted**: binary search for the first index where `nums[i] !== i`, O(log n).
- **Where SDETs use this**: finding gaps in build numbers, test case IDs, or sequence numbers in an event stream (a missing event is often the bug).
