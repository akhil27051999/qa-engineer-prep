# 07 Migration dropped a column an old app version still used

> A database migration removed a column in the same release that stopped using it, and every user on an older mobile app version got an error screen on launch. Covers backward compatibility, expand/contract migrations, contract tests and supported-version testing. Targets `[4-5]` most.

## The bug report

ShopLite's mobile app talks to `profile-api`. Users do not all update their apps at once, so the API still serves older app versions through `/api/v1/...` endpoints, while newer apps use `/api/v2/...`.

- The team splits the single `users.phone` column (for example `+14155550123`) into `phone_country_code` and `phone_number`, to support better validation in app **v6.0**.
- **2026-09-15 06:00 UTC**: release goes out. It contains: the migration that adds the two new columns, copies the data across, **and drops `phone`**; plus the v2 API changes for app v6.0.
- **2026-09-15 06:05 UTC onward**: users on app **v5.x** see "Something went wrong. Please try again." on launch. They cannot get past it.
- About **41,200** daily active users are on v5.x (about 18% of mobile users). The app store gets **380** one-star reviews that day.
- Users on v6.0 and on the web are fine.

## Before you open the answers: how would testing have caught this?

1. Which app versions are still in use, and which API endpoints do they call?
2. What does the v1 endpoint read from the database?
3. During a rolling deploy, does old server code ever run against the new schema?
4. Can you roll back a migration that dropped a column? What happens to the data?
5. What is the safe order of steps for removing a column?

<details><summary>Investigation</summary>

1. **Split errors by client.** API error rate by `X-App-Version` header: 100% of `GET /api/v1/profile` calls fail with `500`; all are app v5.x. v2 calls are fine.
2. **Read the server log.** `ERROR: column "phone" does not exist` from the v1 profile handler. That handler used a hand-written SQL query, `SELECT id, name, email, phone FROM users WHERE id = $1`, that nobody had touched in a year.
3. **Why the app is stuck.** App v5.x loads the profile at startup. If it fails, it shows the generic error screen with no way forward.
4. **Rolling deploy effect.** For about four minutes during the deploy, old pods (still running the previous build) also hit the new schema. Their errors were drowned out by the v1 errors, but they would have happened even without the v1 bug.
5. **Rollback options.** Rolling back the code does not bring the column back. Re-running the old schema adds an empty column. The fix is a new migration: re-add `phone` and fill it from `phone_country_code || phone_number`.

</details>

<details><summary>Root cause</summary>

The release combined three steps that need to be separate: adding the new columns, moving the code to them, and dropping the old column. Any client or code path still using `phone` broke the moment the migration ran.

The safe pattern is **expand / contract** (also called parallel change):

```text
Release 1  EXPAND     add new columns; write to both old and new; backfill old rows
Release 2  MIGRATE    switch reads to new columns; old clients still served from old
           WAIT       until usage of old clients/endpoints is near zero (measured, not guessed)
Release 3  CONTRACT   drop the old column, once nothing reads it
```

Contributing causes:

- The v1 endpoint had raw SQL that was not found by the code search for `phone` (the search was for the ORM field name `user.phone`).
- There was no list of supported app versions with a test for each.
- Nothing required migrations to be backward compatible with the previous code release.

</details>

<details><summary>Why tests missed it</summary>

- **API tests only covered v2.** The v1 endpoints had no tests in the current suite; they were "legacy".
- **The test environment always ran new code with new schema together.** No test ran the *previous* code version, or the v1 endpoints, against the migrated schema.
- **Mobile testing used the latest app build.** No one tested app v5.x against the new backend.
- **No contract tests.** The v5.x app's expectations of `/api/v1/profile` (status 200, `phone` as a string) were not written down anywhere a pipeline could check.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. API tests for every supported client version.** Runs against the scenario app with the release's migrations applied.

```ts
import { test, expect } from '@playwright/test';

// Keep this list in sync with the "supported app versions" policy.
const supportedAppVersions = ['5.8.0', '5.9.2', '6.0.0'];

for (const version of supportedAppVersions) {
  test(`GET /api/v1/profile works for app ${version}`, async ({ request }) => {
    const res = await request.get('/api/v1/profile', {
      headers: { 'X-App-Version': version, Authorization: `Bearer ${process.env.USER_A_TOKEN}` },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(typeof body.phone).toBe('string');
    expect(body.phone).toMatch(/^\+\d{7,15}$/);
  });
}
```

