import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBrackets, isBalanced } from './07-valid-brackets.ts';

describe('isBalanced', () => {
  for (const ok of ['', '()', '()[]{}', '{[()]}', '(a + b) * [c]', 'no brackets at all']) {
    test(`valid: ${JSON.stringify(ok)}`, () => assert.equal(isBalanced(ok), true));
  }
  for (const bad of ['(', ')', '(]', '([)]', '(()', '())', '}{']) {
    test(`invalid: ${JSON.stringify(bad)}`, () => assert.equal(isBalanced(bad), false));
  }
  test('deep nesting does not overflow (iterative, not recursive)', () => {
    const deep = '('.repeat(100_000) + ')'.repeat(100_000);
    assert.equal(isBalanced(deep), true);
  });
});

describe('checkBrackets error position', () => {
  test('unexpected closer points at the closer', () => assert.deepEqual(checkBrackets('(]'), { valid: false, errorAt: 1 }));
  test('crossed pair points at the first wrong closer', () => assert.equal(checkBrackets('([)]').errorAt, 2));
  test('unclosed opener points at the earliest unclosed one', () => assert.equal(checkBrackets('x(()').errorAt, 1));
  test('stray closer at the start', () => assert.equal(checkBrackets(')(').errorAt, 0));
  test('valid input has null position', () => assert.deepEqual(checkBrackets('{}'), { valid: true, errorAt: null }));
});
