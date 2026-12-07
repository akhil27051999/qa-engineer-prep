# 08 A quarantined "flaky" test hid a real bug

> A checkout test that failed about 1 run in 12 was quarantined as flaky; the intermittent failure was a real race condition that logged customers out mid-checkout. Covers flaky-test triage, quarantine policy, token refresh races and deterministic tests for timing bugs. Targets `[2-4]` most.

## The bug report

ShopLite's web app uses short-lived access tokens (15 minutes) and a refresh token to get new ones. On **2026-08-28** the auth team turned on **refresh-token rotation**: each refresh token can be used once, and using it again is treated as theft and ends the session. This is a common security improvement.

- **2026-08-29**: the end-to-end test `checkout › returning customer can pay with saved card` starts failing about **1 run in 12**. The failure screenshot shows the login page instead of the payment step.
- **2026-09-01**: after several red pipelines, the test is tagged as flaky and quarantined (skipped in CI) with the note "env issue, test user gets logged out, investigate later". No owner, no date.
- **September**: support sees a slow rise in tickets: "I was logged out while paying and lost my place", "Had to log in three times to finish my order".
- **2026-10-06**: an analyst finds that **3.8%** of checkout sessions now end on the login page, up from **0.6%** before 2026-08-28. About **9,800** checkouts were interrupted over five weeks. The quarantined test is still skipped.

## Before you open the answers: how would testing have caught this?

1. The test failed on the *login page*. What does that tell you, and why might "env issue" be the wrong guess?
2. What changed around the date the test started failing?
3. What should a quarantine policy require so that a quarantined test is not forgotten?
4. How would you turn a 1-in-12 timing failure into a test that fails every time?
5. What production signal matches the test's failure?

<details><summary>Investigation</summary>

1. **Re-read the quarantined test's history.** It never failed before 2026-08-29. The first failure was the day after refresh-token rotation shipped. "Flaky since a specific day" usually means a change, not noise.
2. **Look at a failing trace.** The Playwright trace from a failed run shows, at the moment of failure, **two** `POST /api/auth/refresh` calls fired within 30 ms. The first returns `200`. The second returns `401 token_reused`, and the app's error handler sends the user to `/login`.
3. **Why two refreshes?** The checkout page loads cart, addresses and saved cards in parallel. When the access token has expired, each of the three calls notices on its own and starts a refresh with the same refresh token. With rotation, only the first one wins.
4. **Why only sometimes in CI?** The CI environment uses a 60-second access-token lifetime to exercise refresh. Only runs where the token expired exactly as checkout loaded hit the race. In production, with 15-minute tokens, any customer who spends more than 15 minutes before checkout can hit it.
5. **Match production.** The 401 `token_reused` count in auth logs jumps from near zero to thousands per day from 2026-08-28.

</details>

<details><summary>Root cause</summary>

**Technical:** the client had no "single-flight" refresh. Several requests that found an expired token each started their own refresh. Before rotation, reusing a refresh token was allowed, so the race was harmless. After rotation, the second refresh was treated as token theft and ended the session.

The fix: the client keeps one refresh promise; any request that needs a fresh token waits for that same promise. The server also got a short grace window where the just-rotated token can be reused once by the same client, which is a common way to soften this race.

**Process:** the team's quarantine practice had no owner, no expiry date and no requirement to look at the failure before quarantining it. The test was doing its job: it found a real bug on the first day. Quarantine turned the alarm off.

</details>

<details><summary>Why tests missed it</summary>

The tests did not miss it. **The process did.**

- The test failed the day after the change and the failure was visible in the trace.
- "Logged out during test" was assumed to be a test-environment problem because it had happened before for unrelated reasons (a shared test user being used by two pipelines).
- Quarantine removed the test from CI completely, so no one saw that it kept failing at the same rate.
- No one compared the start date of the flakiness with the deploy log.
- There was no lower-level test of the refresh logic with parallel requests, so the only signal was a slow end-to-end test.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. A deterministic UI test for the race.** This assumes the scenario app's client decides to refresh by checking the token's expiry time against the browser clock, so `page.clock` (Playwright v1.45+) can push it past expiry on demand instead of waiting.

```ts
import { test, expect } from '@playwright/test';

test('parallel calls after token expiry share a single refresh', async ({ page }) => {
  await page.clock.install();
  await page.goto('/login');
  await page.getByLabel('Email').fill('qa-user-a@example.com');
  await page.getByLabel('Password').fill(process.env.USER_A_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();

  const refreshCalls: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/auth/refresh')) refreshCalls.push(req.url());
  });

  await page.clock.fastForward('16:00'); // past the 15-minute access-token lifetime
  await page.getByRole('link', { name: 'Checkout' }).click(); // in-app navigation, fires 3 parallel API calls

  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  expect(refreshCalls).toHaveLength(1);
});
```

