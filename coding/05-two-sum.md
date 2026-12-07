# 05 Two-sum

> Find two positions in an array whose values add up to a target. The classic "brute force, then use a map" question, plus a chance to show oracle testing. Level `[0-2]`.

## Problem

`twoSum(nums, target)` returns the indices `[i, j]` with `i < j` of the first pair where `nums[i] + nums[j] === target`, or `null` if there is none. "First" means the pair whose second index `j` is smallest. An element cannot be used twice.

## Examples

| `nums` | `target` | Result |
|---|---|---|
| `[2, 7, 11, 15]` | 9 | `[0, 1]` |
| `[3, 2, 4]` | 6 | `[1, 2]` (not `[0, 0]`) |
| `[3, 3]` | 6 | `[0, 1]` |
| `[1, 2, 3]` | 100 | `null` |

## Constraints

- Integers, may be negative or zero, may repeat.
- Array may be empty.
- Return `null` rather than throwing when there is no pair. (Ask which the interviewer wants.)

## Hints

<details><summary>Hints</summary>

- Brute force: two nested loops, O(n²). Say it out loud, then improve it.
- For each number `x`, you need `target - x`. If you remember every value you have already seen in a `Map` (value to index), the check is O(1).
- Check the map **before** inserting the current number. That is what stops `[3]` with target 6 from pairing 3 with itself.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/05-two-sum.ts](solutions/05-two-sum.ts)

1. Walk `j` from left to right. Look up `target - nums[j]` in `seen`. If found at index `i`, return `[i, j]`.
2. Otherwise store `nums[j] -> j`, but only if the value is not already there, so duplicates keep their earliest index.
3. Keep the brute-force version too. It is slow but obviously correct, which makes it a perfect **test oracle**: generate random arrays and check that both agree.

```ts
export function twoSum(nums: number[], target: number): [number, number] | null {
  const seen = new Map<number, number>();
  for (let j = 0; j < nums.length; j++) {
    const i = seen.get(target - nums[j]);
    if (i !== undefined) return [i, j];
    if (!seen.has(nums[j])) seen.set(nums[j], j);
  }
  return null;
}
```

</details>

## Complexity

- Map version: O(n) time, O(n) space.
- Brute force: O(n²) time, O(1) space.
- If the array is already sorted, two pointers from both ends give O(n) time and O(1) space (but indices then refer to the sorted array).

## The tests you'd write

| Case | Why |
|---|---|
| Classic example | Baseline |
| Pair not at the start (`[3, 2, 4]`, 6) | Catches using the same element twice (`3 + 3`) |
| `[3, 3]`, 6 and `[3]`, 6 | Duplicates allowed, self-pairing not |
| Negatives and zeros (`[0, 4, 0]`, 0) | `0` is falsy; catches `if (seen.get(x))` bugs |
| No pair, empty input | `null` path |
| 500 random arrays compared to brute force | Finds the cases you did not think of; fixed seed so a failure is reproducible |

From [solutions/05-two-sum.test.ts](solutions/05-two-sum.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { twoSum, twoSumBrute } from './05-two-sum.ts';

test('negative numbers and zero', () => {
  assert.deepEqual(twoSum([-3, 4, 3, 90], 0), [0, 2]);
  assert.deepEqual(twoSum([0, 4, 0], 0), [0, 2]);
});

test('matches the brute-force oracle on 500 random arrays', () => {
  let seed = 42;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
  for (let run = 0; run < 500; run++) {
    const nums = Array.from({ length: Math.floor(rand() * 8) }, () => Math.floor(rand() * 21) - 10);
    const target = Math.floor(rand() * 21) - 10;
    const fast = twoSum(nums, target);
    const slow = twoSumBrute(nums, target);
    assert.equal(fast === null, slow === null, `nums=${JSON.stringify(nums)} target=${target}`);
    if (fast) assert.equal(nums[fast[0]] + nums[fast[1]], target);
  }
});
```

## Run it

```text
$ npx tsx solutions/05-two-sum.ts samples/05-two-sum.json
nums=[2,7,11,15] target=9 -> [0,1]
nums=[3,2,4] target=6 -> [1,2]
nums=[3,3] target=6 -> [0,1]
nums=[1,2,3] target=100 -> null
```

## Follow-ups

- **Return all unique value pairs**: use a `Set` of seen values and a `Set` of found pairs keyed as `"min,max"`.
- **Three-sum**: sort, then for each element run two pointers on the rest. O(n²).
- **SDET framing**: "find two line items whose prices add up to the voucher amount" is the same problem in test-data clothing.
- **Why the oracle test matters**: example-based tests only check cases you imagined. Comparing against a slow, simple implementation is a cheap form of property-based testing (libraries such as fast-check automate it).
