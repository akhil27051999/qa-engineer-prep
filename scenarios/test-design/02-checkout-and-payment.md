# 02 How would you test an e-commerce checkout and payment?

> Test design for a checkout: address, shipping, totals, card payment through a third-party provider, and order confirmation. Covers money correctness, failure handling and retries. Targets `[2-4]` most.

## The prompt

> "ShopLite sells physical goods. A logged-in user goes from cart to checkout, enters a shipping address, picks a shipping method, pays by card through our payment provider, PayLite, and sees an order confirmation and an email. How would you test the checkout?"

## Clarifying questions to ask

1. Which payment methods: cards only, wallets, buy-now-pay-later, saved cards?
2. Does PayLite give us a sandbox with test card numbers for declines, 3-D Secure (the bank's extra verification step) and timeouts?
3. Are guest checkouts allowed?
4. Which countries and currencies? Is tax calculated by us or a tax service?
5. When is stock reserved: when added to cart, at checkout start, or at payment?
6. When is the card charged: at order time (capture) or later at shipping (authorise now, capture later)?
7. What happens if payment succeeds but our order service fails? Is there a reconciliation job?
8. Can the client retry a payment call? Is there an idempotency key?
9. Which emails/webhooks fire after payment?
10. Expected peak load (sale days)?

<details><summary>Risk map</summary>

| Risk | Impact | Why it is likely |
|---|---|---|
| Customer charged but no order created (or order created, not charged) | Critical | Two systems (ours and PayLite) must agree; network failures happen in between |
| Double charge on retry or double click | Critical | Timeouts and impatient users |
| Wrong total (tax, shipping, discount, rounding) | High | Many rules combine; floating-point maths |
| Card data handled by our servers | Critical (compliance) | If raw card numbers touch our backend, PCI DSS scope grows |
| Checkout broken on one browser | High | Payment forms are often embedded iframes with browser quirks |
| Price changed between cart and payment | Medium | Long-lived carts |
| Out of stock after payment | Medium | Concurrent buyers |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Full happy path for each payment method and shipping method.
- Totals: items + shipping + tax − discount = charged amount, and the same number appears on the page, in PayLite, in the order record and in the email.
- Saved address and saved card reuse.
- Edit cart from checkout; total updates.
- Order confirmation page and email contain the right items, address, total and order number.
- Order appears in the user's order history.

**Negative and edge**

- Card declined, insufficient funds, expired card, wrong CVC: clear message, cart kept, user can retry with another card.
- 3-D Secure challenge passed, failed, abandoned (user closes the bank popup).
- Double click on "Pay": exactly one charge.
- Browser back after payment, then "Pay" again.
- Refresh on the confirmation page: no second order.
- PayLite slow (10+ s) or down: user sees a clear message; no charge-without-order.
- Payment succeeds but the response is lost: reconciliation (or the PayLite webhook) creates the order.
- Item goes out of stock or changes price during checkout.
- Session expires mid-checkout.
- Address with accents, very long street names, missing postcode for countries that need one.

**Boundary values** (example limits; confirm the real ones)

| Input | Values |
|---|---|
| Free shipping threshold $50.00 | $49.99 (charged shipping), $50.00 (free), $50.01 |
| Quantity per line (max 10) | 0, 1, 10, 11 |
| Minimum card charge (PayLite minimum assumed $0.50) | $0.49, $0.50 after a discount brings the total down |
| Order total of $0.00 (100% coupon) | Does it skip payment or call PayLite with zero? |
| Postcode field | empty, shortest and longest valid for each supported country |

**Security**

- Card details are entered in PayLite's hosted field or iframe; our requests and logs never contain the full card number or CVC.
- Total is calculated on the server; tampering with the price in the request body is ignored.
- Can user A view user B's order confirmation by changing the order ID in the URL (IDOR: insecure direct object reference)?
- PayLite webhooks are signature-checked; a forged webhook does not mark an order paid.

**Performance**

- Checkout API under expected peak load in a staging environment, with PayLite stubbed (never load-test a real provider sandbox without permission).
- Page weight and time to interactive on a mid-range phone on a slow network.

**Accessibility**

- Form labels, error messages linked to fields, keyboard only, focus not trapped in the payment iframe.
- 3-D Secure popup reachable by keyboard and screen reader (often the provider's responsibility, but test it).

**Compatibility**

- Chromium, Firefox, WebKit; iOS Safari and Android Chrome; browser autofill for address and card.
- Ad blockers and strict privacy settings that may block the payment script.

**Data**

- Every order state: pending, paid, failed, refunded, partially refunded.
- Reconciliation report: PayLite charges vs ShopLite orders for a day match exactly.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Price calculation: tax, shipping thresholds, discounts, rounding in integer cents | Hundreds of combinations; must be fast and exact |
| API | Create order, pay with PayLite test cards (success, decline, 3-D Secure), idempotency key reuse, IDOR, price tampering, webhook signature | Business rules and security live on the server |
| Contract | Our client vs PayLite's API shape (a stub that matches their documented responses) | Catches breaking changes without calling PayLite on every run |
| UI (Playwright) | 2–3 journeys: card success, card decline and retry, 3-D Secure if the sandbox supports it | Proves wiring, iframe handling, and confirmation page |
| Manual | Real devices, wallets, exploratory around back/refresh/double click | Many odd combinations; cheaper by hand once per release |

Stub PayLite with `page.route` in UI tests that are about *our* behaviour (timeouts, error messages). Use the real sandbox in a smaller number of end-to-end tests to check the integration.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Preconditions | Steps | Expected |
|---|---|---|---|---|
| CO-01 | Card payment happy path | Cart with 2 items totalling $42.00, standard shipping $5.00, tax 10% on items | Checkout, pay with sandbox success card | Charged $51.20 ($42.00 + $4.20 tax + $5.00); order "paid"; email sent once |
| CO-02 | Free shipping boundary | Cart total exactly $50.00 | Go to checkout | Shipping shows $0.00 |
| CO-03 | Declined card keeps cart | Cart with items | Pay with sandbox decline card | Error "Your card was declined"; cart intact; no order created |
| CO-04 | Double click on Pay | Cart with items | Double click "Pay" quickly | One charge in PayLite sandbox; one order |
| CO-05 | Refresh confirmation page | Order just placed | Refresh `/order/confirmation` 3 times | Same order shown; no new orders or charges |
| CO-06 | Price tampering | Cart with item priced $20.00 | Send create-order API call with `price: 1` | Server uses $20.00 or rejects the request |
| CO-07 | Other user's order | Users A and B each have an order | As A, open B's order URL | 404 or 403; no B data |
| CO-08 | Provider timeout | PayLite stubbed to delay 30 s | Pay | User sees "We're checking your payment" (or agreed message); no duplicate charge on retry |

</details>

<details><summary>Playwright snippet: declined card shows an error and keeps the cart</summary>

Targets the made-up ShopLite app. Here we stub our own backend's payment endpoint so the test is about ShopLite's UI behaviour, not PayLite's sandbox.

```ts
import { test, expect } from '@playwright/test';

test('declined card shows a clear error and keeps the cart', async ({ page }) => {
  await page.route('**/api/payments', async (route) => {
    await route.fulfill({
      status: 402,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'card_declined', message: 'Your card was declined.' }),
    });
  });

  await page.goto('/cart');
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
  await page.getByRole('button', { name: 'Checkout' }).click();
  await page.getByRole('button', { name: 'Pay now' }).click();

  await expect(page.getByRole('alert')).toHaveText(/card was declined/i);
  await expect(page).not.toHaveURL(/confirmation/);

  await page.goto('/cart');
  await expect(page.getByTestId('cart-line')).toHaveCount(2);
});
```

This assumes a logged-in `storageState` with a seeded two-item cart, set up in a fixture.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Covers happy path, declines, totals with real numbers, the free-shipping boundary, double click and refresh. Asks about payment methods and countries.
- `[2-4]`: Talks about "charged but no order" and idempotency; uses sandbox test cards; stubs the provider for failure tests; checks the total in four places (page, provider, database, email); tests IDOR and price tampering at the API level.
- `[4-5]`: Frames it by money risk and compliance (keep card data out of our systems), proposes contract tests with the provider, a daily reconciliation check as a production safety net, synthetic monitoring of checkout in production, and a load test plan for sale days with the provider stubbed.

</details>
