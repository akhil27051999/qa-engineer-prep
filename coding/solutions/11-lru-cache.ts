import { isMain, readInput } from './lib/cli.ts';

/**
 * Least-recently-used cache with O(1) get and put.
 * A JS Map remembers insertion order, so "touch" = delete + re-insert, and the oldest key is
 * always the first key of the Map. In Java or Python you would use a hash map plus a doubly
 * linked list (or LinkedHashMap / OrderedDict) for the same effect.
 */
export class LRUCache<K, V> {
  readonly #capacity: number;
  readonly #map = new Map<K, V>();

  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError('capacity must be a positive integer');
    this.#capacity = capacity;
  }

  get size(): number {
    return this.#map.size;
  }

  get(key: K): V | undefined {
    if (!this.#map.has(key)) return undefined;
    const value = this.#map.get(key) as V;
    this.#map.delete(key);
    this.#map.set(key, value);
    return value;
  }

  /** Inserts or updates. Returns the evicted key, if any, which makes eviction easy to test. */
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

  has(key: K): boolean {
    return this.#map.has(key); // does not count as a use
  }

  /** Keys from least to most recently used. */
  keys(): K[] {
    return [...this.#map.keys()];
  }
}

type Op = ['put', string, number] | ['get', string];

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/11-lru-ops.json');
  const { capacity, ops } = JSON.parse(text) as { capacity: number; ops: Op[] };
  const cache = new LRUCache<string, number>(capacity);
  console.log(`capacity=${capacity}`);
  for (const op of ops) {
    if (op[0] === 'put') {
      const evicted = cache.put(op[1], op[2]);
      console.log(`put(${op[1]}, ${op[2]})`.padEnd(14) + `evicted=${evicted ?? '-'}`.padEnd(14) + `order=${JSON.stringify(cache.keys())}`);
    } else {
      const value = cache.get(op[1]);
      console.log(`get(${op[1]})`.padEnd(14) + `-> ${value ?? 'miss'}`.padEnd(14) + `order=${JSON.stringify(cache.keys())}`);
    }
  }
}
