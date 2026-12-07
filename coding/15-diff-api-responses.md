# 15 Diff two API responses, ignoring volatile fields

> Compare an expected and an actual JSON response, report every difference by path, and ignore fields that change on every call (ids, timestamps, request ids). The core of contract and regression checks. Level `[4-5]`.

## Problem

`diffJson(expected, actual, options)` returns a list of differences:

```ts
{ path: 'items[0].qty', kind: 'changed', expected: 2, actual: '2' }
{ path: 'currency', kind: 'added', actual: 'USD' }
{ path: 'customer.tier', kind: 'removed', expected: 'gold' }
```

Rules:

- Paths use `a.b` for object keys and `a[0]` for array indices. The root is `''`.
- Object key order does not matter. Arrays are compared index by index (order matters).
- A type change (number vs string, object vs array, value vs `null`) is one `changed` entry at that path, not a cascade of nested differences.
- A key present with value `null` is different from a missing key.
- `ignoreKeys`: key names to skip at any depth (for example `id`, `createdAt`).
- `ignorePaths`: exact paths to skip; `[*]` matches any array index (for example `items[*].lineId`). Exact means `meta` does not also ignore `metadata`.

`formatDiff(diffs)` prints one line per difference: `+` added, `-` removed, `~` changed.

## Examples

Comparing [samples/15-expected.json](samples/15-expected.json) with [samples/15-actual.json](samples/15-actual.json), ignoring the volatile keys and `meta.serverRegion`, finds four real differences: a removed `customer.tier`, `qty` that changed from number `2` to string `"2"`, a changed `meta.apiVersion`, and a new `currency` field. The different `id`, `createdAt` and `requestId` values are ignored.

## Constraints

- Inputs are parsed JSON (`null`, boolean, number, string, array, plain object). No `undefined`, `Date` or functions.
- Compare numbers with `Object.is` semantics, so `NaN` is not reported against `NaN` (it cannot come from JSON anyway, but the choice should be deliberate).

## Hints

<details><summary>Hints</summary>

- One recursive `walk(expected, actual, path)`. Order of checks: ignored path? missing on one side (added/removed)? different types (changed)? same type: recurse into arrays and objects, or compare primitives.
- `typeof null` and `typeof []` are both `"object"`. Write a `kindOf` helper that returns `null`, `array` or `typeof` value.
- For objects, walk the union of both key sets. Use `Object.hasOwn` to tell "missing" from "present but `null`".
- Turn each ignore path into a regular expression once, up front. Escape the dots, and replace `[*]` with `\[\d+\]`.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/15-json-diff.ts](solutions/15-json-diff.ts)

1. `kindOf` normalises `null` and arrays.
2. `pathMatcher` compiles ignore patterns into anchored regexes (`^...$`), which is what makes them exact.
3. `walk` handles added and removed first, then type changes, then recurses. Ignored keys are skipped when iterating object keys, so they are ignored at any depth.
4. The CLI exits with code 1 when there are differences, so it can gate a CI job that compares a staging response with a stored "golden" response.

```ts
const walk = (a: Json | undefined, b: Json | undefined, path: string): void => {
  if (path && isIgnoredPath(path)) return;
  if (a === undefined) return void out.push({ path, kind: 'added', actual: b });
  if (b === undefined) return void out.push({ path, kind: 'removed', expected: a });
  const ka = kindOf(a);
  if (ka !== kindOf(b)) return void out.push({ path, kind: 'changed', expected: a, actual: b });

  if (ka === 'array') {
    const x = a as Json[];
    const y = b as Json[];
    for (let i = 0; i < Math.max(x.length, y.length); i++) walk(x[i], y[i], `${path}[${i}]`);
  } else if (ka === 'object') {
    const x = a as Record<string, Json>;
    const y = b as Record<string, Json>;
    const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
    for (const key of keys) {
      if (ignoreKeys.has(key)) continue;
      walk(Object.hasOwn(x, key) ? x[key] : undefined, Object.hasOwn(y, key) ? y[key] : undefined, path ? `${path}.${key}` : key);
    }
  } else if (!Object.is(a, b)) {
    out.push({ path, kind: 'changed', expected: a, actual: b });
  }
};
```

(This is the inner function of `diffJson`; `out`, `ignoreKeys` and `isIgnoredPath` are set up just above it in the solution file.)

</details>

## Complexity

O(n) time in the total number of values in both documents, times the number of ignore patterns checked per path. O(d) recursion depth for nesting depth d, plus the output list.

## The tests you'd write

| Case | Why |
|---|---|
| Identical documents; same keys in a different order | No false positives |
| Changed nested primitive | Path and both values reported |
| Added and removed keys | Both directions |
| `{coupon: null}` vs `{}` | Null is not missing |
| `42` vs `"42"` | The type-drift bug that slips past loose comparisons |
| Object vs array | One entry, not a cascade |
| Arrays with an extra element | Index-based comparison |
| Root primitives | Path `''` handled |
| Volatile keys at several depths | `ignoreKeys` works everywhere |
| Volatile key next to a real change | Ignoring does not hide real differences |
| `items[*].lineId` | Wildcard matching |
| Ignore `meta` but not `metadata` | Exact match, not prefix |
| `formatDiff` output | Readable report |

From [solutions/15-json-diff.test.ts](solutions/15-json-diff.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffJson } from './15-json-diff.ts';

test('type change is one entry: "42" vs 42', () => {
  assert.deepEqual(diffJson({ qty: 42 }, { qty: '42' }), [{ path: 'qty', kind: 'changed', expected: 42, actual: '42' }]);
});
test('ignoreKeys does not hide real changes next to volatile fields', () => {
  const diffs = diffJson({ id: 1, status: 'paid' }, { id: 2, status: 'pending' }, { ignoreKeys: ['id'] });
  assert.deepEqual(diffs.map((d) => d.path), ['status']);
});
test('ignorePaths is exact, not a prefix match', () => {
  assert.deepEqual(diffJson({ meta: 1, metadata: 1 }, { meta: 2, metadata: 2 }, { ignorePaths: ['meta'] }).map((d) => d.path), ['metadata']);
});
```

## Run it

```text
$ npx tsx solutions/15-json-diff.ts samples/15-expected.json samples/15-actual.json; echo "exit=$?"
ignoring keys: id, requestId, createdAt, updatedAt, timestamp, etag; paths: meta.serverRegion
- customer.tier: "gold"
~ items[0].qty: 2 -> "2"
~ meta.apiVersion: "2" -> "3"
+ currency: "USD"
exit=1
```

## Follow-ups

- **Arrays where order does not matter** (search results, tags): compare by a key such as `sku`, or sort both sides by that key before diffing. Ask which arrays are ordered before choosing.
- **Ignore the value but check the shape**: instead of skipping `createdAt`, assert it is a valid ISO-8601 timestamp and `id` matches a pattern. Skipping entirely can hide a field that became `null`.
- **Numbers**: decide whether `12.5` vs `12.50000001` is a difference. Add a tolerance option for computed values.
- **Is this the right tool?** For contract checks, a JSON Schema or an OpenAPI validation checks structure without a golden file. Golden-response diffs are better for "did this refactor change any output?" regression checks.
