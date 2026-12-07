# 05 Rounding error in currency

> A rewritten invoice service rounded tax differently from checkout, so thousands of invoices were a cent or more away from what the card was charged. Covers money arithmetic, floating point, rounding rules and cross-service consistency checks. Targets `[2-4]` most.

## The bug report

ShopLite charges customers in `checkout-api` and sends a PDF invoice from a separate `invoice-service`. On **2026-07-01** a rewritten `invoice-service` went live (same API, new code).

- **2026-07-14**: a business customer writes in:
  > "Your invoice says $16.14 but my card was charged $16.13. Our expense system rejects invoices that don't match the card. Please fix and re-send."
- **2026-08-03**: month-end reconciliation in the accounting system flags July: **6,140 of 152,300 invoices** (about 4%) differ from the matching card charge by 1 to 3 cents. Net difference: **$71.38**.
- The amounts are small, but invoices are legal documents, and finance cannot close the month until every invoice matches.

## Before you open the answers: how would testing have caught this?

1. What are the two different places money was calculated, and should they ever disagree?
2. What happens when you store $13.40 as a JavaScript `number` and multiply by 7.5%?
3. Is tax rounded per line or on the total? Who decides that rule?
4. What specific input values would you choose to expose rounding bugs?
5. Which test compares two services rather than testing each one alone?

<details><summary>Investigation</summary>

1. **Take the customer's order.** Three items at $5.00 each, tax rate 7.5%.
   - `checkout-api`: subtotal $15.00, tax 7.5% of $15.00 = $1.125, rounded half-up = **$1.13**. Charged **$16.13**.
   - New `invoice-service`: tax per line, 7.5% of $5.00 = $0.375, rounded = $0.38, three lines = **$1.14**. Invoice **$16.14**.
2. **Look for a second pattern.** Some single-item invoices are *lower* than the charge. Example: one item at $13.40. Exact tax is $1.005, which rounds half-up to $1.01. The invoice shows $1.00.
3. **Reproduce in a console:**
   ```js
   13.4 * 0.075                       // prints 1.005, but the stored binary value is slightly less
   Math.round(13.4 * 0.075 * 100) / 100 // 1  (expected 1.01)
   1.005 * 100                        // 100.49999999999999
   ```
4. **Read the code.** The new service stores prices as floating-point dollars, calculates tax per line, and rounds each line with `Math.round(x * 100) / 100`. `checkout-api` stores integer cents and rounds once on the subtotal.

</details>

<details><summary>Root cause</summary>

Two separate problems, both caused by money rules that lived in two codebases instead of one:

1. **Different rounding point.** Finance's rule is "tax is calculated on the order subtotal and rounded once, half-up, to the cent". `checkout-api` followed it. The rewrite rounded per line, which drifts by a cent or more on multi-line orders.
2. **Floating-point money.** Binary floating point cannot store most decimal fractions exactly. `0.1 + 0.2` is `0.30000000000000004`, and `1.005` is stored as slightly less than 1.005, so rounding goes the wrong way on exact half-cent values.

