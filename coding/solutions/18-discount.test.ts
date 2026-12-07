import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES, runCase } from './18-discount-cases.ts';
import { applyDiscount as buggy } from './18-discount-buggy.ts';
import { applyDiscount as fixed } from './18-discount-fixed.ts';

describe('fixed applyDiscount meets the spec', () => {
  for (const c of CASES) {
    test(c.name, () => {
      const r = runCase(fixed, c);
      assert.equal(r.actual, r.expected);
    });
  }
});

describe('the case table catches every planted bug in the buggy version', () => {
  test('exactly these cases fail against the buggy code', () => {
    const failing = CASES.map((c) => runCase(buggy, c)).filter((r) => !r.pass).map((r) => r.name);
    assert.deepEqual(failing, [
      'codes are case-insensitive', // bug 1: case-sensitive compare
      'surrounding spaces in code are ignored', // bug 1: no trim
      'FLAT20 at exactly 100', // bug 2: > instead of >=
      'member + SAVE10 stack on the discounted price', // bug 3: 5% of original subtotal
      'member + FLAT20 at exactly 100', // bugs 2 and 3 together
      'negative subtotal is rejected', // bug 4: no input validation
      'NaN subtotal is rejected', // bug 4
    ]);
  });
});
