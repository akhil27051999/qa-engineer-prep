# Testing fundamentals: labs

> Eight hands-on drills that turn test design techniques into runnable tests: boundaries, decision tables, state machines, pairwise, coverage, mutation, property-based oracles and static analysis. Targets `[0-2]` and `[2-4]`.

Everything runs locally and offline after install. No browser is needed: these labs use the Playwright test runner as a plain TypeScript test runner, plus Python for coverage and pairwise generation.

Checked with Node 26, `@playwright/test` 1.65, TypeScript 7.0, fast-check 4.11, Python 3.14, pytest 9.2 and coverage.py 7.18. Output lines such as timings will differ on your machine.

## One-time setup

```bash
mkdir test-design-lab && cd test-design-lab
npm init -y
npm i -D @playwright/test typescript fast-check
mkdir src tests

python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install pytest coverage allpairspy
```

Run all commands from the `test-design-lab` folder. Tests that do not use the `page` fixture never start a browser, so you do not need `npx playwright install` for this module.

---

## Lab 1: Equivalence partitions and boundary values

**Goal.** Turn a written rule into partition and boundary tests, then prove that boundary tests catch an off-by-one bug that middle values miss.

**Setup.** Create the function under test, `src/shipping.ts`:

```ts
// ShopLite shipping fee in cents for a parcel weight in whole grams.
// Spec: 1-2000 g = 500, 2001-10000 g = 950, 10001-30000 g = 2000. Anything else is rejected.
export function shippingFeeCents(grams: number): number {
  if (!Number.isInteger(grams) || grams < 1 || grams > 30000) {
    throw new RangeError(`weight must be a whole number from 1 to 30000 grams, got ${grams}`);
  }
  if (grams <= 2000) return 500;
  if (grams <= 10000) return 950;
  return 2000;
}
```

**Steps.**

1. On paper, list the partitions: below 1, 1–2000, 2001–10000, 10001–30000, above 30000, not a whole number, not a number.
2. Mark every boundary and its nearest neighbour (2-value BVA): 0/1, 2000/2001, 10000/10001, 30000/30001.
3. Write `tests/shipping.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { shippingFeeCents } from '../src/shipping';

// Two-value boundary analysis: each edge plus its nearest neighbour.
const valid: Array<[number, number]> = [
  [1, 500], [2000, 500],
  [2001, 950], [10000, 950],
  [10001, 2000], [30000, 2000],
];
for (const [grams, fee] of valid) {
  test(`fee for ${grams} g is ${fee}`, () => {
    expect(shippingFeeCents(grams)).toBe(fee);
  });
}

// Invalid partitions: below range, above range, not a whole number, not a number.
const invalid = [0, 30001, 1.5, Number.NaN];
for (const grams of invalid) {
  test(`rejects ${grams} g`, () => {
    expect(() => shippingFeeCents(grams)).toThrow(RangeError);
  });
}
```

4. Write the "middle values only" suite you will compare against, `tests/shipping-weak.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { shippingFeeCents } from '../src/shipping';

// One value from the middle of each partition. Looks fine, misses edges.
test('light parcel', () => expect(shippingFeeCents(1000)).toBe(500));
test('medium parcel', () => expect(shippingFeeCents(5000)).toBe(950));
test('heavy parcel', () => expect(shippingFeeCents(20000)).toBe(2000));
test('too heavy', () => expect(() => shippingFeeCents(50000)).toThrow(RangeError));
```

**Verify.**

```bash
npx playwright test tests/shipping.spec.ts tests/shipping-weak.spec.ts
```

Expected (order and timings vary):

```
  ✓   1 tests/shipping.spec.ts:11:3 › fee for 1 g is 500
  ...
  ✓  10 tests/shipping.spec.ts:19:3 › rejects NaN g
  ...
  14 passed
```

**Break it.** Introduce the classic off-by-one: change `grams <= 2000` to `grams < 2000` in `src/shipping.ts`, then run both suites.

```bash
npx playwright test tests/shipping.spec.ts tests/shipping-weak.spec.ts
```

The boundary suite fails exactly one test, `fee for 2000 g is 500`, with `Expected: 500` and `Received: 950`. The weak suite still passes all four. Put `<=` back before the next lab.

