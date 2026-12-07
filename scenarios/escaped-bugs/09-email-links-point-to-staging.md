# 09 Email links pointing to staging

> After a deployment config change, production emails linked to the staging site because a missing setting fell back to a staging URL. Covers configuration testing, fail-fast defaults, email testing and post-deploy smoke checks. Targets `[0-2]` most.

## The bug report

ShopLite's `notification-service` sends password-reset emails and order confirmations. Links in the emails are built from a setting called `APP_BASE_URL`.

- Production site: `https://shoplite.example.com`
- Staging site: `https://staging.shoplite.example.com`

On **2026-10-20 10:00 UTC**, the platform team moved `notification-service` to a new deployment configuration format. The code did not change.

- **2026-10-20 afternoon**: support tickets arrive:
  > "I clicked 'Reset password' in the email and it says the link has expired. I tried three times."
  > "The 'View your order' button in my confirmation email asks me to log in, and then says my account doesn't exist."
- A support agent notices the links go to `staging.shoplite.example.com`.
- Between 10:00 and 17:30 UTC: **4,630** password-reset emails and **18,900** order confirmations went out with staging links.

## Before you open the answers: how would testing have caught this?

1. Where does the email get its link host from? What happens if that setting is missing?
2. Would a test in the staging environment have caught this? Why or why not?
3. What did users see, and is there a security problem as well as a usability one?
4. What check could run right after a production deploy?
5. What should a service do at startup if a required setting is missing?

<details><summary>Investigation</summary>

1. **Look at a real email.** Support forwards one. The reset link is `https://staging.shoplite.example.com/reset?token=<token>`.
2. **Check the running config.** The production `notification-service` pod has no `APP_BASE_URL` environment variable. The old config had it; the new config format was converted by a script that skipped variables defined in a separate shared file.
3. **Read the code.**
   ```ts
   const baseUrl = process.env.APP_BASE_URL ?? 'https://staging.shoplite.example.com';
   ```
   The fallback was added two years earlier "so local development works".
4. **Explain the user errors.** Staging has its own user database. Production reset tokens are not valid there, so staging shows "link expired". Production customers have no staging accounts, so "View your order" fails too.
5. **Check for exposure.** Staging access logs now hold 4,630 production reset tokens in URLs. Staging logs are readable by a wider group than production logs, so those tokens count as exposed.

</details>

<details><summary>Root cause</summary>

- **A required setting had a silent default**, and the default was a real environment's URL. Missing config did not fail; it quietly sent users to the wrong place.
- **The config migration script** dropped variables defined in a shared file. Nobody compared the old and new resolved config.
- **The fallback made staging tests useless for this bug.** In staging, the "correct" value and the fallback are the same URL, so every staging test passes whether the setting is present or not.

The fix: no default for required settings in deployed environments. The service validates its config at startup and refuses to start if `APP_BASE_URL` is missing or does not match the expected host for the environment. Then it can't be deployed half-configured.

Security follow-up: all reset tokens issued in the window were invalidated, and staging logs from that window were purged.

</details>

<details><summary>Why tests missed it</summary>

- **Email tests ran in staging, where the fallback is correct.** They checked "the email has a reset link" and that the link worked, which it did, in staging.
- **No test checked the link host against the environment.** And even if it had, in staging the fallback matches.
- **No post-deploy check in production sent a real email.** The production smoke test checked that the service was healthy (`/healthz` returned 200), not that it did its job correctly.
- **Config changes were not tested.** "Infra only, no code change" skipped the release checklist.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. Unit test: missing required config fails fast.** Runs anywhere, catches the design flaw.

```ts
import { test, expect } from '@playwright/test';
import { loadConfig } from '../src/config';

test('config loading fails when APP_BASE_URL is missing', () => {
  expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/APP_BASE_URL/);
});

test('production config may not point at a staging host', () => {
  expect(() =>
    loadConfig({ NODE_ENV: 'production', APP_BASE_URL: 'https://staging.shoplite.example.com' }),
  ).toThrow(/staging/);
});
```

**2. Email link test, run in every environment including after the production deploy.** The scenario app exposes a test-only endpoint that returns the last email sent to a given address (in test environments a mail catcher such as Mailpit or MailHog does the same job). In production, use a dedicated synthetic account.

