import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { boundaryValues } from './17-boundary-values.ts';

describe('boundaryValues', () => {
  test('integer range, 3-value BVA plus nominal', () => {
    assert.deepEqual(boundaryValues({ min: 18, max: 65 }), { valid: [18, 19, 41, 64, 65], invalid: [17, 66] });
  });
  test('2-value BVA without nominal is just the edges', () => {
    assert.deepEqual(boundaryValues({ min: 1, max: 99, mode: 'two-value', includeNominal: false }), { valid: [1, 99], invalid: [0, 100] });
  });
  test('money with step 0.01 has no float noise', () => {
    assert.deepEqual(boundaryValues({ min: 0.1, max: 0.3, step: 0.01, includeNominal: false }), {
      valid: [0.1, 0.11, 0.29, 0.3],
      invalid: [0.09, 0.31],
    });
  });
  test('single-value range (min === max)', () => {
    assert.deepEqual(boundaryValues({ min: 5, max: 5 }), { valid: [5], invalid: [4, 6] });
  });
  test('two-value-wide range does not duplicate or go out of range', () => {
    assert.deepEqual(boundaryValues({ min: 1, max: 2 }), { valid: [1, 2], invalid: [0, 3] });
  });
  test('negative ranges', () => {
    assert.deepEqual(boundaryValues({ min: -10, max: -5 }), { valid: [-10, -9, -8, -6, -5], invalid: [-11, -4] });
  });
  test('every valid value is inside and every invalid value outside the range (property check)', () => {
    for (let min = -20; min <= 20; min += 7) {
      for (let width = 0; width <= 30; width += 3) {
        const max = min + width;
        const { valid, invalid } = boundaryValues({ min, max });
        assert.ok(valid.every((v) => v >= min && v <= max), `valid out of range for [${min}, ${max}]`);
        assert.ok(invalid.every((v) => v < min || v > max), `invalid inside range for [${min}, ${max}]`);
        assert.ok(valid.includes(min) && valid.includes(max));
      }
    }
  });
  test('rejects min > max, zero or negative step, and non-finite input', () => {
    assert.throws(() => boundaryValues({ min: 5, max: 1 }), RangeError);
    assert.throws(() => boundaryValues({ min: 0, max: 1, step: 0 }), RangeError);
    assert.throws(() => boundaryValues({ min: 0, max: 1, step: -1 }), RangeError);
    assert.throws(() => boundaryValues({ min: 0, max: Infinity }), RangeError);
    assert.throws(() => boundaryValues({ min: NaN, max: 1 }), RangeError);
  });
});