A related trap the team found while fixing it: some libraries default to **half-even** rounding (also called banker's rounding: 1.125 becomes 1.12, because 2 is even) instead of **half-up** (1.125 becomes 1.13). Both are valid rules; the bug is when two systems use different ones.

The fix: money is always integer minor units (cents), with one shared function for tax.

```ts
// Shared by checkout-api and invoice-service.
// rateBasisPoints: 750 means 7.50%. Half-up, for non-negative amounts.
export function taxMinor(subtotalMinor: number, rateBasisPoints: number): number {
  return Math.floor((subtotalMinor * rateBasisPoints + 5000) / 10000);
}
```

`taxMinor(1500, 750)` is `113` and `taxMinor(1340, 750)` is `101`, both correct. The inputs are integers, so the result is exact as long as the product stays below `Number.MAX_SAFE_INTEGER`.

</details>

<details><summary>Why tests missed it</summary>

- **Unit tests used round numbers.** Fixtures had prices like $10.00 and $20.00 with a 10% rate. Every result was an exact number of cents, so neither rounding nor floating point mattered.
- **Each service was tested alone.** The invoice tests checked that invoice total = sum of invoice lines. That was true. No test compared the invoice with the charge.
- **The rewrite was treated as "same API, same behaviour".** Old and new invoice outputs were never compared on real historical orders.
- **The rounding rule was not written down** where testers could find it, so nobody knew there was a rule to test.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. Table-driven unit tests with half-cent cases.** Pick values where exact tax lands on half a cent, plus floating-point traps. Runs with `npx playwright test` as a plain unit test.

```ts
import { test, expect } from '@playwright/test';
import { taxMinor } from '../src/money';

const cases: Array<[number, number, number, string]> = [
  // [subtotal in cents, rate in basis points, expected tax in cents, why]
  [1500, 750, 113, '1.125 rounds half-up to 1.13'],
  [1340, 750, 101, '1.005 rounds up; float maths gives 1.00'],
  [670, 750, 50, '0.5025 rounds down to 0.50'],
  [1, 750, 0, 'smallest amount'],
  [0, 750, 0, 'zero subtotal'],
  [99999999, 750, 7500000, 'large order, still exact'],
];

for (const [subtotal, rate, expected, why] of cases) {
  test(`tax on ${subtotal} at ${rate}bp is ${expected} (${why})`, () => {
    expect(taxMinor(subtotal, rate)).toBe(expected);
  });
}
```

**2. Cross-service API test: invoice total equals charged amount.** Targets the scenario app's test environment.

```ts
import { test, expect } from '@playwright/test';

const carts = [
  [{ sku: 'TSHIRT-5', unitMinor: 500, qty: 3 }],
  [{ sku: 'MUG-1340', unitMinor: 1340, qty: 1 }],
  [{ sku: 'PEN-99', unitMinor: 99, qty: 7 }, { sku: 'PAD-1', unitMinor: 1, qty: 1 }],
];

for (const [i, items] of carts.entries()) {
  test(`cart ${i}: invoice total matches the charge`, async ({ request }) => {
    const order = await (await request.post('/api/orders', { data: { items, taxRateBp: 750 } })).json();
    const charge = await (await request.get(`/api/payments/by-order/${order.id}`)).json();
    const invoice = await (await request.get(`/api/invoices/by-order/${order.id}`)).json();
    expect(invoice.totalMinor).toBe(charge.amountMinor);
  });
}
```

**3. Shadow comparison before switching.** Run the new invoice service on last month's orders and diff its totals against the old service and against the charges. Any non-zero difference blocks the release.

**4. Ongoing reconciliation.** A daily job compares invoice totals with charges and alerts on any mismatch, instead of waiting for month end.

</details>

<details><summary>Postmortem</summary>

### Postmortem: Invoice totals did not match card charges

**Date of incident:** 2026-07-01 to 2026-08-05  
**Status:** Final  
**Severity:** SEV2 (incorrect financial documents)  
**Author role:** QA engineer, billing

#### Summary

The rewritten `invoice-service` calculated tax per line using floating-point dollars, while `checkout-api` calculated tax once on the subtotal in integer cents. 6,140 July invoices differed from the charge by 1–3 cents. Both services now use one shared integer-cents tax function, and affected invoices were re-issued.

#### User impact

- 6,140 invoices (about 4% of July) did not match the card charge; net difference $71.38.
- Business customers' expense systems rejected mismatched invoices.
- No customer was charged the wrong amount; only the invoice document was wrong.
- Month-end close was delayed by two days.

#### Detection

First seen by a customer on 2026-07-14, but the ticket was handled as a one-off. Found at scale by month-end reconciliation on 2026-08-03.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-07-01 09:00 | Rewritten `invoice-service` deployed |
| 2026-07-14 11:20 | Customer reports $0.01 mismatch; support re-issues one invoice by hand |
| 2026-08-03 08:00 | Month-end reconciliation flags 6,140 mismatches |
| 2026-08-03 12:30 | QA engineer reproduces with $13.40 and 3 × $5.00 cases |
| 2026-08-04 16:00 | Shared `taxMinor` function deployed to both services |
| 2026-08-05 18:00 | Affected invoices re-issued; month closed |

#### Root cause

Money rules were implemented twice. The new implementation rounded per line instead of on the subtotal, and used floating-point dollars, which round exact half-cent values the wrong way.

#### Why testing missed it

- Fixtures used round prices that never produced fractional cents.
- No test compared invoice totals with charges.
- No output comparison between old and new service before release.
- The rounding rule was not documented for testers.

#### What went well

- Month-end reconciliation caught it before external audit.
- Exact affected orders were easy to list.

#### What went poorly

- The first customer report was treated as a one-off, so detection took three more weeks.
- The rewrite had no shadow-run comparison.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | Half-cent and float-trap unit tests for all money functions | Test gap | QA engineer | P1 |
| 2 | Cross-service API test: invoice total equals charge for a set of tricky carts | Test gap | SDET | P1 |
| 3 | One shared money library (integer minor units, documented rounding rule) | Tooling | Backend lead | P1 |
| 4 | Daily invoice-vs-charge reconciliation with alert | Tooling | Data engineer | P2 |
| 5 | Rewrites of money-handling services require a shadow comparison on real historical data | Process | Engineering manager | P2 |
| 6 | Support escalates any "amount doesn't match" ticket to billing, even if it is one cent | Process | Support lead | P3 |

#### Lessons for the wider team

Store money as integer minor units, round in one place by one written rule, and test with values that land on half a cent.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You know floating-point maths is unsafe for money and pick test values like $0.005 boundaries, $13.40 × 7.5%, not only round numbers. You compare the invoice with the charge, not just the invoice with itself.
- `[2-4]`: You explain per-line vs per-total rounding and half-up vs half-even, write table-driven unit tests, and add a cross-service API test. You suggest integer minor units.
- `[4-5]`: You push for a single money library and a written rounding rule owned by finance, shadow comparison for rewrites, and continuous reconciliation. You note that a one-cent customer ticket is a signal, and fix the support process too.

</details>
