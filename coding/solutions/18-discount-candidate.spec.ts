// What a candidate might write in the interview, run against the buggy code.
// Named *.spec.ts (not *.test.ts) so `npm test` stays green; run it on its own to watch it fail.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDiscount } from './18-discount-buggy.ts';

describe('applyDiscount (ShopLite spec)', () => {
  test('no code, not a member: price unchanged', () => assert.equal(applyDiscount(50, null, false), 50));
  test('SAVE10 takes 10% off', () => assert.equal(applyDiscount(50, 'SAVE10', false), 45));
  test('codes are case-insensitive', () => assert.equal(applyDiscount(50, 'save10', false), 45));
  test('FLAT20 applies at exactly 100', () => assert.equal(applyDiscount(100, 'FLAT20', false), 80));
  test('FLAT20 ignored just below 100', () => assert.equal(applyDiscount(99.99, 'FLAT20', false), 99.99));
  test('member 5% stacks on the discounted price', () => assert.equal(applyDiscount(100, 'SAVE10', true), 85.5));
  test('unknown code throws', () => assert.throws(() => applyDiscount(50, 'FREEBIE', false), /Unknown discount code/));
  test('negative subtotal throws RangeError', () => assert.throws(() => applyDiscount(-10, null, false), RangeError));
});
