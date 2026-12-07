# 06 Feature flag left on for all users

> A half-built "express returns" feature, hidden behind a feature flag, was switched on for every production user when staging flag settings were copied to production. Covers feature-flag testing, testing both flag states, configuration as a release risk and server-side enforcement. Targets `[2-4]` most.

## The bug report

ShopLite is building **Express returns**: the customer requests a return and gets an instant refund before the item arrives back at the warehouse. Only trusted customers should get it, and fraud checks are not built yet. The feature is behind a flag called `express-returns`.

- In **staging**, `express-returns` is at 100% so testers can use it.
- In **production**, it should be at 0%.
- **2026-08-20 09:15 UTC**: while preparing an unrelated release, a release manager uses the flag tool's "copy settings from staging to production" action to sync a new flag. The action copies **all** flags, including `express-returns`.
- **2026-08-20 14:10 UTC**: the warehouse team asks why there are hundreds of "refunded, awaiting item" returns they never saw before.
- By the time the flag is turned off at 14:50 UTC: **1,306** express returns created, **$84,210.60** refunded before any item arrived. Over the next month, **97** of those items are never sent back, a loss of **$6,930.15**.

## Before you open the answers: how would testing have caught this?

1. A feature flag doubles the states your app can be in. Which states did the tests cover?
2. If a button is hidden by a flag, is the API behind it also protected by the flag?
3. Is flag configuration "code"? Who reviews a flag change, and is anything tested when it changes?
4. What production signal would show a hidden feature suddenly being used?
5. What should happen to a flag's production setting while the feature is still in development?

<details><summary>Investigation</summary>

1. **Confirm the feature is live.** As a normal customer account in production, open a delivered order. The **Express return** button is visible. It should not be.
2. **Check the flag tool's audit log.** At 09:15 UTC, `express-returns` in production changed from 0% to 100%, together with 11 other flags, in one "copy from staging" action.
3. **Check the other 11 flags.** Nine were already identical. Two others changed: one harmless UI tweak, and one debug panel for staff, now visible to all users (no data exposed, but embarrassing).
4. **Check the API.** `POST /api/returns/express` only checked that the user owned the order. It did not check the flag at all. Even with the button hidden, anyone calling the API directly could have used it all along.
5. **Measure impact.** Count express returns by creation time; all 1,306 are between 09:15 and 14:50.

</details>

<details><summary>Root cause</summary>

Three things lined up:

1. **A bulk config action with no review.** The flag tool allowed copying every flag from one environment to another in one click, with a summary screen that listed only the count of changed flags.
2. **No guard on unfinished features.** Nothing marked `express-returns` as "in development, must be off in production", so the tool and the pipeline had no way to object.
3. **The flag was only enforced in the UI.** The server endpoint trusted the client to hide the button, so the flag was a display switch, not a real control.

Feature flags are runtime configuration. Changing one can change behaviour for every user without a deploy, so they carry the same risk as a code change but usually get far less testing and review.

</details>

<details><summary>Why tests missed it</summary>

- **Tests ran only with the flag on.** The express-returns test suite forced the flag to `true`. No test checked that the feature is hidden *and* blocked when the flag is `false`.
- **No test looked at real production flag config.** Tests stubbed flags, so the production setting was never checked by anything.
- **The API test called the endpoint without a flag context**, and it passed, because the endpoint ignored the flag. A test with the flag off would have exposed this.
- **Flag changes are not deploys.** The release pipeline's smoke tests run on deploy. Nothing runs when a flag changes.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. Flag-off tests at UI and API level.** These target the scenario app; the UI test stubs the flag endpoint the front end reads.

```ts
import { test, expect } from '@playwright/test';

test('express return button is hidden when the flag is off', async ({ page }) => {
  await page.route('**/api/flags', (route) => route.fulfill({ json: { 'express-returns': false } }));
  await page.goto('/orders/ord_test_1001');
  await expect(page.getByRole('button', { name: 'Express return' })).toHaveCount(0);
});

test('express return API refuses when the flag is off for this user', async ({ request }) => {
  // FLAG_OFF_USER_TOKEN belongs to a test user outside the flag's targeting.
  const res = await request.post('/api/returns/express', {
    headers: { Authorization: `Bearer ${process.env.FLAG_OFF_USER_TOKEN}` },
    data: { orderId: 'ord_test_1001', reason: 'damaged' },
  });
  expect([403, 404]).toContain(res.status());
});
```

