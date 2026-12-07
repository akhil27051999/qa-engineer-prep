# 07 How would you test a shopping cart with coupons and price rules?

> Test design for cart totals: quantity rules, coupons, stacking, minimum spend, tax and rounding. Heavy on equivalence classes, boundaries and decision tables. Targets `[0-2]` and `[2-4]` most.

## The prompt

> "ShopLite's cart supports coupons. There are percentage coupons (e.g. 10% off), fixed coupons (e.g. $5 off), a 'buy 2 get 1 free' rule on some products, and free shipping over $50. Some coupons need a minimum spend, some expire, and only one coupon can be used per order. How would you test the cart?"

## Clarifying questions to ask

1. In what order are rules applied: product promotions first, then coupon, then shipping, then tax? Is free shipping checked before or after the discount?
2. Is tax calculated on the price before or after discount?
3. How is rounding done: per line or on the total? Half-up or half-even (round half to even, "banker's rounding")?
4. Can a fixed coupon make the total negative, or does it stop at $0.00?
5. Is "one coupon per order" enforced on the server? What if two tabs apply different coupons?
6. Are coupons single-use per customer, or limited to N uses in total?
7. Is the coupon code case-sensitive? Are spaces trimmed?
8. Expiry: in which timezone? Inclusive of the end date?
9. Does the cart re-check coupon validity at payment time?
10. What happens to the discount when an item is removed or returned later?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Wrong total | High | Lost money or angry customers |
| Rules combine in an unintended way (stacking) | High | Coupon + promotion + free shipping = negative margin |
| Coupon abuse (reused, shared, brute-forced) | High | Real money lost |
| Rounding differences between cart, payment and invoice | Medium | Off by a cent; accounting mismatch |
| Expiry wrong by timezone | Medium | Coupons dying early or living late |
| Cart and checkout totals disagree | High | Trust; possible chargebacks |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Each rule alone: 10% coupon, $5 coupon, buy 2 get 1 free, free shipping.
- Rules together, using a decision table (below).
- Remove the coupon; total returns to the original.
- Change quantity after applying a coupon; discount recalculated.
- Coupon shown on cart, checkout, payment amount, order record, email and invoice with the same value.

**Decision table: which discounts apply** (example rules; confirm with the product owner)

| Case | Subtotal ≥ min spend | Coupon valid | B2G1 items | Expected |
|---|---|---|---|---|
| 1 | Yes | Yes | No | Coupon applied |
| 2 | No | Yes | No | Coupon rejected: "Spend $X more" |
| 3 | Yes | No (expired) | No | Rejected: "Coupon expired" |
| 4 | Yes | Yes | Yes | B2G1 applied first, then coupon on the remaining amount (if that is the rule) |
| 5 | Yes (before B2G1), No (after) | Yes | Yes | Depends on whether min spend is checked before or after promotions: ask |

Case 5 is the kind of hidden rule interviewers love: it exposes an ambiguity in the requirement.

**Negative and edge**

- Second coupon when one is applied (replace or reject?).
- Same single-use coupon in two tabs, or two devices at once.
- Code with lower case, leading/trailing spaces, look-alike characters (`O` vs `0`).
- Many wrong codes in a row: rate limited (brute-forcing codes).
- Fixed coupon larger than the subtotal: total $0.00, not negative.
- Coupon valid when added, expires before payment.
- Item price changes while coupon is applied.
- B2G1 with 2, 3, 4, 5, 6 items; mixed prices (which one is free: the cheapest?).

**Boundary values** (example: 10% coupon with $30 min spend, free shipping at $50.00, quantity max 10)

| Input | Values |
|---|---|
| Min spend $30.00 | $29.99 (rejected), $30.00 (accepted), $30.01 |
| Free shipping at $50.00, checked after discount | $55.00 with 10% off = $49.50 (shipping charged), $55.56 with 10% off = $50.00 (shipping free if threshold is inclusive) |
| B2G1 | 2 items (no free item), 3 (1 free), 5 (1 free), 6 (2 free) |
| Coupon expiry 2026-12-31 23:59:59 in the store's timezone | 23:59:59 (valid), 2027-01-01 00:00:00 (expired) |
| Fixed $5 coupon | Subtotal $4.99 (total $0.00), $5.00 ($0.00), $5.01 ($0.01) |

**Rounding example** (cart of 3 separate lines at $0.15 each, 10% off, rounding half-up)

| Method | Working | Discount |
|---|---|---|
| Round each line's discount | $0.015 per line rounds to $0.02; 3 × $0.02 | $0.06 |
| Round once on the total | $0.45 × 10% = $0.045, rounds to $0.05 | $0.05 |

