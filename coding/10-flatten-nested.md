# 10 Flatten nested arrays and objects

> Flatten nested arrays to a chosen depth, and turn a nested JSON object into path keys like `order.items[0].sku`, the format you want for API assertions and diffs. Level `[2-4]`.

## Problem

1. `flattenArray(input, depth = Infinity)`: flatten nested arrays up to `depth` levels without using `Array.prototype.flat`.
2. `flattenArrayDeep(input)`: flatten all levels without recursion, so very deep input cannot overflow the stack.
3. `flattenObject(obj)`: return a one-level object whose keys are paths: `a.b` for object keys and `a[0]` for array indices. Empty objects and arrays are kept as leaf values. Circular references throw a `TypeError` instead of looping forever.

## Examples

```text
flattenArray([1, [2, [3, [4]]], 5])      -> [1, 2, 3, 4, 5]
flattenArray([1, [2, [3, [4]]]], 1)      -> [1, 2, [3, [4]]]

flattenObject({ order: { id: 7, items: [{ sku: "A1" }, { sku: "B2" }] }, meta: {} })
  -> { "order.id": 7, "order.items[0].sku": "A1", "order.items[1].sku": "B2", "meta": {} }
```

## Constraints

- Keep `null`, `false`, `0` and `""` as values; they are not "empty".
- Treat `Date` as a leaf value.
- An object referenced twice (not in a cycle) is fine and must not be reported as circular.

## Hints

<details><summary>Hints</summary>

- Arrays: recursion is the natural answer. For each item, if it is an array and `depth > 0`, flatten it with `depth - 1`; otherwise push it.
- Iterative version: push items onto a stack in reverse so they pop in order. When you pop an array, push its children (again reversed).
- Objects: a recursive `walk(value, path)`. Build the child path as `path.key` or `path[i]`. Use a `Set` of objects currently being walked to detect cycles; remove the object again when you leave it, otherwise a shared (non-circular) reference looks like a cycle.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/10-flatten.ts](solutions/10-flatten.ts)

1. `flattenArray` recurses with a decreasing depth and rejects negative depth.
2. `flattenArrayDeep` uses an explicit stack. The test builds 50,000 levels of nesting to prove it does not overflow.
3. `flattenObject`:
   - primitives, `null` and `Date` are leaves: write `out[path] = value`;
   - empty `{}` or `[]` are written as leaves so the shape is not silently lost;
   - otherwise mark the object as "in progress", walk each child, then unmark it.

```ts
export function flattenArray<T>(input: readonly Nested<T>[], depth = Infinity): Nested<T>[] {
  if (depth < 0) throw new RangeError('depth must be >= 0');
  const out: Nested<T>[] = [];
  for (const item of input) {
    if (Array.isArray(item) && depth > 0) out.push(...flattenArray(item, depth - 1));
    else out.push(item);
  }
  return out;
}
```

(`Nested<T>` is `T | Nested<T>[]`, defined in the solution file.)

</details>

## Complexity

O(n) time and O(n) space, where n is the total number of values (and containers) in the input. The recursive versions also use O(d) call stack for nesting depth d.

## The tests you'd write

| Case | Why |
|---|---|
| Deep array, default depth | Baseline |
| `depth = 1` and `depth = 0` | Depth handling, including "do nothing" |
| Empty nested arrays `[[], [[]]]` | They disappear |
| Compare to built-in `flat(Infinity)` | Oracle |
| 50,000-deep array in the iterative version | No stack overflow |
| Nested object with arrays of objects | Path format `items[0].sku` |
| Empty `{}` and `[]` | Kept as leaves |
| `null`, `false`, `0`, `""` | Not dropped by a truthiness check |
| `Date` value | Not walked into |
| Circular reference | Throws with the path, does not hang |
| Same object referenced twice | Not a false "circular" |

From [solutions/10-flatten.test.ts](solutions/10-flatten.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flattenObject } from './10-flatten.ts';

test('null, false, 0 and empty string are kept', () => {
  assert.deepEqual(flattenObject({ a: null, b: false, c: 0, d: '' }), { a: null, b: false, c: 0, d: '' });
});
test('circular reference throws instead of hanging', () => {
  const obj: Record<string, unknown> = { name: 'loop' };
  obj.self = obj;
  assert.throws(() => flattenObject(obj), /circular reference at "self"/);
});
test('the same object referenced twice (not circular) is fine', () => {
  const shared = { v: 1 };
  assert.deepEqual(flattenObject({ a: shared, b: shared }), { 'a.v': 1, 'b.v': 1 });
});
```

## Run it

```text
$ npx tsx solutions/10-flatten.ts samples/10-nested.json
array:            [1,[2,[3,[4]]],[],5]
flatten depth 1:  [1,2,[3,[4]],5]
flatten all:      [1,2,3,4,5]
flattenObject:
  orderId = "ord-1001"
  customer.name = "Ana Lima"
  customer.address.city = "Springfield"
  customer.address.zip = "12345"
  items[0].sku = "BOOK-01"
  items[0].qty = 2
  items[1].sku = "PEN-07"
  items[1].qty = 1
  coupons = []
  paid = false
```

## Follow-ups

- **Unflatten**: parse each path back into segments and rebuild the object. A good round-trip property test: `unflatten(flattenObject(x))` deep-equals `x`.
- **Keys that contain dots**: `{"a.b": 1}` and `{a: {b: 1}}` flatten to the same key. Use bracket notation for such keys (`["a.b"]`) or a different separator.
- **Why SDETs care**: flattened paths make API response diffs readable (task [15](15-diff-api-responses.md)) and let you write data-driven assertions such as "these 20 paths must equal these values".