```ts
import { test, expect } from '@playwright/test';

test('password reset email links to this environment', async ({ request, baseURL }) => {
  const to = 'qa-synthetic-user@example.com';
  await request.post('/api/auth/forgot-password', { data: { email: to } });

  const mail = await (await request.get(`/api/test-support/last-email?to=${encodeURIComponent(to)}`)).json();
  const links = [...String(mail.html).matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

  expect(links.length).toBeGreaterThan(0);
  for (const link of links) {
    expect(new URL(link).origin, `bad link: ${link}`).toBe(new URL(baseURL ?? '').origin);
  }
});
```

**3. Config diff in CI for deploy config changes.** Render the old and new configuration for each environment and fail if any variable disappears without being explicitly listed as removed.

**4. Manual test case for any email change:** "Trigger each email type in the target environment. Hover or copy every link. Expected: every link uses that environment's host, uses HTTPS, and opens the right page while signed in as the recipient."

</details>

<details><summary>Postmortem</summary>

### Postmortem: Production emails linked to the staging site

**Date of incident:** 2026-10-20  
**Status:** Final  
**Severity:** SEV2 (password reset broken; reset tokens exposed to a wider internal group)  
**Author role:** QA engineer, notifications

#### Summary

A deployment config migration dropped `APP_BASE_URL` from `notification-service` in production. The code fell back to the staging URL, so 23,530 emails linked to staging for 7.5 hours. The variable was restored, tokens from the window were invalidated, and the service now refuses to start with missing config.

#### User impact

- 4,630 customers received password-reset links that did not work.
- 18,900 order confirmations had "View your order" links that did not work.
- 4,630 valid production reset tokens were written to staging logs, which a wider internal group can read. No misuse found; tokens invalidated.

#### Detection

Support tickets, about 6 hours after the deploy. A support agent spotted the staging host in a forwarded email.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-10-20 10:00 | New deployment config for `notification-service` goes live |
| 2026-10-20 10:02 | First email with a staging link sent |
| 2026-10-20 15:55 | Support agent notices the staging host; escalates |
| 2026-10-20 16:40 | On-call confirms `APP_BASE_URL` missing in production |
| 2026-10-20 17:30 | Variable restored; service restarted; correct links from here |
| 2026-10-20 19:00 | All reset tokens from the window invalidated; staging logs for the window purged |
| 2026-10-21 10:00 | Affected customers sent a fresh reset email and an apology |
| 2026-10-28 10:00 | Fail-fast config validation and post-deploy email check deployed |

#### Root cause

A required setting had a silent fallback to the staging URL. A config migration script dropped the setting, and the fallback hid the problem.

#### Why testing missed it

- Email tests ran in staging, where the fallback equals the correct value.
- No post-deploy production check exercised email content.
- The config migration had no diff check and skipped the release checklist.

#### What went well

- The support agent read the link, not just the error message.
- Restoring the variable fixed new emails immediately.

#### What went poorly

- Six hours to detect.
- The health check said "healthy" while every email was wrong.
- The security impact (tokens in staging logs) was noticed late in the incident.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | Remove fallbacks for required settings; validate config at startup | Tooling | Backend engineer | P1 |
| 2 | Unit tests: missing or wrong-environment `APP_BASE_URL` fails startup | Test gap | QA engineer | P1 |
| 3 | Post-deploy check in every environment: send each email type to a synthetic account and verify link hosts | Test gap | SDET | P1 |
| 4 | CI diff of resolved config for deploy-config changes | Tooling | Platform engineer | P2 |
| 5 | "Config-only" changes follow the same release checklist as code | Process | Release manager | P2 |
| 6 | Incident checklist item: "were secrets or tokens sent anywhere unexpected?" | Process | Security lead | P3 |

#### Lessons for the wider team

A required setting should break loudly when missing, never fall back to another environment. Test what the service produces, not just that it is up.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You click and hover the links in emails during testing and check the host. You notice that a "link expired" error might mean the link points to the wrong place, and put the full link in the bug report.
- `[2-4]`: You explain why staging tests could not catch it (fallback equals staging), write a test asserting link hosts match the environment, and add a post-deploy check using a synthetic account and a mail catcher.
- `[4-5]`: You push fail-fast config validation as a platform standard, treat config changes as releases, and spot the security side: production tokens in staging logs need invalidating.

</details>
