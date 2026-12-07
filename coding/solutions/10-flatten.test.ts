import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { flattenArray, flattenArrayDeep, flattenObject } from './10-flatten.ts';

describe('flattenArray', () => {
  test('flattens all levels by default', () => assert.deepEqual(flattenArray([1, [2, [3, [4]]], 5]), [1, 2, 3, 4, 5]));
  test('respects depth', () => {
    assert.deepEqual(flattenArray([1, [2, [3, [4]]]], 1), [1, 2, [3, [4]]]);
    assert.deepEqual(flattenArray([1, [2]], 0), [1, [2]]);
  });
  test('empty arrays disappear', () => assert.deepEqual(flattenArray([[], [[]], 1]), [1]));
  test('already flat input is unchanged', () => assert.deepEqual(flattenArray([1, 2]), [1, 2]));
  test('same result as built-in flat(Infinity)', () => {
    const input = [1, [2, [3, [4, [5]]]], [[6]], 7];
    assert.deepEqual(flattenArray(input), input.flat(Infinity));
  });
  test('negative depth rejected', () => assert.throws(() => flattenArray([1], -1), RangeError));
});

describe('flattenArrayDeep (iterative)', () => {
  test('same output as recursive version', () => {
    assert.deepEqual(flattenArrayDeep([1, [2, [3, [4]]], 5]), [1, 2, 3, 4, 5]);
  });
  test('handles 50,000 levels without stack overflow', () => {
    let deep: unknown[] = [1];
    for (let i = 0; i < 50_000; i++) deep = [deep];
    assert.deepEqual(flattenArrayDeep(deep), [1]);
  });
});

describe('flattenObject', () => {
  test('nested objects and arrays become path keys', () => {
    assert.deepEqual(flattenObject({ order: { id: 7, items: [{ sku: 'A1' }, { sku: 'B2' }] } }), {
      'order.id': 7,
      'order.items[0].sku': 'A1',
      'order.items[1].sku': 'B2',
    });
  });
  test('top-level array of primitives', () => assert.deepEqual(flattenObject({ tags: ['x', 'y'] }), { 'tags[0]': 'x', 'tags[1]': 'y' }));
  test('empty object and array are kept as leaves', () => {
    assert.deepEqual(flattenObject({ meta: {}, list: [] }), { meta: {}, list: [] });
  });
  test('null, false, 0 and empty string are kept', () => {
    assert.deepEqual(flattenObject({ a: null, b: false, c: 0, d: '' }), { a: null, b: false, c: 0, d: '' });
  });
  test('Date is a leaf, not walked into', () => {
    const when = new Date('2026-01-01T00:00:00Z');
    assert.deepEqual(flattenObject({ when }), { when });
  });
  test('empty input gives empty output', () => assert.deepEqual(flattenObject({}), {}));
  test('circular reference throws instead of hanging', () => {
    const obj: Record<string, unknown> = { name: 'loop' };
    obj.self = obj;
    assert.throws(() => flattenObject(obj), /circular reference at "self"/);
  });
  test('the same object referenced twice (not circular) is fine', () => {
    const shared = { v: 1 };
    assert.deepEqual(flattenObject({ a: shared, b: shared }), { 'a.v': 1, 'b.v': 1 });
  });
});
