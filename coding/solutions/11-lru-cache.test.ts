import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { LRUCache } from './11-lru-cache.ts';

describe('LRUCache', () => {
  test('get returns what was put', () => {
    const c = new LRUCache<string, number>(2);
    c.put('a', 1);
    assert.equal(c.get('a'), 1);
  });
  test('miss returns undefined', () => assert.equal(new LRUCache<string, number>(1).get('x'), undefined));
  test('evicts the least recently used when full', () => {
    const c = new LRUCache<string, number>(2);
    c.put('a', 1);
    c.put('b', 2);
    assert.equal(c.put('c', 3), 'a');
    assert.equal(c.get('a'), undefined);
    assert.deepEqual(c.keys(), ['b', 'c']);
  });
  test('get makes a key recently used, changing who is evicted', () => {
    const c = new LRUCache<string, number>(2);
    c.put('a', 1);
    c.put('b', 2);
    c.get('a');
    assert.equal(c.put('c', 3), 'b');
    assert.deepEqual(c.keys(), ['a', 'c']);
  });
  test('updating an existing key does not evict and refreshes it', () => {
    const c = new LRUCache<string, number>(2);
    c.put('a', 1);
    c.put('b', 2);
    assert.equal(c.put('a', 10), undefined);
    assert.equal(c.size, 2);
    assert.equal(c.put('c', 3), 'b');
    assert.equal(c.get('a'), 10);
  });
  test('has() does not refresh recency', () => {
    const c = new LRUCache<string, number>(2);
    c.put('a', 1);
    c.put('b', 2);
    c.has('a');
    assert.equal(c.put('c', 3), 'a');
  });
  test('capacity 1 keeps only the newest', () => {
    const c = new LRUCache<string, number>(1);
    c.put('a', 1);
    c.put('b', 2);
    assert.deepEqual(c.keys(), ['b']);
  });
  test('stored falsy values are hits, not misses', () => {
    const c = new LRUCache<string, number | null>(2);
    c.put('zero', 0);
    c.put('nil', null);
    assert.equal(c.get('zero'), 0);
    assert.equal(c.get('nil'), null);
    assert.deepEqual(c.keys(), ['zero', 'nil']);
  });
  test('size never exceeds capacity under many writes', () => {
    const c = new LRUCache<number, number>(3);
    for (let i = 0; i < 1000; i++) {
      c.put(i % 7, i);
      assert.ok(c.size <= 3);
    }
  });
  test('invalid capacity rejected', () => {
    for (const bad of [0, -1, 1.5, NaN]) assert.throws(() => new LRUCache(bad), RangeError);
  });
});
