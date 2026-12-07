# 03 Checkout broken on Safari only

> A new delivery-slot feature broke the "Place order" button for Safari users because of a non-standard date string. Covers cross-browser coverage, browser engine differences and catching silent JavaScript errors. Targets `[0-2]` most.

## The bug report

ShopLite added a "Choose your delivery slot" step to web checkout.

- **2026-05-05 10:00 UTC**: the delivery-slot feature is released to all web users.
- **2026-05-06**: support gets tickets like:
  > "I pick a delivery time and press Place order. Nothing happens. No error, no spinner. Tried five times. On my iPhone."
  > "Same on my Mac in Safari. Worked fine in Chrome."
- The product dashboard shows web checkout conversion on Safari fell from about **3.1%** to **0.4%** after the release. Chrome, Edge and Firefox are unchanged.
- In this scenario Safari is about 27% of ShopLite checkout sessions. The team later estimates about **2,940 lost orders** over the two days before the fix.

## Before you open the answers: how would testing have caught this?

1. Which browsers did the automated checkout tests run on? Which did your users use?
2. "Nothing happens when I click" usually means what, technically? Where would you look first?
3. Could a test fail on an uncaught JavaScript error even if no assertion is about errors?
4. What is the difference between Playwright's WebKit and real Safari, and what does that mean for coverage?
5. Which data format between frontend and API would you check?

<details><summary>Investigation</summary>

1. **Reproduce in the reported browser.** On a Mac with Safari, pick a slot, click **Place order**. Nothing happens. Open Web Inspector (Develop menu, then Show Web Inspector), Console tab: `RangeError: Invalid Date` (the exact message differs by browser) thrown from the click handler.
2. **Compare with Chrome.** Same steps work. The network tab in Safari shows **no** `POST /api/orders` request at all, so the failure is before the request.
3. **Find the line.** The handler builds the order payload:
   ```ts
   deliveryStart: new Date(slot.start).toISOString()
   ```
   The slots API returns `"start": "2026-05-08 10:00"` (a space, not a `T`, and no timezone).
4. **Confirm.** In the Safari console, `new Date('2026-05-08 10:00')` returns `Invalid Date` in the versions the users had. Calling `.toISOString()` on an invalid date throws a `RangeError`. In Chrome the same string parses as local time.
5. **Error monitoring.** The front-end error tracker had thousands of `RangeError` events tagged Safari since the release, but no alert was set on new error types.

</details>

<details><summary>Root cause</summary>

The ECMAScript standard only guarantees parsing for its ISO-style date format, for example `2026-05-08T10:00:00Z`. Any other string, including `2026-05-08 10:00`, is **implementation-defined**: each JavaScript engine may parse it differently or reject it. Chrome's engine accepted it; Safari's engine (in the versions ShopLite users had) did not. Behaviour can change between browser versions, so never rely on it.

So:

- The **API** returned a non-standard date string with no timezone.
- The **frontend** parsed it with `new Date(string)` and called `toISOString()`, which throws on an invalid date.
- The throw happened inside a click handler with no error handling, so the user saw nothing.

The fix: the API returns full ISO 8601 with an offset (`2026-05-08T10:00:00-04:00`), and the frontend validates the parsed date and shows an error message instead of failing silently.

</details>

<details><summary>Why tests missed it</summary>

- **CI ran only Chromium.** The `playwright.config.ts` had `webkit` and `firefox` projects commented out "to keep the pipeline under 10 minutes".
- **Manual testing was on Chrome.** The tester for the feature used Chrome on a Windows laptop.
- **No test listened for page errors.** Even the Chromium tests would not have flagged a console error, because none happened there; but the team also had no habit of failing tests on uncaught exceptions.
- **The API contract allowed any string.** The OpenAPI spec said `type: string` with no `format: date-time`, so no contract test checked the format.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. Run the checkout smoke test on WebKit too.** Playwright's WebKit build is *not* the same as Apple's Safari (different release, platform integrations and some features differ), but it uses the same engine family and would very likely have shown this error. It is the cheap first layer; real Safari on real devices is the second.

```ts
// playwright.config.ts (excerpt)
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  use: { baseURL: 'http://localhost:3000' }, // the scenario app
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 13'] } },
  ],
});
```

**2. Fail any test on an uncaught page error.** A shared fixture so every test gets this for free:

