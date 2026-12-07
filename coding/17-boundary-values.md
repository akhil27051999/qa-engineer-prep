# 17 Generate boundary-value test inputs

> Turn a numeric field's valid range into the test inputs boundary value analysis asks for, including decimal steps such as money. Code meets test design. Level `[2-4]`.

## Problem

`boundaryValues({ min, max, step, mode, includeNominal })` returns `{ valid, invalid }`:

- `step` (default 1): the smallest meaningful change, for example `1` for a quantity and `0.01` for a price.
- `mode` (default `'three-value'`):
  - `'two-value'`: each boundary plus its closest neighbour outside the range: `min`, `max` valid; `min - step`, `max + step` invalid.
  - `'three-value'`: also the closest neighbour inside: adds `min + step` and `max - step`.
- `includeNominal` (default true): add one typical value from the middle of the range.
- `valid` is sorted, has no duplicates, and contains only values inside `[min, max]`.
- Throw `RangeError` when `min > max`, `step <= 0`, or any value is not a finite number.

Two-value and three-value boundary value analysis are the two variants described in the ISTQB Foundation syllabus (v4.0).

## Examples

| Field | Range | Step | valid | invalid |
|---|---|---|---|---|
| age | 18..65 | 1 | 18, 19, 41, 64, 65 | 17, 66 |
| discount | 0..0.5 | 0.01 | 0, 0.01, 0.25, 0.49, 0.5 | -0.01, 0.51 |
| pin length | 4..4 | 1 | 4 | 3, 5 |

## Constraints

- No floating-point noise in the output: `0.1 + 0.01` must come out as `0.11`, not `0.11000000000000001`.
- Ranges where `max - min < 2 * step` must not produce duplicates or values outside the range.

## Hints

<details><summary>Hints</summary>

- Build a candidate list, filter to values inside the range, put it through a `Set` to remove duplicates, then sort numerically (`(a, b) => a - b`; the default sort compares as strings).
- Round every computed value to the number of decimal places in `step`. `Number(x.toFixed(decimals))` is enough here.
- The nominal value should land on the step grid: `min + Math.floor((max - min) / step / 2) * step`.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/17-boundary-values.ts](solutions/17-boundary-values.ts)

1. Validate the inputs first; a test-data generator that silently returns garbage is worse than one that throws.
2. `decimalsOf(step)` counts decimals, including the exponent form JavaScript uses for very small numbers (`1e-7`).
3. Candidates are `min`, `max`, the inside neighbours in three-value mode, and the nominal value. Filtering and the `Set` take care of tiny ranges.
4. Invalid values are always `min - step` and `max + step`.

```ts
const d = decimalsOf(step);
const round = (x: number) => Number(x.toFixed(d));
const inRange = (x: number) => x >= min && x <= max;

const candidates = [min, max];
if (mode === 'three-value') candidates.push(round(min + step), round(max - step));
if (includeNominal) candidates.push(round(min + Math.floor((max - min) / step / 2) * step));

const valid = [...new Set(candidates.filter(inRange))].sort((a, b) => a - b);
const invalid = [round(min - step), round(max + step)];
```

(This is the body of `boundaryValues` after input validation.)

</details>

## Complexity

O(1): a fixed, small number of candidates regardless of the size of the range.

## The tests you'd write

| Case | Why |
|---|---|
| 18..65 three-value with nominal | Baseline, exact expected list |
| 1..99 two-value without nominal | Mode and option switches |
| 0.1..0.3 with step 0.01 | Float noise removed |
| `min === max` | One valid value, no duplicates |
| 1..2 | Neighbours overlap; no duplicates, nothing out of range |
| Negative range | Sign handling |
| Property check over many ranges: every valid value inside, every invalid outside, both edges included | Catches whole classes of off-by-one bugs |
| `min > max`, `step` 0 or negative, `Infinity`, `NaN` | Bad input throws |

From [solutions/17-boundary-values.test.ts](solutions/17-boundary-values.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boundaryValues } from './17-boundary-values.ts';

test('money with step 0.01 has no float noise', () => {
  assert.deepEqual(boundaryValues({ min: 0.1, max: 0.3, step: 0.01, includeNominal: false }), {
    valid: [0.1, 0.11, 0.29, 0.3],
    invalid: [0.09, 0.31],
  });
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
```

## Run it

```text
$ npx tsx solutions/17-boundary-values.ts samples/17-fields.json
age          [18..65] step 1
  valid:   18, 19, 41, 64, 65
  invalid: 17, 66
quantity     [1..99] step 1
  valid:   1, 2, 50, 98, 99
  invalid: 0, 100
discount     [0..0.5] step 0.01
  valid:   0, 0.01, 0.25, 0.49, 0.5
  invalid: -0.01, 0.51
pin length   [4..4] step 1
  valid:   4
  invalid: 3, 5
```

## Follow-ups

- **Feed a data-driven test**: loop over `valid` and `invalid` and declare one Playwright test per value inside the loop, with the value in the test title (for example "accepts 18", "rejects 66"), so each value shows up separately in the report.
- **Not only numbers**: string length (0, 1, max, max + 1 characters), dates (end of month, leap day), list sizes (0, 1, many). The same min/max/step idea applies.
- **Inputs that are not on the step grid**: should `0.005` be accepted for a price? That is a spec question; generate it as an extra invalid case if the answer is no.
- **Combine fields**: for several fields, test boundaries of one field while holding the others at nominal values, instead of the full cross product.
