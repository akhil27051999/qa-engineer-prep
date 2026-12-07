# 09 Merge two sorted arrays

> Merge two already-sorted arrays into one sorted array in linear time, then apply it to merging two log streams by timestamp. Level `[2-4]`.

## Problem

1. `mergeSorted(a, b, compare?)`: both inputs are sorted by `compare`. Return one sorted array. When two items compare equal, the one from `a` comes first (a **stable** merge).
2. `mergeInPlace(a, m, b, n)`: the LeetCode variant. `a` has length `m + n`; its first `m` slots hold real values and the rest is free space. Merge `b` into `a` without a new array.

## Examples

```text
mergeSorted([1, 4, 9], [2, 3, 10, 11])  -> [1, 2, 3, 4, 9, 10, 11]
mergeSorted([2, 10], [9])               -> [2, 9, 10]   (numeric, not "10" < "2")

a = [1, 2, 3, 0, 0, 0]; mergeInPlace(a, 3, [2, 5, 6], 3)
a -> [1, 2, 2, 3, 5, 6]
```

## Constraints

- Do not mutate the inputs of `mergeSorted`.
- Target O(n + m) time. `[...a, ...b].sort()` is O((n + m) log(n + m)) and, with the default sort, compares numbers as strings.

## Hints

<details><summary>Hints</summary>

- Two pointers, `i` into `a` and `j` into `b`. Take the smaller head, advance that pointer. When one side runs out, copy the rest of the other.
- Stability: only take from `b` when `b[j]` is strictly less than `a[i]`.
- In-place: fill `a` from the back. The largest remaining value goes in the last free slot, so you never overwrite a value you still need.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/09-merge-sorted.ts](solutions/09-merge-sorted.ts)

1. Default comparator uses `<` and `>`, which compares numbers numerically and ISO-8601 strings correctly.
2. The main loop runs while both sides have items; two short loops copy the tail.
3. The sample merges two log streams (`api` and `worker`) by timestamp, which is exactly how you would line up events from two services when debugging a failed end-to-end test.

```ts
export function mergeSorted<T>(
  a: readonly T[],
  b: readonly T[],
  compare: (x: T, y: T) => number = (x, y) => (x < y ? -1 : x > y ? 1 : 0),
): T[] {
  const out: T[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (compare(b[j], a[i]) < 0) out.push(b[j++]);
    else out.push(a[i++]);
  }
  while (i < a.length) out.push(a[i++]);
  while (j < b.length) out.push(b[j++]);
  return out;
}
```

</details>

## Complexity

- `mergeSorted`: O(n + m) time, O(n + m) space for the output.
- `mergeInPlace`: O(n + m) time, O(1) extra space.

## The tests you'd write

| Case | Why |
|---|---|
| Interleaved values | Baseline |
| One side empty, both empty | Tail-copy loops |
| All of `a` before all of `b` | One pointer finishes early |
| Duplicates across both arrays | Nothing dropped |
| `[2, 10]` and `[9]` | Catches string comparison |
| Equal keys from both sides | Stability: `a` first |
| Inputs unchanged after the call | No mutation |
| Random inputs vs `[...a, ...b].sort((x, y) => x - y)` | Oracle check |
| In-place: `m = 0`, `n = 0` | Edge cases of the back-fill loop |

From [solutions/09-merge-sorted.test.ts](solutions/09-merge-sorted.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeInPlace, mergeSorted } from './09-merge-sorted.ts';

test('numbers compare numerically, not as strings', () => assert.deepEqual(mergeSorted([2, 10], [9]), [2, 9, 10]));
test('stable: equal keys keep a before b', () => {
  const a = [{ k: 1, from: 'a' }];
  const b = [{ k: 1, from: 'b' }];
  assert.deepEqual(mergeSorted(a, b, (x, y) => x.k - y.k).map((x) => x.from), ['a', 'b']);
});
test('a has no real elements', () => {
  const a = [0];
  mergeInPlace(a, 0, [1], 1);
  assert.deepEqual(a, [1]);
});
```

## Run it

```text
$ npx tsx solutions/09-merge-sorted.ts samples/09-logs.json
numbers: [1,2,3,4,9,10,11]
merged log streams (sorted by ISO timestamp):
  2026-03-01T10:00:01.000Z  api     POST /orders 201
  2026-03-01T10:00:02.250Z  worker  order 42 queued
  2026-03-01T10:00:04.500Z  api     GET /orders/42 200
  2026-03-01T10:00:08.900Z  worker  order 42 payment timeout
  2026-03-01T10:00:09.000Z  api     GET /orders/42 500
```

## Follow-ups

- **Merge k sorted arrays**: a min-heap of the k current heads gives O(N log k). Without a heap, merging pairs repeatedly also gives O(N log k).
- **Timestamps in different formats or time zones**: parse to epoch milliseconds before comparing. String comparison only works for ISO-8601 in the same zone with the same precision.
- **Intersection of two sorted arrays**: same two pointers, advance both on equal.
