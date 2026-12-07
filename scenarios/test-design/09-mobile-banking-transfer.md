# 09 How would you test a mobile banking app's money transfer?

> Test design for sending money between accounts in a mobile app: limits, balances, confirmation, interruptions and fraud controls. Targets `[2-4]` and `[4-5]` most.

## The prompt

> "PayLite Bank's mobile app lets customers send money to a saved payee or a new payee using account number and sort code. There's a daily limit, a confirmation screen, and new payees need a one-time code. How would you test the transfer feature?"

## Clarifying questions to ask

1. Which transfer types: own accounts, same bank, other banks, instant vs next-day, scheduled, recurring?
2. Daily limit: what amount, per payee or overall, rolling 24 hours or calendar day (in which timezone)?
3. Minimum amount? Decimal places? Currencies?
4. Is the balance check done with "available balance" (after pending payments) or "ledger balance"?
5. Is there a name check on the payee (the bank compares the name you typed with the account holder's name)?
6. When is the money taken: immediately, or held as pending?
7. What happens if the app is killed or the network drops after "Send"?
8. Are there fraud rules (unusual amount, new device, new payee) that add friction?
9. Which OS versions and devices are supported? Biometrics?
10. What does the test environment use for the payment network: a simulator?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Money sent twice | Critical | Double tap, retry after network loss |
| Money sent but app shows failure (user sends again) | Critical | Unclear status after interruption |
| Limits bypassed (daily, new payee) | Critical | Fraud and regulatory issues |
| Wrong amount (decimal separator, rounding, locale) | Critical | `1.000` means one thousand in some locales |
| Balance wrong after transfer | High | Customer trust |
| Sensitive data exposed (screenshots, app switcher, logs) | High | Privacy and compliance |
| Session not locked when app is backgrounded | High | Lost phone |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Transfer to a saved payee: confirmation screen shows payee, amount, reference; balance and history update; receipt available.
- New payee: details entered, one-time code sent and entered, payee saved, transfer completes.
- Scheduled and recurring transfers run on the right date.
- Cancel on the confirmation screen: nothing sent.

**Negative and edge**

- Amount above available balance; equal to available balance.
- Account number or sort code with wrong length, letters, spaces.
- Name check mismatch: the user is warned and must confirm.
- Double tap on "Send".
- Network drop after tapping Send: app shows "checking status" and later the true result; no second send.
- App killed after Send; reopened: correct status shown.
- Incoming phone call or switch to another app during the code step.
- Session timeout on the confirmation screen.
- Device language uses comma as decimal separator: `10,50` must mean ten and a half, not one thousand and fifty.
- Rooted or jailbroken device (if the bank blocks them).

**Boundary values** (example: daily limit £10,000.00, minimum £0.01, new-payee first transfer limit £1,000.00, two decimal places)

| Input | Values |
|---|---|
| Amount | £0.00 (rejected), £0.01 (accepted), £0.001 (rejected or not typeable) |
| Daily limit | £9,999.99, £10,000.00 (accepted), £10,000.01 (rejected); also two transfers of £5,000.00 and £5,000.01 |
| Balance £250.00 | send £249.99, £250.00, £250.01 |
| New payee limit | £999.99, £1,000.00, £1,000.01 |
| Daily limit reset | transfer at 23:59 and 00:00 in the bank's timezone (if calendar day), or exactly 24 h later (if rolling) |
| Code entry | 2 wrong codes then right; 3 wrong codes locks (assumed limit) |

**Security**

- Limits enforced on the server, not only in the app (call the API directly).
- One-time code bound to this payee and this transfer; can't reuse it for another payee.
- Screens with balances hidden in the app switcher and screenshots blocked (if required).
- No account numbers or tokens in device logs or crash reports.
- Certificate pinning or at least TLS checks (intercepting proxy should fail if pinning is required).
- App locks after background timeout; biometric fallback to PIN.

**Performance**

- Transfer confirmation time on a slow network (3G profile).
- App start and balance load time on a low-end supported device.

**Accessibility**

- Amount field announced with currency; large text sizes don't cut off amounts; VoiceOver and TalkBack read the confirmation screen in a sensible order.
- Time limits on code entry can be extended or are generous.

**Compatibility**

- Oldest and newest supported iOS and Android versions; small and large screens; tablets if supported.
- Locale and region settings (decimal separator, date format).
- App upgrade with a scheduled transfer already set up.

**Data**

- Ledger: debit and credit entries balance; one transaction ID per transfer; audit trail with device and IP.
- Pending vs completed status consistent between app, API and statement.

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Amount parsing per locale, limit calculations, rolling-window maths | Exact and fast |
| API | Transfers at limit boundaries, insufficient funds, idempotency on retry, code binding, limits enforced without the app | Money rules live on the server |
| Mobile UI (Appium, or platform tools such as XCUITest and Espresso) | Happy path, new payee with code, double tap, kill-and-reopen | Native app needs a mobile driver; Playwright does not drive native apps |
| Manual on real devices | Interruptions (calls, low battery), biometrics, accessibility with VoiceOver/TalkBack | Hard to automate reliably |

Playwright is still useful here for the API layer, and for the bank's web app if one exists.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Preconditions | Steps | Expected |
|---|---|---|---|---|
| TR-01 | Daily limit exact | £0 sent today, balance £20,000 | Send £10,000.00 | Accepted |
| TR-02 | Daily limit split | £5,000.00 sent today | Send £5,000.01 | Rejected: daily limit message; nothing debited |
| TR-03 | Insufficient funds | Available £250.00 | Send £250.01 | Rejected; balance unchanged |
| TR-04 | Double tap | Saved payee | Double tap Send | One transfer in history and ledger |
| TR-05 | Network drop after Send | Throttle then cut network after tap | Restore network | Status shows the real result; no duplicate |
| TR-06 | Comma decimal | Device locale uses comma as decimal separator | Enter `10,50` | Confirmation shows 10.50 in the app's currency format |
| TR-07 | Code bound to payee | Code received for payee X | Submit it for payee Y via API | Rejected |
| TR-08 | Background lock | Logged in | Background app for longer than the lock timeout, return | PIN or biometric required |

</details>

<details><summary>Playwright snippet: daily limit is enforced by the API</summary>

Targets the made-up PayLite Bank transfer API in a test environment. The test-data endpoint `/test-support/reset-limits` is an assumed test-only helper that resets today's total for the test customer.

```ts
import { test, expect, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';

async function send(request: APIRequestContext, amountPence: number) {
  return request.post('/api/transfers', {
    headers: { 'Idempotency-Key': randomUUID() },
    data: { fromAccount: 'acc_test_001', payeeId: 'payee_saved_01', amountPence, reference: 'limit test' },
  });
}

test.beforeEach(async ({ request }) => {
  await request.post('/test-support/reset-limits', { data: { customerId: 'cust_test_001' } });
});

test('second transfer that crosses the daily limit by one penny is rejected', async ({ request }) => {
  const first = await send(request, 500_000); // £5,000.00
  expect(first.status()).toBe(201);

  const second = await send(request, 500_001); // £5,000.01, total £10,000.01
  expect(second.status()).toBe(422);
  const body = (await second.json()) as { code: string };
  expect(body.code).toBe('daily_limit_exceeded');
});
```

Amounts are in pence (integer minor units) so there is no floating-point rounding in the test or the request.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Limit boundaries in real numbers, insufficient funds, invalid account details, cancel, confirmation screen content.
- `[2-4]`: Server-side enforcement tested at API level, idempotency and double tap, interruption cases (network drop, app killed), locale decimal separators, choosing Appium or native tools for UI and saying why.
- `[4-5]`: Ledger integrity and reconciliation, fraud and regulatory controls as test targets, device matrix chosen from real usage data, a test environment with a payment-network simulator, and a production monitoring plan for failed and stuck transfers.

</details>
