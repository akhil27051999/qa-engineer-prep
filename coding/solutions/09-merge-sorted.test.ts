import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeInPlace, mergeSorted } from './09-merge-sorted.ts';

describe('mergeSorted', () => {
  test('interleaves two sorted arrays', () => assert.deepEqual(mergeSorted([1, 3, 5], [2, 4, 6]), [1, 2, 3, 4, 5, 6]));
  test('one side empty', () => {
    assert.deepEqual(mergeSorted([], [1, 2]), [1, 2]);
    assert.deepEqual(mergeSorted([1, 2], []), [1, 2]);
  });
  test('both empty', () => assert.deepEqual(mergeSorted([], []), []));
  test('all of a before all of b', () => assert.deepEqual(mergeSorted([1, 2], [3, 4]), [1, 2, 3, 4]));
  test('duplicates across both arrays are kept', () => assert.deepEqual(mergeSorted([1, 2, 2], [2, 3]), [1, 2, 2, 2, 3]));
  test('negative numbers', () => assert.deepEqual(mergeSorted([-5, 0], [-3, 7]), [-5, -3, 0, 7]));
  test('numbers compare numerically, not as strings', () => assert.deepEqual(mergeSorted([2, 10], [9]), [2, 9, 10]));
  test('stable: equal keys keep a before b', () => {
    const a = [{ k: 1, from: 'a' }];
    const b = [{ k: 1, from: 'b' }];
    assert.deepEqual(mergeSorted(a, b, (x, y) => x.k - y.k).map((x) => x.from), ['a', 'b']);
  });
  test('does not mutate inputs', () => {
    const a = [1, 3];
    const b = [2];
    mergeSorted(a, b);
    assert.deepEqual([a, b], [[1, 3], [2]]);
  });
  test('same result as concat + sort on random inputs', () => {
    for (let run = 0; run < 200; run++) {
      const a = Array.from({ length: run % 7 }, (_, i) => i * 3 - 5).sort((x, y) => x - y);
      const b = Array.from({ length: run % 5 }, (_, i) => i * 2 - 4).sort((x, y) => x - y);
      assert.deepEqual(mergeSorted(a, b), [...a, ...b].sort((x, y) => x - y));
    }
  });
});

describe('mergeInPlace', () => {
  test('LeetCode example', () => {
    const a = [1, 2, 3, 0, 0, 0];
    mergeInPlace(a, 3, [2, 5, 6], 3);
    assert.deepEqual(a, [1, 2, 2, 3, 5, 6]);
  });
  test('a has no real elements', () => {
    const a = [0];
    mergeInPlace(a, 0, [1], 1);
    assert.deepEqual(a, [1]);
  });
  test('b is empty', () => {
    const a = [1];
    mergeInPlace(a, 1, [], 0);
    assert.deepEqual(a, [1]);
  });
});