---

## Lab 2: Decision table for pricing rules

**Goal.** Build a full decision table from business rules, write one test per rule, and see which rules a "discounts stack" bug breaks.

**Setup.** `src/pricing.ts`:

```ts
// ShopLite pricing rules:
// R1 Members get 10% off. R2 A valid coupon gives 15% off.
// R3 Discounts do not stack: the larger one wins.
// R4 Shipping is free for members, or when the cart total is 100 or more.
export type Order = { member: boolean; couponValid: boolean; cartTotal: number };
export type Outcome = { discountPct: number; freeShipping: boolean };

export function price(order: Order): Outcome {
  const memberPct = order.member ? 10 : 0;
  const couponPct = order.couponValid ? 15 : 0;
  return {
    discountPct: Math.max(memberPct, couponPct),
    freeShipping: order.member || order.cartTotal >= 100,
  };
}
```

**Steps.**

1. Before reading the test file below, draw the table yourself: 3 conditions, 2³ = 8 rules, 2 actions. Compare with [concepts 8.3](concepts.md#83-decision-table-testing).
2. Write down any question the rules leave open. (Is "100 or more" measured before or after the discount? The code says before.)
3. Create `tests/pricing.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { price } from '../src/pricing';

// Full decision table: 3 yes/no conditions = 2^3 = 8 rules.
//        member coupon cart>=100 | discount free-shipping
const table: Array<[boolean, boolean, boolean, number, boolean]> = [
  [true,  true,  true,  15, true ],
  [true,  true,  false, 15, true ],
  [true,  false, true,  10, true ],
  [true,  false, false, 10, true ],
  [false, true,  true,  15, true ],
  [false, true,  false, 15, false],
  [false, false, true,   0, true ],
  [false, false, false,  0, false],
];

table.forEach(([member, couponValid, big, discountPct, freeShipping], i) => {
  test(`rule ${i + 1}: member=${member} coupon=${couponValid} cart>=100=${big}`, () => {
    const cartTotal = big ? 100 : 99.99;
    expect(price({ member, couponValid, cartTotal })).toEqual({ discountPct, freeShipping });
  });
});
```

Note that the "cart ≥ 100" condition is tested *at* its boundary (100 and 99.99), which combines the decision table with BVA.

**Verify.**

```bash
npx playwright test tests/pricing.spec.ts
```

Expected: `8 passed`.

**Break it.** A developer "simplifies" R3 and lets discounts stack. Replace `Math.max(memberPct, couponPct)` with `memberPct + couponPct` and run again.

Expected: `2 failed`, `6 passed`. The failures are rule 1 and rule 2, the only rules where member **and** coupon are both true. If your suite had tested member and coupon only one at a time, nothing would fail. Restore `Math.max` afterwards.

---

## Lab 3: State transition testing for an order

**Goal.** Generate valid and invalid transition tests from a state table, reaching all transitions coverage (every valid transition plus an attempt at every invalid one).

**Setup.** `src/order.ts`:

```ts
// ShopLite order life cycle.
export type State = 'Created' | 'Paid' | 'Shipped' | 'Delivered' | 'Cancelled';
export type Event = 'pay' | 'ship' | 'deliver' | 'cancel';

const transitions: Record<State, Partial<Record<Event, State>>> = {
  Created:   { pay: 'Paid', cancel: 'Cancelled' },
  Paid:      { ship: 'Shipped', cancel: 'Cancelled' },
  Shipped:   { deliver: 'Delivered' },
  Delivered: {},
  Cancelled: {},
};

export function next(state: State, event: Event): State {
  const target = transitions[state][event];
  if (!target) throw new Error(`invalid transition: ${event} in ${state}`);
  return target;
}
```

**Steps.**

1. Draw the diagram and the 5 × 4 state table from [concepts 8.4](concepts.md#84-state-transition-testing). Count valid cells (5) and invalid cells (15).
2. Create `tests/order.spec.ts`. The expected valid transitions are written by hand from the requirement, not copied from the code:

```ts
import { test, expect } from '@playwright/test';
import { next, type State, type Event } from '../src/order';

// Every valid transition once (0-switch coverage).
const valid: Array<[State, Event, State]> = [
  ['Created', 'pay', 'Paid'],
  ['Created', 'cancel', 'Cancelled'],
  ['Paid', 'ship', 'Shipped'],
  ['Paid', 'cancel', 'Cancelled'],
  ['Shipped', 'deliver', 'Delivered'],
];
for (const [from, event, to] of valid) {
  test(`${from} --${event}--> ${to}`, () => {
    expect(next(from, event)).toBe(to);
  });
}

// Every other cell of the state table must be rejected.
const states: State[] = ['Created', 'Paid', 'Shipped', 'Delivered', 'Cancelled'];
const events: Event[] = ['pay', 'ship', 'deliver', 'cancel'];
const isValid = (s: State, e: Event) => valid.some(([f, ev]) => f === s && ev === e);
for (const s of states) {
  for (const e of events) {
    if (isValid(s, e)) continue;
    test(`invalid: ${e} in ${s}`, () => {
      expect(() => next(s, e)).toThrow('invalid transition');
    });
  }
}
```

**Verify.**

```bash
npx playwright test tests/order.spec.ts
```

Expected: `20 passed` (5 valid + 15 invalid).

**Break it.** Someone adds "customers can cancel shipped orders" without a refund flow. In `src/order.ts`, change the Shipped row to `Shipped: { deliver: 'Delivered', cancel: 'Cancelled' },` and run again.

Expected: `1 failed`, `19 passed`. The failing test is `invalid: cancel in Shipped`. A suite with only the five happy-path transitions would not notice. Revert the change.

---

## Lab 4: Pairwise: from 108 combinations to 12

**Goal.** Generate a pairwise set for a configuration matrix and check independently that every pair is covered.

**Setup.** Activate the virtual environment from the one-time setup (`source .venv/bin/activate`).

**Steps.**

1. Create `pairwise.py`:

```python
from itertools import combinations, product

from allpairspy import AllPairs

parameters = {
    "browser": ["chromium", "firefox", "webkit"],
    "os": ["windows", "macos", "linux"],
    "locale": ["en-US", "de-DE", "ja-JP"],
    "payment": ["card", "paypal", "giftcard", "cod"],
}
names = list(parameters)
values = list(parameters.values())

rows = [list(r) for r in AllPairs(values)]
full = 1
for v in values:
    full *= len(v)

# Independent check: every pair of values for every pair of parameters appears in some row.
missing = []
for (i, a), (j, b) in combinations(enumerate(values), 2):
    for pair in product(a, b):
        if not any((row[i], row[j]) == pair for row in rows):
            missing.append((names[i], pair[0], names[j], pair[1]))

for n, row in enumerate(rows, 1):
    print(f"{n:2}  " + "  ".join(f"{v:9}" for v in row))
print(f"all combinations: {full}  pairwise rows: {len(rows)}  missing pairs: {len(missing)}")
```

2. Read the generated rows. Pick any two parameters (say `locale` and `payment`) and find every one of their 12 value pairs in the table by eye.
3. Think about constraints: which rows would be impossible for a real ShopLite (for example if cash on delivery is not offered in Japan)? `allpairspy` supports a `filter_func` for this; see its README in [links](links.md).

**Verify.**

```bash
python pairwise.py
```

Expected (with allpairspy's current algorithm; the exact rows can differ between versions, the last line should not):

```
 1  chromium   windows    en-US      card
 2  firefox    macos      de-DE      card
 ...
12  chromium   macos      ja-JP      cod
all combinations: 108  pairwise rows: 12  missing pairs: 0
```

**Break it.** Simulate someone trimming the plan by one row "to save time". Change the `rows = ...` line to drop the last row:

```python
rows = [list(r) for r in AllPairs(values)][:-1]
```

Expected last line: `all combinations: 108  pairwise rows: 11  missing pairs: 3`. One row carried three pairs nobody else covered. Revert the change.

---

## Lab 5: Statement, branch and the condition your tool does not show

**Goal.** See 100% statement coverage with missing branches, then 100% branch coverage with an untested condition that a bug can hide in.

**Setup.** In a new folder `covlab` inside `test-design-lab` (keep the virtual environment active):

```bash
mkdir covlab && cd covlab
```

Create `pricing.py`:

```python
def final_price(price: int, is_member: bool, has_coupon: bool) -> int:
    """Members or coupon holders get 10 off."""
    discount = 0
    if is_member or has_coupon:
        discount = 10
    return price - discount
```

Create `test_pricing.py` with one test:

```python
from pricing import final_price


def test_member_gets_discount():
    assert final_price(100, True, False) == 90
```

**Steps.**

1. Measure statement and branch coverage:

```bash
coverage run --branch -m pytest -q
coverage report -m --include=pricing.py
```

2. Add a second test to `test_pricing.py` for the false branch:

```python
def test_no_discount_without_member_or_coupon():
    assert final_price(100, False, False) == 100
```

3. Run the two commands from step 1 again.

**Verify.** After step 1, every statement ran but one branch did not (line 4 never jumped to line 6):

```
Name         Stmts   Miss Branch BrPart  Cover   Missing
--------------------------------------------------------
pricing.py       5      0      2      1    86%   4->6
```

After step 3, the tool reports full coverage:

```
Name         Stmts   Miss Branch BrPart  Cover   Missing
--------------------------------------------------------
pricing.py       5      0      2      0   100%
```

**Break it.** Delete the coupon condition: change `if is_member or has_coupon:` to `if is_member:`. Run the same two commands.

Expected: `2 passed` and still `100%`. Coupon holders lost their discount, and neither the tests nor the coverage report noticed, because `has_coupon` was never `True` in any test. Branch coverage counts the decision, not each condition.

Now add the missing MC/DC test (each condition shown to change the outcome on its own):

```python
def test_coupon_alone_gets_discount():
    assert final_price(100, False, True) == 90
```

Run `coverage run --branch -m pytest -q` again. Expected: `1 failed, 2 passed`. Restore `or has_coupon`, rerun, and you should see `3 passed`. Then `cd ..` back to `test-design-lab`.

---

## Lab 6: Do your tests catch bugs? Hand-rolled mutation testing

**Goal.** Measure test strength instead of coverage, by seeding small bugs (mutants) and checking whether any test fails. Both suites from Lab 1 have 100% statement coverage of `shippingFeeCents`; this lab shows they are not equally good.

**Setup.** Lab 1 files in place, with `src/shipping.ts` restored to `<=`.

**Steps.**

1. Create `mutate.mjs`:

```js
// Hand-rolled mutation testing: change one operator, run the suite, put the code back.
// A mutant is "killed" if at least one test fails. A "survived" mutant is a bug your tests would miss.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const file = 'src/shipping.ts';
const spec = process.argv[2] ?? 'tests/shipping.spec.ts';
const original = readFileSync(file, 'utf8');
const mutants = [
  ['grams < 1', 'grams < 0'],
  ['grams > 30000', 'grams >= 30000'],
  ['grams <= 2000', 'grams < 2000'],
  ['grams <= 10000', 'grams < 10000'],
  ['return 950', 'return 500'],
];

let killed = 0;
try {
  for (const [from, to] of mutants) {
    writeFileSync(file, original.replace(from, to));
    const run = spawnSync('npx', ['playwright', 'test', spec, '--reporter=dot'], { encoding: 'utf8', shell: process.platform === 'win32' });
    const status = run.status === 0 ? 'SURVIVED' : 'killed';
    if (run.status !== 0) killed++;
    console.log(`${status.padEnd(8)}  ${from}  ->  ${to}`);
  }
} finally {
  writeFileSync(file, original);
}
console.log(`mutation score: ${killed}/${mutants.length}`);
```

2. Run it against the weak suite, then against the boundary suite.

**Verify.**

```bash
node mutate.mjs tests/shipping-weak.spec.ts
node mutate.mjs tests/shipping.spec.ts
```

Expected:

```
SURVIVED  grams < 1  ->  grams < 0
SURVIVED  grams > 30000  ->  grams >= 30000
SURVIVED  grams <= 2000  ->  grams < 2000
SURVIVED  grams <= 10000  ->  grams < 10000
killed    return 950  ->  return 500
mutation score: 1/5
killed    grams < 1  ->  grams < 0
killed    grams > 30000  ->  grams >= 30000
killed    grams <= 2000  ->  grams < 2000
killed    grams <= 10000  ->  grams < 10000
killed    return 950  ->  return 500
mutation score: 5/5
```

Open `src/shipping.ts` afterwards: it should be unchanged, because the `finally` block restores it even if a run crashes.

**Break it.** Weaken the boundary suite: in `tests/shipping.spec.ts`, delete `[2000, 500],` from the `valid` array. Run `node mutate.mjs tests/shipping.spec.ts` again. Expected: the `grams <= 2000 -> grams < 2000` mutant now shows `SURVIVED` and the score drops to `4/5`. One missing boundary value, one undetectable bug. Put the line back.

For real projects, a mutation testing tool such as Stryker automates this across a whole codebase.

---

## Lab 7: Oracles without expected values: property-based testing

**Goal.** Test with a metamorphic oracle ("heavier never costs less") and a range oracle ("only published prices exist") instead of hard-coded expected values, and watch the tool shrink a failure to a small counterexample.

**Setup.** Lab 1's `src/shipping.ts` in place. `fast-check` is already installed.

**Steps.**

1. Create `tests/shipping-property.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import fc from 'fast-check';
import { shippingFeeCents } from '../src/shipping';

// No hard-coded expected values here. The oracle is a rule that must always hold.
test('a heavier parcel never costs less (metamorphic oracle)', () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 30000 }), fc.integer({ min: 1, max: 30000 }), (a, b) => {
      const [light, heavy] = a <= b ? [a, b] : [b, a];
      expect(shippingFeeCents(light)).toBeLessThanOrEqual(shippingFeeCents(heavy));
    }),
  );
});

test('every valid weight maps to a published price (range oracle)', () => {
  fc.assert(
    fc.property(fc.integer({ min: 1, max: 30000 }), (grams) => {
      expect([500, 950, 2000]).toContain(shippingFeeCents(grams));
    }),
  );
});
```

2. Each property runs 100 generated inputs by default.

**Verify.**

```bash
npx playwright test tests/shipping-property.spec.ts
```

Expected: `2 passed`.

**Break it.** Introduce a price typo: in `src/shipping.ts` change `return 2000;` to `return 900;`. Run again.

Expected: `2 failed`, with output similar to:

```
    Error: Property failed after 25 tests
    Counterexample: [2001,10001]
    Shrunk 17 time(s)
    ...
    Error: Property failed after 3 tests
    Counterexample: [10001]
    Shrunk 7 time(s)
```

The "after N tests" and "shrunk" counts vary per run because inputs are random. The counterexamples should not: shrinking keeps simplifying a failing input until it cannot get smaller, so you get 2001 and 10001 (in either order), the lightest parcel in the 9.50 band against the lightest in the broken band, and 10001 alone for the range oracle. Note that neither test contains the number 900 or knows the correct heavy price. Restore `return 2000;`.

---

## Lab 8: Static testing: find a bug without running anything

**Goal.** Use the TypeScript compiler as a static analysis tool to find a defect before any test runs, and see that the result depends on configuration.

**Setup.** Create `src/coupon.ts`:

```ts
type Customer = { name: string; coupon?: { percent: number } };

export function couponPercent(customer: Customer): number {
  return customer.coupon.percent;
}
```

**Steps.**

1. Read the code as a reviewer first. What happens for a customer without a coupon?
2. Run the compiler with strict checks and no output files.

**Verify.**

```bash
npx tsc --noEmit --strict src/coupon.ts; echo "exit=$?"
```

Expected:

```
src/coupon.ts(4,10): error TS18048: 'customer.coupon' is possibly 'undefined'.
exit=1
```

The defect was found without a single test: no input data, no environment, no failure. That is static testing.

**Break it.** Turn the strict checks off:

```bash
npx tsc --noEmit --strict false src/coupon.ts; echo "exit=$?"
```

Expected: no error, `exit=0`. The defect is still there; the tool just stopped looking. Recent TypeScript versions (this lab was checked on 7.0) treat `strict` as on by default, while TypeScript 5.x and older defaulted it to off, so check `tsconfig.json` on real projects rather than assuming. Fix the code with `return customer.coupon?.percent ?? 0;` and confirm the strict command now exits with `exit=0`.

---

Back to [concepts](concepts.md) · Quick reference: [cheatsheet.md](cheatsheet.md)
