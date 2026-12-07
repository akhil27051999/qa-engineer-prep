import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { diffJson, formatDiff, VOLATILE_KEYS } from './15-json-diff.ts';

describe('diffJson', () => {
  test('identical values give no differences', () => {
    assert.deepEqual(diffJson({ a: [1, { b: 'x' }] }, { a: [1, { b: 'x' }] }), []);
  });
  test('key order does not matter', () => assert.deepEqual(diffJson({ a: 1, b: 2 }, { b: 2, a: 1 }), []));
  test('changed primitive reports path and both values', () => {
    assert.deepEqual(diffJson({ order: { total: 20 } }, { order: { total: 21.6 } }), [
      { path: 'order.total', kind: 'changed', expected: 20, actual: 21.6 },
    ]);
  });
  test('added and removed keys', () => {
    assert.deepEqual(diffJson({ a: 1 }, { b: 2 }), [
      { path: 'a', kind: 'removed', expected: 1 },
      { path: 'b', kind: 'added', actual: 2 },
    ]);
  });
  test('a key present with null is not the same as a missing key', () => {
    assert.deepEqual(diffJson({ coupon: null }, {}), [{ path: 'coupon', kind: 'removed', expected: null }]);
  });
  test('type change is one entry: "42" vs 42', () => {
    assert.deepEqual(diffJson({ qty: 42 }, { qty: '42' }), [{ path: 'qty', kind: 'changed', expected: 42, actual: '42' }]);
  });
  test('object vs array is a type change', () => {
    assert.equal(diffJson({ items: {} }, { items: [] })[0].kind, 'changed');
  });
  test('arrays compared by index, extra items reported as added', () => {
    assert.deepEqual(diffJson([1, 2], [1, 3, 4]), [
      { path: '[1]', kind: 'changed', expected: 2, actual: 3 },
      { path: '[2]', kind: 'added', actual: 4 },
    ]);
  });
  test('root primitive change', () => assert.deepEqual(diffJson(1, 2), [{ path: '', kind: 'changed', expected: 1, actual: 2 }]));
  test('ignoreKeys skips volatile fields at every depth', () => {
    const a = { id: 1, createdAt: '2026-01-01', items: [{ id: 'x', sku: 'A' }] };
    const b = { id: 2, createdAt: '2026-02-02', items: [{ id: 'y', sku: 'A' }] };
    assert.deepEqual(diffJson(a, b, { ignoreKeys: VOLATILE_KEYS }), []);
  });
  test('ignoreKeys does not hide real changes next to volatile fields', () => {
    const diffs = diffJson({ id: 1, status: 'paid' }, { id: 2, status: 'pending' }, { ignoreKeys: ['id'] });
    assert.deepEqual(diffs.map((d) => d.path), ['status']);
  });
  test('ignorePaths with [*] wildcard', () => {
    const a = { items: [{ lineId: 'a', qty: 1 }, { lineId: 'b', qty: 2 }] };
    const b = { items: [{ lineId: 'c', qty: 1 }, { lineId: 'd', qty: 3 }] };
    assert.deepEqual(diffJson(a, b, { ignorePaths: ['items[*].lineId'] }).map((d) => d.path), ['items[1].qty']);
  });
  test('ignorePaths is exact, not a prefix match', () => {
    assert.deepEqual(diffJson({ meta: 1, metadata: 1 }, { meta: 2, metadata: 2 }, { ignorePaths: ['meta'] }).map((d) => d.path), ['metadata']);
  });
});

describe('formatDiff', () => {
  test('one line per difference with +, - and ~ markers', () => {
    assert.equal(formatDiff(diffJson({ a: 1, b: 2 }, { b: 3, c: 4 })), '- a: 1\n~ b: 2 -> 3\n+ c: 4');
  });
  test('empty diff says so', () => assert.equal(formatDiff([]), 'no differences'));
});
