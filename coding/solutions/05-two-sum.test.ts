import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { twoSum, twoSumBrute } from './05-two-sum.ts';

describe('twoSum', () => {
  test('classic example', () => assert.deepEqual(twoSum([2, 7, 11, 15], 9), [0, 1]));
  test('pair not at the start', () => assert.deepEqual(twoSum([3, 2, 4], 6), [1, 2]));
  test('same value used twice needs two elements', () => {
    assert.deepEqual(twoSum([3, 3], 6), [0, 1]);
    assert.equal(twoSum([3], 6), null);
  });
  test('cannot reuse one element', () => assert.equal(twoSum([5, 1], 10), null));
  test('negative numbers and zero', () => {
    assert.deepEqual(twoSum([-3, 4, 3, 90], 0), [0, 2]);
    assert.deepEqual(twoSum([0, 4, 0], 0), [0, 2]);
  });
  test('no pair returns null', () => assert.equal(twoSum([1, 2, 3], 100), null));
  test('empty input returns null', () => assert.equal(twoSum([], 1), null));

  test('matches the brute-force oracle on 500 random arrays', () => {
    let seed = 42; // small deterministic generator so failures are reproducible
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    for (let run = 0; run < 500; run++) {
      const nums = Array.from({ length: Math.floor(rand() * 8) }, () => Math.floor(rand() * 21) - 10);
      const target = Math.floor(rand() * 21) - 10;
      const fast = twoSum(nums, target);
      const slow = twoSumBrute(nums, target);
      assert.equal(fast === null, slow === null, `nums=${JSON.stringify(nums)} target=${target}`);
      if (fast) assert.equal(nums[fast[0]] + nums[fast[1]], target);
    }
  });
});
