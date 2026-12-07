# 11 LRU cache

> Build a least-recently-used cache with O(1) `get` and `put`, then test eviction order properly. Asked as a small design question. Level `[4-5]`.

## Problem

Implement `LRUCache<K, V>` with a fixed `capacity`:

- `get(key)` returns the value or `undefined`, and marks the key as most recently used.
- `put(key, value)` inserts or updates. If the cache is over capacity, evict the least recently used key. Return the evicted key (handy for tests), or `undefined`.
- `has(key)` checks presence **without** changing recency.
- `keys()` returns keys from least to most recently used.
- `capacity` must be a positive integer; otherwise throw `RangeError`.

## Examples

```text
capacity 2
put(a,1)  put(b,2)  get(a) -> 1     order: b, a
put(c,3)  -> evicts b               order: a, c
get(b)    -> undefined
```

## Constraints

- `get` and `put` must be O(1) on average.
- Stored values may be falsy (`0`, `null`); they are hits, not misses.

## Hints

<details><summary>Hints</summary>

- The textbook answer is a hash map plus a doubly linked list: the map finds the node in O(1), the list moves it to the front in O(1).
- In JavaScript a `Map` already remembers insertion order. "Mark as recent" becomes `delete` then `set`, and the least recently used key is `map.keys().next().value`.
- Say both. Use the `Map` version in TypeScript, and explain that in Java you would use `LinkedHashMap` (access order) and in Python `collections.OrderedDict`.
- Check `map.has(key)` rather than `map.get(key) !== undefined`; otherwise a stored `undefined` or a falsy-check bug turns hits into misses.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/11-lru-cache.ts](solutions/11-lru-cache.ts)

1. Private fields `#capacity` and `#map`. The constructor validates capacity.
2. `get`: if present, delete and re-insert to move the key to the "newest" end, then return the value.
3. `put`: delete first if the key exists (so an update refreshes recency and does not grow the size), set, then evict the first key if over capacity.
4. `has` deliberately does not touch order. Write a test for that; it is a common source of surprise.

The `put` method (inside the class in the solution file):

```ts
put(key: K, value: V): K | undefined {
  if (this.#map.has(key)) this.#map.delete(key);
  this.#map.set(key, value);
  if (this.#map.size > this.#capacity) {
    const oldest = this.#map.keys().next().value as K;
    this.#map.delete(oldest);
    return oldest;
  }
  return undefined;
}
```

</details>

## Complexity

O(1) average time for `get`, `put` and `has`. O(capacity) space. `keys()` is O(capacity).

## The tests you'd write

| Case | Why |
|---|---|
| Put then get | Baseline |
| Get on a missing key | Returns `undefined`, no throw |
| Fill to capacity, add one more | Evicts the oldest |
| `get` an old key, then add one more | `get` changes who is evicted (the most-missed case) |
| Update an existing key at capacity | No eviction, size unchanged, key refreshed |
| `has` does not refresh recency | Pins down the documented behaviour |
| Capacity 1 | Smallest valid cache |
| Values `0` and `null` | Falsy values are hits |
| 1,000 random writes, size never above capacity | Invariant check |
| Capacity `0`, `-1`, `1.5`, `NaN` | Invalid construction |

From [solutions/11-lru-cache.test.ts](solutions/11-lru-cache.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LRUCache } from './11-lru-cache.ts';

test('get makes a key recently used, changing who is evicted', () => {
  const c = new LRUCache<string, number>(2);
  c.put('a', 1);
  c.put('b', 2);
  c.get('a');
  assert.equal(c.put('c', 3), 'b');
  assert.deepEqual(c.keys(), ['a', 'c']);
});
test('stored falsy values are hits, not misses', () => {
  const c = new LRUCache<string, number | null>(2);
  c.put('zero', 0);
  c.put('nil', null);
  assert.equal(c.get('zero'), 0);
  assert.equal(c.get('nil'), null);
});
```

## Run it

```text
$ npx tsx solutions/11-lru-cache.ts samples/11-lru-ops.json
capacity=2
put(a, 1)     evicted=-     order=["a"]
put(b, 2)     evicted=-     order=["a","b"]
get(a)        -> 1          order=["b","a"]
put(c, 3)     evicted=b     order=["a","c"]
get(b)        -> miss       order=["a","c"]
put(a, 10)    evicted=-     order=["c","a"]
put(d, 4)     evicted=c     order=["a","d"]
get(c)        -> miss       order=["a","d"]
get(a)        -> 10         order=["d","a"]
```

## Follow-ups

- **Time-to-live (TTL)**: store `{ value, expiresAt }` and treat expired entries as misses. Inject a clock (`now: () => number`) so tests do not sleep.
- **Thread safety**: not an issue in single-threaded JavaScript, but in Java or Python with threads you need a lock around get and put, because both mutate the order.
- **How would you test a cache in a real service?** Hit/miss counters or metrics, a test that the second request is served without calling the backend (a mock or a request counter), and a test that a write invalidates the cached value.
- **Write the linked-list version**: some interviewers insist. Nodes with `prev`/`next`, sentinel head and tail nodes to avoid null checks, and a `Map<K, Node>`.