So the same cart can give $0.06 or $0.05 off. Neither is "wrong", but cart, payment and invoice must use the same method. Ask which one.

**Security**

- Coupon validity checked on the server at order time, not only in the browser.
- Discount amount computed on the server; client cannot send `discount: 100`.
- Coupon codes long enough not to be guessed; rate limit on attempts.
- Usage limits hold under concurrency (two orders with the last use of a coupon).

**Performance**

- Cart recalculation stays fast with many lines (for example 50 lines) and several rules.

**Accessibility**

- Coupon field labelled; success and error messages announced; discount line read in a sensible order by screen readers.

**Compatibility**

- Currency formatting per locale (`$1,234.50` vs `1.234,50 €`) if multiple locales are supported.

**Data**

- Coupon usage counter increments once per order and decrements on cancellation (if that is the rule).
- Money stored as integer cents or decimal, never binary float.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | The pricing engine: decision table rows, boundaries, rounding, B2G1 counts | This is pure logic; a data-driven unit test can run hundreds of cases in a second |
| API | Apply/remove coupon, server-side validation, usage limits under parallel requests, tampering | Rules must hold even without the UI |
| UI (Playwright) | Apply a coupon and see the right total; error message for expired coupon | One or two tests that prove the UI shows what the server calculated |
| Manual / exploratory | Odd combinations, new promotions before a sale | Business rules change often |

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Cart | Action | Expected |
|---|---|---|---|---|
| CP-01 | Min spend not met | Subtotal $29.99 | Apply `SAVE10` (min $30) | Rejected: "Spend $0.01 more to use this code" |
| CP-02 | Min spend met exactly | Subtotal $30.00 | Apply `SAVE10` | Discount $3.00; total $27.00 + shipping |
| CP-03 | Discount drops below free shipping | Subtotal $55.00 | Apply `SAVE10` | Total $49.50; shipping charged (if checked after discount) |
| CP-04 | Fixed coupon floor | Subtotal $4.99 | Apply `FIVEOFF` | Total $0.00, not −$0.01 |
| CP-05 | B2G1 with 6 items | 6 × same product at $10.00 | — | 2 free; subtotal $40.00 |
| CP-06 | Expired coupon | Clock at 2027-01-01 00:00:00 store time | Apply code expiring 2026-12-31 | "Coupon expired" |
| CP-07 | Single-use in two tabs | Coupon with 1 use left | Place two orders in parallel with it | One order gets the discount |
| CP-08 | Case and spaces | — | Apply `  save10 ` | Accepted if codes are case-insensitive (confirm) |

</details>

<details><summary>Playwright snippet: data-driven boundary checks at API level</summary>

Targets the made-up ShopLite cart API. One test per row keeps the report readable. The response shape `{ discountCents, totalCents, error }` is an assumption.

```ts
import { test, expect } from '@playwright/test';

const cases = [
  { subtotalCents: 2999, code: 'SAVE10', discountCents: 0, error: 'min_spend_not_met' },
  { subtotalCents: 3000, code: 'SAVE10', discountCents: 300, error: null },
  { subtotalCents: 499, code: 'FIVEOFF', discountCents: 499, error: null },
  { subtotalCents: 501, code: 'FIVEOFF', discountCents: 500, error: null },
];

for (const c of cases) {
  test(`${c.code} on subtotal ${c.subtotalCents} cents`, async ({ request }) => {
    const res = await request.post('/api/cart/quote', {
      data: { lines: [{ sku: 'TEST-ITEM', unitPriceCents: c.subtotalCents, quantity: 1 }], coupon: c.code },
    });
    expect(res.ok()).toBeTruthy();
    const quote = (await res.json()) as { discountCents: number; error: string | null };
    expect(quote.error).toBe(c.error);
    expect(quote.discountCents).toBe(c.discountCents);
  });
}
```

Using integer cents in the test data avoids floating-point surprises in the assertions themselves. The `unitPriceCents` field exists only in this test-only quote endpoint; a real cart would look prices up by SKU.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Boundary values with real numbers (min spend, free shipping, fixed coupon floor), expiry, invalid codes, remove coupon.
- `[2-4]`: A decision table for rule combinations, the order of rule application as an explicit question, rounding consistency across cart, payment and invoice, unit-level data-driven tests for the pricing engine, concurrency on usage limits.
- `[4-5]`: Treats promotions as a business risk (margin, abuse), proposes a pricing-rule review step before sales, monitors discount totals in production, and keeps one pricing engine shared by cart, checkout and invoicing so they can't disagree.

</details>
