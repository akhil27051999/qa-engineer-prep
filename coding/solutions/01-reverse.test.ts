import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { reverseGraphemes, reverseString, reverseStringTwoPointer, reverseWords } from './01-reverse.ts';

describe('reverseString', () => {
  for (const impl of [reverseString, reverseStringTwoPointer]) {
    test(`${impl.name}: basic word`, () => assert.equal(impl('ShopLite'), 'etiLpohS'));
    test(`${impl.name}: empty string`, () => assert.equal(impl(''), ''));
    test(`${impl.name}: single character`, () => assert.equal(impl('a'), 'a'));
    test(`${impl.name}: keeps spaces and punctuation`, () => assert.equal(impl('a b!'), '!b a'));
    test(`${impl.name}: emoji outside the BMP stays whole`, () => assert.equal(impl('ab😀'), '😀ba'));
    test(`${impl.name}: reversing twice gives the input back`, () => {
      const input = 'checkout-api 2.0';
      assert.equal(impl(impl(input)), input);
    });
  }

  test('naive split("") breaks emoji, which is why we use Array.from', () => {
    const naive = 'a😀'.split('').reverse().join('');
    assert.notEqual(naive, '😀a');
    assert.equal(reverseString('a😀'), '😀a');
  });
});

describe('reverseGraphemes', () => {
  test('keeps a combining accent attached to its letter', () => {
    const input = 'café'; // "café" written as e + combining acute accent
    assert.equal(reverseGraphemes(input), 'éfac');
  });
});

describe('reverseWords', () => {
  test('reverses word order', () => assert.equal(reverseWords('add item to cart'), 'cart to item add'));
  test('collapses extra and leading/trailing spaces', () => assert.equal(reverseWords('  hello   world  '), 'world hello'));
  test('tabs and newlines count as separators', () => assert.equal(reverseWords('a\tb\nc'), 'c b a'));
  test('empty and whitespace-only input give empty string', () => {
    assert.equal(reverseWords(''), '');
    assert.equal(reverseWords('   '), '');
  });
  test('single word is unchanged', () => assert.equal(reverseWords('login'), 'login'));
});