**2. A unit test for the client's token manager.** Call `getValidToken()` three times at once with an expired token and a fake refresh function; assert the fake was called once and all three calls got the same new token.

**3. A quarantine policy that keeps the signal.** For example:

```text
A test may be quarantined only if:
  - a ticket exists with an owner and a review date no more than 7 days away
  - the ticket links a trace or log of at least one failure, with a first guess at the cause
  - someone has checked the deploy log around the first failure date
Quarantined tests still run on every pipeline in a non-blocking job,
and their pass rate is shown on the team dashboard.
```

</details>

<details><summary>Postmortem</summary>

### Postmortem: Customers logged out mid-checkout; signal hidden by test quarantine

**Date of incident:** 2026-08-28 to 2026-10-07  
**Status:** Final  
**Severity:** SEV2 (checkout degraded for some users over a long period)  
**Author role:** QA engineer, web platform

#### Summary

Refresh-token rotation made parallel token refreshes end the user's session. Customers who had been on the site more than 15 minutes could be logged out at checkout. An end-to-end test caught this the next day but was quarantined as flaky and skipped for five weeks. The client now uses a single shared refresh, and the quarantine process has owners and expiry dates.

#### User impact

- About 9,800 checkouts interrupted by a forced logout over five weeks.
- Share of checkout sessions ending on the login page rose from 0.6% to 3.8%.
- No data loss; carts were saved, but customers had to sign in and find their place again.

#### Detection

Detected by an analyst on 2026-10-06 while investigating checkout drop-off. The end-to-end test had detected it on 2026-08-29.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-08-28 10:00 | Refresh-token rotation enabled |
| 2026-08-29 03:10 | First failure of the checkout test (login page shown) |
| 2026-09-01 16:30 | Test quarantined; note says "env issue"; no owner |
| 2026-09-08 | Support tickets about mid-checkout logouts begin to rise |
| 2026-10-06 14:00 | Analyst links checkout drop-off to forced logouts |
| 2026-10-06 17:00 | QA engineer opens the quarantined test's traces; sees the double refresh |
| 2026-10-07 12:00 | Server grace window deployed as mitigation; logouts drop to baseline |
| 2026-10-14 10:00 | Client single-flight refresh and deterministic test deployed; test un-quarantined |

#### Root cause

Parallel requests each started a token refresh. With rotation, the second refresh was treated as reuse and ended the session. The test that caught this was quarantined without investigation, so the signal was lost.

#### Why testing missed it

- The end-to-end test caught it, but was quarantined without looking at the trace or the deploy log.
- Quarantine removed the test from CI entirely, with no owner or expiry.
- No unit or deterministic test covered parallel refresh.

#### What went well

- The test caught the bug on day one, and its traces made the cause clear once someone looked.
- Server-side mitigation was available quickly.

#### What went poorly

- Five weeks between first signal and action.
- Previous unrelated test-user conflicts had trained the team to blame the environment.
- Support tickets were not connected to the auth change.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | Deterministic UI test with `page.clock` for parallel refresh; unit test for single-flight | Test gap | SDET | P1 |
| 2 | Quarantine policy: owner, ticket, trace, 7-day review date, deploy-log check | Process | QA lead | P1 |
| 3 | Quarantined tests run in a non-blocking job; pass rate on the team dashboard; alert on expired quarantines | Tooling | SDET | P1 |
| 4 | Dedicated test users per pipeline run to remove the old "shared user" flakiness | Tooling | SDET | P2 |
| 5 | Auth changes include a checklist item for concurrency and session behaviour | Process | Auth team lead | P2 |
| 6 | Alert on `token_reused` 401 rate | Tooling | SRE | P2 |

#### Lessons for the wider team

A flaky test is a bug report with poor reproduction steps. Find out what it is telling you before you silence it.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You say you would look at the failure screenshot or trace before calling a test flaky, and check what changed around the date it started failing.
- `[2-4]`: You separate "flaky test" from "flaky product", read the trace (two refresh calls), and make the timing bug deterministic with `page.clock` or a unit test. You describe a quarantine with an owner and expiry that still runs.
- `[4-5]`: You design the quarantine policy and dashboards for the whole team, fix the root causes of genuine test flakiness (shared test users) so people stop distrusting red builds, and tie test signals to production metrics.

</details>
