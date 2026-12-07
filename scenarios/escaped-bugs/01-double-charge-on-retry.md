# 01 Double charge on retry

> A mobile app release added automatic retries on payment timeouts and charged some customers twice. Covers idempotency, retry testing and fault injection. Targets `[2-4]` most.

## The bug report

ShopLite is an online store with a web app and a mobile app. Payments go through `checkout-api`, which calls an external payment provider, PayLite.

- **2026-03-10**: ShopLite mobile app **v5.2** goes live. Release notes: "Checkout is more reliable on bad networks: we now retry automatically if a payment request times out."
- **2026-03-12, 18:05–19:40 UTC**: PayLite has a latency spike. Many payment calls take 9–15 seconds instead of the usual 1–2.
- **2026-03-12 evening**: support receives 212 tickets saying "I was charged twice for one order". Bank statements show two identical charges a few seconds apart.
- Final count after reconciliation: **1,184 customers** charged twice, all on mobile v5.2, average order **$57.70**, so **$68,316.80** charged in error. The web app had zero double charges in the same window.

Support also reports that in the app the customer saw a spinner, then "Order confirmed" as normal. Nothing looked wrong on screen.

## Before you open the answers: how would testing have caught this?

1. What does the client do when a request times out, and what does the *server* do with the original request?
2. What makes a payment call safe to repeat? How would you test that property?
3. Why did only mobile v5.2 users get double charges, and not web users?
4. How would you simulate "the server processed the request but the client never got the answer" in a test?
5. Which level is cheapest for this test: unit, API or UI?

<details><summary>Investigation</summary>

1. **Narrow the population.** Query the payments table for orders with more than one successful charge in March. All 1,184 have `client = mobile` and `app_version = 5.2.0`. That points at the new release.
2. **Look at one order end to end.** Trace logs for one affected order show two `POST /api/payments` calls 8.0 seconds apart, both from the same device, both returning `201 Created`. The first one took 11.3 seconds on the server.
3. **Read the client change.** v5.2 wraps the payment call in a retry helper: timeout 8 seconds, up to 2 retries. When the timeout fired, the app sent the same request body again.
4. **Read the server.** `checkout-api` creates a new payment intent with PayLite on every `POST /api/payments`. It does not look at any request ID. Two calls means two charges.
5. **Why web was fine.** The web client has no automatic retry. A slow response just shows a longer spinner.

</details>

<details><summary>Root cause</summary>

The payment endpoint was **not idempotent**. Idempotent means "doing it twice has the same effect as doing it once". A timeout on the client does not cancel the work on the server: the first request kept running, charged the card, and returned success to a client that had already given up. The retry was treated as a brand new payment.

The deeper cause: the mobile team added retries (a reasonable reliability change) without a contract with the server that retries are safe. The standard fix is an **idempotency key**: the client generates a unique ID per logical payment (for example a UUID), sends it in an `Idempotency-Key` header on the first call and every retry, and the server stores the result against that key. A second call with the same key returns the stored result instead of charging again.

</details>

<details><summary>Why tests missed it</summary>

- **Test design gap.** The checkout tests covered "payment succeeds", "card declined" and "network offline". Nobody wrote "server is slow, client times out, client retries".
- **Environment gap.** The test environment used a PayLite sandbox stub that always answered in under 200 ms, so the retry path never ran in any automated test.
- **Level gap.** The mobile team unit-tested the retry helper ("it retries 2 times after a timeout") and that test passed. It proved the retry worked. It did not ask whether retrying this particular call was safe.
- **No server-side contract.** There was no API test asserting "the same logical payment sent twice creates one charge", because the API had never been asked to support that.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. API test: same key twice gives one charge.** Cheapest, fastest and most direct. Runs against the scenario app's test environment (`baseURL` in `playwright.config.ts`).

```ts
import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('retrying a payment with the same idempotency key charges once', async ({ request }) => {
  const key = randomUUID();
  const body = { orderId: `ord_${randomUUID()}`, amountMinor: 5770, currency: 'USD', paymentMethod: 'pm_test_visa' };

  // Send both at once: a retry can arrive while the first call is still running.
  const [first, second] = await Promise.all([
    request.post('/api/payments', { data: body, headers: { 'Idempotency-Key': key } }),
    request.post('/api/payments', { data: body, headers: { 'Idempotency-Key': key } }),
  ]);

  expect(first.ok()).toBeTruthy();
  expect(second.ok()).toBeTruthy();
  expect((await second.json()).paymentId).toBe((await first.json()).paymentId);

  // Test-only endpoint in the scenario app that lists charges sent to the PayLite stub.
  const charges = await request.get(`/api/test-support/charges?orderId=${body.orderId}`);
  expect(await charges.json()).toHaveLength(1);
});
```

**2. Fault-injection UI test: the server succeeds, the client sees a timeout.** This uses Playwright's `route.fetch()` to let the real request reach the server, then aborts the response so the app thinks it timed out. It checks that the retry reuses the same key. Shown for a web client; the same idea applies to mobile with a proxy.

