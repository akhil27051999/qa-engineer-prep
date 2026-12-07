import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { groupAnagrams, isAnagram } from './04-group-anagrams.ts';

describe('isAnagram', () => {
  test('true for anagrams', () => assert.equal(isAnagram('listen', 'silent'), true));
  test('case-insensitive', () => assert.equal(isAnagram('Listen', 'Silent'), true));
  test('false when one letter count differs', () => assert.equal(isAnagram('aab', 'abb'), false));
  test('false for different lengths', () => assert.equal(isAnagram('ab', 'abc'), false));
  test('two empty strings are anagrams', () => assert.equal(isAnagram('', ''), true));
  test('a word is an anagram of itself', () => assert.equal(isAnagram('cart', 'cart'), true));
});

describe('groupAnagrams', () => {
  test('groups the classic example in first-seen order', () => {
    assert.deepEqual(groupAnagrams(['eat', 'tea', 'tan', 'ate', 'nat', 'bat']), [
      ['eat', 'tea', 'ate'],
      ['tan', 'nat'],
      ['bat'],
    ]);
  });
  test('empty input gives no groups', () => assert.deepEqual(groupAnagrams([]), []));
  test('no anagrams gives one group per word', () => {
    assert.deepEqual(groupAnagrams(['a', 'b']), [['a'], ['b']]);
  });
  test('duplicates stay in the same group', () => {
    assert.deepEqual(groupAnagrams(['ab', 'ab', 'ba']), [['ab', 'ab', 'ba']]);
  });
  test('case-insensitive grouping keeps original spelling', () => {
    assert.deepEqual(groupAnagrams(['Dusty', 'study']), [['Dusty', 'study']]);
  });
  test('every input word appears exactly once in the output', () => {
    const input = ['stop', 'pots', 'tops', 'opts', 'post', 'spot', 'cart'];
    assert.deepEqual(groupAnagrams(input).flat().sort(), [...input].sort());
  });
});
