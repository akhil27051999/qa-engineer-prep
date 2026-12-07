# 06 Remove duplicates, keep order

> Remove repeated values while keeping the first occurrence and the original order, then do the same for objects by a chosen key. Level `[0-2]`.

## Problem

1. `dedupe(items)`: return a new array without duplicates, keeping the first occurrence of each value and the original order.
2. `dedupeStrings(items)`: the same for strings, without using `Set` (some interviewers ask).
3. `dedupeBy(items, keyOf)`: dedupe objects by a key you compute, for example a normalised email.

## Examples

```text
dedupe([3, 1, 3, 2, 1])            -> [3, 1, 2]
dedupe([1, "1", 1])                -> [1, "1"]
dedupeBy(users, u => u.email.trim().toLowerCase())
  users: ana@example.com (id 1), bo@example.com (id 2), " Ana@Example.com" (id 3)
  -> ids [1, 2]
```

## Constraints

- Do not mutate the input.
- Objects with the same content but different identity are different values for `dedupe`; that is why `dedupeBy` exists.

## Hints

<details><summary>Hints</summary>

- `new Set(array)` keeps insertion order, so `[...new Set(items)]` is a complete answer for primitives. Say why it works.
- The "no Set" version uses a lookup object. Create it with `Object.create(null)`, otherwise a value like `"constructor"` is found on `Object.prototype` and wrongly treated as already seen.
- `items.filter((x, i) => items.indexOf(x) === i)` also works but is O(n²). Name it as the slow option.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/06-dedupe.ts](solutions/06-dedupe.ts)

1. `dedupe`: `[...new Set(items)]`. `Set` uses SameValueZero equality: `NaN` equals `NaN`, `1` does not equal `"1"`.
2. `dedupeStrings`: one pass with a prototype-free lookup object and an output array.
3. `dedupeBy`: one pass with a `Set` of computed keys. The caller decides what "the same" means.

```ts
export function dedupeBy<T, K>(items: readonly T[], keyOf: (item: T) => K): T[] {
  const seen = new Set<K>();
  const out: T[] = [];
  for (const item of items) {
    const key = keyOf(item);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}
```

</details>

## Complexity

O(n) time and O(n) space for all three. The `indexOf` filter is O(n²).

## The tests you'd write

| Case | Why |
|---|---|
| `[3, 1, 3, 2, 1]` | Order of first occurrence kept |
| Empty, no duplicates, all duplicates | Edges |
| `1` vs `"1"` | Type-sensitive equality |
| `NaN, NaN` | `NaN !== NaN` breaks naive `indexOf`-style code |
| Input not mutated | Caller's array stays intact |
| Objects with equal content | Documents that `dedupe` compares by reference |
| `"constructor"`, `"toString"` in `dedupeStrings` | Catches the `{}` prototype bug |
| `dedupeBy` with case and whitespace differences | Real test-data cleanup case |

From [solutions/06-dedupe.test.ts](solutions/06-dedupe.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dedupe, dedupeStrings } from './06-dedupe.ts';

test('NaN is treated as equal to NaN', () => assert.equal(dedupe([NaN, NaN]).length, 1));
test('handles keys that exist on Object.prototype', () => {
  assert.deepEqual(dedupeStrings(['constructor', 'toString', 'constructor']), ['constructor', 'toString']);
});
test('does not mutate the input', () => {
  const input = [1, 1, 2];
  dedupe(input);
  assert.deepEqual(input, [1, 1, 2]);
});
```

## Run it

```text
$ npx tsx solutions/06-dedupe.ts samples/06-users.json
emails as given:   ["ana@example.com","bo@example.com","Ana@Example.com","cy@example.com","bo@example.com"]
dedupe (exact):    ["ana@example.com","bo@example.com","Ana@Example.com","cy@example.com"]
dedupeBy (normalised email) keeps ids: [1,2,4]
```

## Follow-ups

- **Keep the last occurrence instead**: iterate from the end, then reverse; or use a `Map` and overwrite.
- **Find the duplicates instead of removing them**: count with a `Map` (task [03](03-char-frequency.md)) and return keys with count > 1. Useful for "no duplicate order IDs in the API response" assertions.
- **Sorted input**: compare each item with the previous one, O(1) extra space.