```ts
import { test, expect } from '@playwright/test';

test('payment retry after a lost response reuses the idempotency key', async ({ page }) => {
  const keys: string[] = [];
  await page.route('**/api/payments', async (route) => {
    keys.push(route.request().headers()['idempotency-key'] ?? 'missing');
    const response = await route.fetch();          // server really processes the payment
    if (keys.length === 1) return route.abort('timedout'); // client never sees the first answer
    return route.fulfill({ response });
  });

  await page.goto('/checkout');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText('Order confirmed')).toBeVisible();

  expect(keys).toHaveLength(2);
  expect(keys[0]).not.toBe('missing');
  expect(keys[1]).toBe(keys[0]);
});
```

**3. Written test case for the exploratory checklist:** "Throttle the network to a slow profile, place an order, kill the connection after the request is sent, reopen the app. Expected: one order, one charge, the app shows the order as confirmed or pending, never a second charge."

</details>

<details><summary>Postmortem</summary>

### Postmortem: Customers charged twice on mobile payment retry

**Date of incident:** 2026-03-12  
**Status:** Final  
**Severity:** SEV1 (money taken in error)  
**Author role:** QA engineer, checkout team

#### Summary

Mobile app v5.2 added automatic retries when a payment request took longer than 8 seconds. The payment endpoint was not idempotent, so during a payment-provider latency spike each retry created a new charge. 1,184 customers were charged twice. The retry was disabled by remote config and all duplicate charges were refunded.

#### User impact

- 1,184 customers on mobile v5.2 charged twice, total $68,316.80 taken in error.
- The app showed a normal confirmation, so most customers found out from their bank.
- 212 support tickets in the first evening; more after statements arrived.
- No web users affected.

#### Detection

Detected by support tickets about 50 minutes after the latency spike began. No alert existed for "more than one successful charge per order".

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-03-06 14:20 | Retry helper for payment calls merged in the mobile app |
| 2026-03-10 09:00 | Mobile v5.2 released to app stores |
| 2026-03-12 18:05 | Payment provider latency rises to 9–15 s |
| 2026-03-12 18:55 | First support ticket about a double charge |
| 2026-03-12 19:20 | Incident declared; on-call engineer links tickets to v5.2 |
| 2026-03-12 19:40 | Payment retry turned off by remote config; provider latency returns to normal |
| 2026-03-13 16:00 | All duplicate charges refunded |
| 2026-03-24 10:00 | Server-side idempotency keys deployed; retry re-enabled in v5.2.1 |

#### Root cause

`POST /api/payments` created a new charge on every call. A client timeout does not stop the server, so when the app retried after 8 seconds the first request was still running and later succeeded. The retry then charged again. The client and server had no shared idempotency key to tell "same payment, try again" apart from "new payment".

#### Why testing missed it

- No test covered a slow server with a client retry.
- The payment provider stub always responded in under 200 ms, so the retry path never ran outside unit tests.
- The retry helper's unit test checked that it retried, not that retrying was safe for each endpoint.
- No API test asserted one charge per logical payment.

#### What went well

- Remote config let the team turn off retries without a new app release.
- Reconciliation data made it easy to find every affected customer.

#### What went poorly

- Customers found the bug before we did.
- No alert on duplicate successful charges for one order.
- The mobile change was reviewed only by the mobile team; no one from the payments API was asked.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | Add API tests: same idempotency key sent twice (in sequence and in parallel) creates one charge | Test gap | QA engineer | P1 |
| 2 | Add fault-injection UI test: response lost after server success, retry must reuse the key | Test gap | QA engineer | P1 |
| 3 | Make the payment stub support configurable latency and dropped responses | Tooling | SDET | P1 |
| 4 | Alert when an order has more than one successful charge | Tooling | Platform engineer | P1 |
| 5 | Any client retry on a non-GET endpoint needs sign-off from the endpoint's owning team | Process | Engineering manager | P2 |
| 6 | Audit other POST endpoints (refunds, gift cards) for idempotency | Test gap | Backend engineer | P2 |

#### Lessons for the wider team

A retry is only safe if the operation is idempotent. Test the server's behaviour under duplicate requests, not just the client's retry logic.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You say "the request was sent twice" and suggest testing on a slow network and checking the bank/payment records, not just the screen. You know the word idempotent, or describe it ("doing it twice should equal doing it once").
- `[2-4]`: You name the idempotency key, write the API test that sends the same key twice (including in parallel), and explain how to simulate a lost response with a stub or `page.route`. You point out that the unit test for retries was at the right level for the wrong question.
- `[4-5]`: You go after the class of bug: audit every non-idempotent POST, make fault injection a standard part of the test environment, add a production alert for duplicate charges, and add a cross-team review rule for retry changes. You talk about reconciliation as a detection layer, not only tests.

</details>