```ts
import { test as base, expect } from '@playwright/test';

export const test = base.extend<{ failOnPageError: void }>({
  failOnPageError: [async ({ page }, use) => {
    const errors: Error[] = [];
    page.on('pageerror', (err) => errors.push(err));
    await use();
    expect(errors, `Uncaught errors: ${errors.map((e) => e.message).join('; ')}`).toEqual([]);
  }, { auto: true }],
});

test('customer can place an order with a delivery slot', async ({ page }) => {
  await page.goto('/checkout');
  await page.getByRole('radio', { name: /Fri 8 May, 10:00/ }).check();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
});
```

**3. API contract check.** In the OpenAPI spec, `start` gets `format: date-time`, and an API test asserts the value matches ISO 8601 with an offset, for example with the regex `/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/`.

**4. Manual test case.** "Place an order with a delivery slot on Safari macOS (current version) and Safari iOS (current and previous major version) on real devices." Pick browsers from your own analytics, not from habit.

</details>

<details><summary>Postmortem</summary>

### Postmortem: Place order did nothing on Safari after delivery-slot release

**Date of incident:** 2026-05-05 to 2026-05-07  
**Status:** Final  
**Severity:** SEV2 (checkout broken for a large browser segment)  
**Author role:** QA engineer, web checkout

#### Summary

The new delivery-slot step parsed a non-standard date string from the API. Safari could not parse it, the click handler threw, and **Place order** silently did nothing for Safari users for about 49 hours. The frontend was hot-fixed to parse the format explicitly, then the API was changed to return ISO 8601 with an offset.

#### User impact

- Safari users on macOS and iOS could not place web orders with a delivery slot.
- Safari checkout conversion fell from about 3.1% to 0.4%; about 2,940 orders estimated lost.
- No wrong charges; no data loss.

#### Detection

Support tickets on 2026-05-06, about 20 hours after release. The front-end error tracker had the errors from the first hour but no alert on new error types.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-05-05 10:00 | Delivery-slot feature released |
| 2026-05-05 10:12 | First `RangeError` events from Safari in the error tracker (no alert) |
| 2026-05-06 06:30 | First support ticket |
| 2026-05-06 14:00 | Support escalates after 40+ similar tickets |
| 2026-05-06 15:10 | QA engineer reproduces on Safari; cause found |
| 2026-05-07 11:00 | Frontend hot-fix deployed; Safari conversion recovers |
| 2026-05-12 09:00 | API returns ISO 8601 with offset; contract updated |

#### Root cause

`new Date('2026-05-08 10:00')` relies on implementation-defined parsing. Safari returned `Invalid Date`, and `toISOString()` threw a `RangeError` inside the click handler, which had no error handling or user message.

#### Why testing missed it

- Automated tests ran on Chromium only.
- Manual testing was done on Chrome only.
- Tests did not fail on uncaught page errors.
- The API spec did not define the date format, so no contract test checked it.

#### What went well

- The cause was found within an hour of escalation.
- The fix was small and safe to hot-fix.

#### What went poorly

- 20 hours before anyone noticed, despite the error tracker having the data.
- Browser coverage was chosen to save pipeline time, not from user analytics.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | Run checkout smoke tests on WebKit and mobile Safari emulation on every PR | Test gap | SDET | P1 |
| 2 | Shared fixture failing tests on `pageerror` | Tooling | SDET | P1 |
| 3 | Alert on any new front-end error type above a set rate, split by browser | Tooling | Platform engineer | P1 |
| 4 | Require `format: date-time` for all date fields in the API spec, checked by contract tests | Test gap | Backend engineer | P2 |
| 5 | Pre-release check on real Safari (macOS + iOS) for checkout changes; browser list reviewed quarterly from analytics | Process | QA lead | P2 |

#### Lessons for the wider team

Choose browsers to test from your users' data. Send dates as ISO 8601 with an offset, and make tests fail on uncaught errors.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You ask which browsers the tests covered, reproduce in Safari, open the console and network tab, and notice no request was sent. You write a clear bug report with browser and version.
- `[2-4]`: You add WebKit projects in Playwright and explain honestly that WebKit is not identical to Safari, so real-device checks still matter. You add a `pageerror` fixture and a contract check for the date format.
- `[4-5]`: You pick the browser matrix from analytics, balance pipeline time (WebKit on every PR, real devices before release), and add an alert on new front-end errors so detection does not depend on support tickets.

</details>