**2. Flag config as code, checked in CI.** If flag settings are exported to a JSON file in the repo (many teams do this so changes go through pull requests), a plain test can guard production:

```ts
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Flag = {
  key: string;
  lifecycle: 'in-development' | 'released' | 'permanent';
  environments: Record<string, { rolloutPercent: number }>;
};

const flags: Flag[] = JSON.parse(readFileSync('flags/flags.json', 'utf8'));

test('flags still in development are at 0% in production', () => {
  const leaking = flags.filter(
    (f) => f.lifecycle === 'in-development' && (f.environments.production?.rolloutPercent ?? 0) > 0,
  );
  expect(leaking.map((f) => f.key)).toEqual([]);
});
```

**3. Production synthetic check.** Every 15 minutes, a canary account outside all targeting loads an order page and fails if any in-development feature appears.

**4. Business metric alert.** "Express returns created per hour" was zero in production. Any non-zero value while the flag is meant to be off should page someone.

</details>

<details><summary>Postmortem</summary>

### Postmortem: Express returns enabled for all production users

**Date of incident:** 2026-08-20  
**Status:** Final  
**Severity:** SEV1 (financial loss)  
**Author role:** QA lead

#### Summary

A "copy flags from staging to production" action turned on the unfinished `express-returns` feature for every user for 5 hours 35 minutes. 1,306 customers received instant refunds before returning items. The flag was turned off, the API now enforces the flag, and in-development flags are blocked from production by CI.

#### User impact

- 1,306 express returns; $84,210.60 refunded before items arrived.
- 97 items never returned; $6,930.15 lost.
- A staff debug panel was visible to all users for the same period (no data exposed).

#### Detection

The warehouse team noticed unusual "refunded, awaiting item" returns about 5 hours after the change. No alert existed.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-08-20 09:15 | "Copy from staging" changes 12 production flags, including `express-returns` |
| 2026-08-20 09:19 | First express return created in production |
| 2026-08-20 14:10 | Warehouse team asks about unusual returns |
| 2026-08-20 14:35 | On-call finds the flag change in the audit log |
| 2026-08-20 14:50 | `express-returns` and debug panel flags set back to 0% |
| 2026-08-22 10:00 | API enforces the flag server-side |
| 2026-09-03 10:00 | Flag config moved to a reviewed repo file with CI checks; bulk copy disabled for production |

#### Root cause

A bulk copy action changed production flags with no per-flag review. Nothing marked `express-returns` as unfinished, and the API did not check the flag, so the flag change exposed the full feature.

#### Why testing missed it

- Tests covered the flag-on state only.
- No test checked real production flag settings.
- API tests did not cover the flag-off case, so the missing server check was never found.
- Flag changes did not trigger any tests.

#### What went well

- The flag tool's audit log showed exactly what changed and when.
- Turning the flag off stopped new cases immediately.

#### What went poorly

- Five hours to detect.
- Fraud and finance had no warning that an unfinished refund flow could reach production.
- The copy action showed a count, not a list, of changed flags.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | For every flag, test both states at UI and API level | Test gap | QA engineer | P1 |
| 2 | Server-side flag enforcement for every flagged endpoint, with an API test per endpoint | Test gap | Backend engineer | P1 |
| 3 | Flag config in a repo file; CI fails if an in-development flag is above 0% in production | Tooling | SDET | P1 |
| 4 | Disable bulk copy into production; per-flag changes need a second reviewer | Process | Release manager | P1 |
| 5 | Alert on any use of an in-development feature in production | Tooling | SRE | P2 |
| 6 | Every flag has an owner and an expiry date; stale flags reviewed monthly | Process | Engineering manager | P3 |

#### Lessons for the wider team

A flag change is a production change. Test both states, enforce the flag on the server, and review flag changes like code.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You say "test with the flag on *and* off" and check the feature is hidden when off. You ask what the production setting is.
- `[2-4]`: You notice hiding a button is not security and test the API with the flag off. You suggest flag config as code with a CI check, and a synthetic check in production.
- `[4-5]`: You treat flags as production changes that need review, lifecycle (owner, expiry, cleanup) and monitoring. You design guardrails (no bulk copy into production, in-development flags blocked) and connect the incident to business metrics, not just tests.

</details>