**2. Consumer-driven contract tests.** Each app version publishes a contract (for example with Pact): "I call `GET /api/v1/profile` and need `phone` as a string". The API pipeline verifies all contracts for supported versions before deploying. A contract from v5.x would have failed the moment `phone` disappeared.

**3. N-1 compatibility test in CI.** Apply the new migrations, then run the *previous* release's API test suite against them. If the old code breaks on the new schema, the migration is not backward compatible.

**4. Data checks before the contract step.** Before dropping the old column, confirm the backfill is complete and nothing reads it:

```sql
-- Must return 0 before phone can be dropped.
SELECT COUNT(*) AS not_backfilled
FROM users
WHERE phone IS NOT NULL
  AND (phone_country_code IS NULL OR phone_number IS NULL);
```

Plus: API logs show zero `/api/v1/profile` calls for an agreed period, or the remaining versions are forced to update first.

</details>

<details><summary>Postmortem</summary>

### Postmortem: App v5.x unusable after `users.phone` was dropped

**Date of incident:** 2026-09-15  
**Status:** Final  
**Severity:** SEV1 (app unusable for a group of users)  
**Author role:** QA lead, mobile platform

#### Summary

A release dropped `users.phone` in the same step that moved new code to two replacement columns. The v1 profile endpoint, still used by app v5.x, queried `phone` and returned 500. v5.x users could not get past the launch screen for about 3 hours 15 minutes. A new migration re-added and backfilled the column.

#### User impact

- About 41,200 daily users on app v5.x saw an error screen on launch and could not use the app.
- 380 one-star reviews on the day.
- No data lost: phone numbers were in the new columns and were copied back.

#### Detection

API error-rate alert fired at 06:09 UTC, four minutes after errors began.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-09-15 06:00 | Release starts; migration runs (add, backfill, drop `phone`) |
| 2026-09-15 06:05 | `/api/v1/profile` errors begin |
| 2026-09-15 06:09 | Error-rate alert fires |
| 2026-09-15 06:30 | On-call links errors to app v5.x and the missing column |
| 2026-09-15 06:45 | Code rollback attempted; errors continue (column still gone) |
| 2026-09-15 08:40 | New migration re-adds `phone` and backfills it from the new columns |
| 2026-09-15 09:20 | v1 handler fixed and deployed; errors stop |

#### Root cause

The migration dropped a column in the same release that stopped using it. A raw SQL query in the v1 endpoint still read the column, and app v5.x depends on that endpoint at startup.

#### Why testing missed it

- No tests for v1 endpoints.
- No test of old code or old clients against the new schema.
- No contract tests from older app versions.
- The search for usages missed raw SQL.

#### What went well

- The alert fired within four minutes.
- Data had been backfilled into the new columns, so nothing was lost.

#### What went poorly

- Rollback did not help, which cost two hours.
- No one owned the list of supported app versions.
- The migration was reviewed as a schema change, not as a compatibility change.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | API tests for every supported app version's endpoints | Test gap | QA engineer | P1 |
| 2 | Consumer-driven contract tests for mobile app versions, verified before API deploy | Tooling | SDET | P1 |
| 3 | CI step: run previous release's API suite against new migrations (N-1 check) | Tooling | SDET | P1 |
| 4 | Migration review checklist: expand/contract only; no drop in the same release as the code switch | Process | Backend lead | P1 |
| 5 | Supported app version policy with an owner, plus a minimum-version force-update mechanism | Process | Mobile lead | P2 |
| 6 | Dashboard of traffic by app version and API version, used before any contract step | Tooling | SRE | P2 |

#### Lessons for the wider team

Schema changes must work with the code and clients that are already out there. Expand first, measure, then contract.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You ask "which app versions are still in use?" and suggest testing the old app against the new backend. You know a database change can break things the code change did not touch.
- `[2-4]`: You write API tests per supported client version, suggest contract tests, and know that rolling back code does not undo a dropped column. You check the backfill with SQL.
- `[4-5]`: You explain expand/contract and N-1 compatibility, make version support a measured policy with an owner, and add pipeline gates so unsafe migrations cannot merge. You plan rollback before the release, not during the incident.

</details>
