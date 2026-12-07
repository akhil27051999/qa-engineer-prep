import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { isPalindrome, isStrictPalindrome } from './02-palindrome.ts';

describe('isStrictPalindrome', () => {
  test('odd length', () => assert.equal(isStrictPalindrome('level'), true));
  test('even length', () => assert.equal(isStrictPalindrome('abba'), true));
  test('not a palindrome', () => assert.equal(isStrictPalindrome('abca'), false));
  test('empty string counts as a palindrome', () => assert.equal(isStrictPalindrome(''), true));
  test('single character', () => assert.equal(isStrictPalindrome('x'), true));
  test('case matters in strict mode', () => assert.equal(isStrictPalindrome('Level'), false));
  test('differs only in the middle pair', () => assert.equal(isStrictPalindrome('abcxba'), false));
});

describe('isPalindrome (sentence mode)', () => {
  test('ignores case, spaces and punctuation', () => {
    assert.equal(isPalindrome('A man, a plan, a canal: Panama'), true);
  });
  test('digits count', () => assert.equal(isPalindrome('12321'), true));
  test('letters and digits mixed', () => assert.equal(isPalindrome('1a2'), false));
  test('only punctuation is an empty palindrome', () => assert.equal(isPalindrome('!!, .'), true));
  test('non-Latin letters are kept, not stripped', () => {
    assert.equal(isPalindrome('Ана'), true);
    assert.equal(isPalindrome('Ано'), false);
  });
});
