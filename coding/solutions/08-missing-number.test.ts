import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { findMissingInRange, missingNumber, missingNumberXor } from './08-missing-number.ts';

describe('missingNumber', () => {
  for (const impl of [missingNumber, missingNumberXor]) {
    test(`${impl.name}: missing in the middle`, () => assert.equal(impl([3, 0, 1]), 2));
    test(`${impl.name}: missing 0`, () => assert.equal(impl([1, 2]), 0));
    test(`${impl.name}: missing n (the top)`, () => assert.equal(impl([0, 1]), 2));
    test(`${impl.name}: empty input means 0 is missing`, () => assert.equal(impl([]), 0));
    test(`${impl.name}: single element`, () => {
      assert.equal(impl([0]), 1);
      assert.equal(impl([1]), 0);
    });
    test(`${impl.name}: every position across 0..50`, () => {
      for (let gap = 0; gap <= 50; gap++) {
        const nums = Array.from({ length: 51 }, (_, i) => i).filter((x) => x !== gap).reverse();
        assert.equal(impl(nums), gap);
      }
    });
  }
});

describe('findMissingInRange', () => {
  test('finds several gaps, unsorted input with duplicates', () => {
    assert.deepEqual(findMissingInRange([105, 101, 101, 103], 100, 106), [100, 102, 104, 106]);
  });
  test('values outside the range are ignored', () => assert.deepEqual(findMissingInRange([1, 2, 99], 1, 3), [3]));
  test('nothing missing', () => assert.deepEqual(findMissingInRange([1, 2, 3], 1, 3), []));
  test('single-value range', () => assert.deepEqual(findMissingInRange([], 5, 5), [5]));
  test('rejects lo > hi', () => assert.throws(() => findMissingInRange([], 3, 1), RangeError));
  test('rejects non-integer bounds', () => assert.throws(() => findMissingInRange([], 0.5, 2), RangeError));
});
