import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { charFrequency, firstNonRepeating, topN } from './03-char-frequency.ts';

describe('charFrequency', () => {
  test('counts repeated letters', () => {
    assert.deepEqual(Object.fromEntries(charFrequency('hello')), { h: 1, e: 1, l: 2, o: 1 });
  });
  test('empty string gives an empty map', () => assert.equal(charFrequency('').size, 0));
  test('case-sensitive by default', () => assert.deepEqual(Object.fromEntries(charFrequency('Aa')), { A: 1, a: 1 }));
  test('ignoreCase folds upper and lower case', () => {
    assert.deepEqual(Object.fromEntries(charFrequency('Aa', { ignoreCase: true })), { a: 2 });
  });
  test('ignoreWhitespace drops spaces, tabs and newlines', () => {
    assert.deepEqual(Object.fromEntries(charFrequency('a a\t\na', { ignoreWhitespace: true })), { a: 3 });
  });
  test('emoji counted as one character', () => {
    assert.equal(charFrequency('😀😀').get('😀'), 2);
  });
  test('total of counts equals number of code points', () => {
    const input = 'checkout-api';
    const total = [...charFrequency(input).values()].reduce((a, b) => a + b, 0);
    assert.equal(total, Array.from(input).length);
  });
});

describe('firstNonRepeating', () => {
  test('classic example', () => assert.equal(firstNonRepeating('swiss'), 'w'));
  test('answer is the first unique, not just any unique', () => assert.equal(firstNonRepeating('aabcb'), 'c'));
  test('all repeat gives null', () => assert.equal(firstNonRepeating('aabb'), null));
  test('empty string gives null', () => assert.equal(firstNonRepeating(''), null));
  test('single character', () => assert.equal(firstNonRepeating('z'), 'z'));
  test('unique character at the very end', () => assert.equal(firstNonRepeating('aabbc'), 'c'));
  test('case matters unless ignoreCase', () => {
    assert.equal(firstNonRepeating('aA'), 'a');
    assert.equal(firstNonRepeating('aA', { ignoreCase: true }), null);
  });
});

describe('topN', () => {
  test('most frequent first, ties in first-seen order', () => {
    assert.deepEqual(topN('bbaacd', 3), [['b', 2], ['a', 2], ['c', 1]]);
  });
  test('n larger than distinct count returns all', () => assert.equal(topN('ab', 10).length, 2));
});
