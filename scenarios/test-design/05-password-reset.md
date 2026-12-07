# 05 How would you test a password reset flow?

> Test design for "forgot password": request, email link, token rules and setting a new password. Strong on security thinking. Targets `[0-2]` and `[2-4]` most.

## The prompt

> "On ShopLite's login page there's a 'Forgot password?' link. The user enters their email, gets an email with a reset link, clicks it, sets a new password and is logged in. How would you test it?"

## Clarifying questions to ask

1. How long is the link valid? Can it be used more than once?
2. If the user requests three emails, are the older links still valid?
3. What does the page say for an email that has no account?
4. Is there a rate limit on reset requests per email and per IP?
5. Does a reset log out other sessions and cancel "remember this device" tokens?
6. Does the user get a "your password was changed" email?
7. Password rules: length, banned common passwords, reuse of old passwords?
8. Does the user need MFA after resetting, or does the reset bypass it?
9. How do we read emails in test environments (a mail catcher such as a local SMTP test server, or a test inbox API)?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Account takeover through a guessable, reusable or leaked token | Critical | The reset link is effectively a password |
| Token leaks to third parties through the `Referer` header or analytics | High | Reset page loads third-party scripts with the token in the URL |
| Host header poisoning: attacker makes the email link point to their domain | High | Link built from the request's `Host` header |
| User enumeration through different messages or timing | Medium | Lets attackers build email lists |
| Email abuse (spamming someone with resets) | Medium | No rate limit |
| Old sessions stay logged in after a reset | High | Attacker who already had access keeps it |
| Email never arrives or link points to the wrong environment | High | Users locked out; support load |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Request reset for a real account: email arrives, link opens the "set new password" page, new password works, old one doesn't.
- Confirmation email "your password was changed" is sent.
- After reset, the user is logged in (or sent to login, as specified).

**Negative and edge**

- Unknown email: same on-screen message as a known email ("If an account exists, we've sent an email").
- Email with different case or surrounding spaces.
- Link used twice: second use fails.
- Three requests in a row: only the newest link works (or all work until expiry, as agreed).
- Link opened in a different browser or device.
- Token tampered (one character changed, truncated, empty).
- New password equal to current password; mismatched confirmation field.
- Password changed by another route (profile page) after the reset email was sent: old reset link should die.
- Account locked or deactivated requests a reset.
- SSO-only account requests a reset (no local password).

**Boundary values** (example rules: link valid 60 minutes, password 8–64 characters, 3 requests per hour)

| Input | Values |
|---|---|
| Link age | 59 min (works), 60 min (agree whether inclusive), 61 min (expired) |
| Password length | 7 (rejected), 8, 64 (accepted), 65 (rejected) |
| Reset requests per email per hour | 3 (sent), 4th (rate limited, same generic message) |

**Security**

- Token is long and random (for example 128 bits or more from a secure random source), not based on email or time.
- Token is stored hashed on the server.
- Link always uses the configured site URL, not the request's `Host` header: send the request with `Host: evil.example` and check the email link.
- Reset page sets `Referrer-Policy: no-referrer` (or similar) and loads no third-party scripts while the token is in the URL.
- All other sessions are ended after reset.
- MFA is still required after reset, if the account had it.
- No password or token in logs.

**Performance**

- Email delivery time in staging (agree a target, for example within a minute).
- Rate limiter holds under a burst of requests.

**Accessibility**

- Password rules shown before the user types, not only as an error.
- Show-password toggle is a button with a name and state.
- Errors announced and linked to fields.

**Compatibility**

- Link opened from common email clients on desktop and mobile, including in-app browsers.
- Link wrapped by email click-tracking still works.

**Data**

- Token table: one active token per user (if that's the rule); used tokens marked; expired ones cleaned up.
- Audit log entry for the reset (who, when, from which IP).

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Token generation and expiry check with a fake clock; password rule validation | Exact time and length boundaries |
| API | Request reset (known and unknown email give identical status and body), rate limit, token reuse, tampered token, Host header, sessions revoked | Security rules are server-side |
| Integration | Email content via a mail catcher in the test environment: link domain, single link, no token in subject | Emails are a separate system and break separately |
| UI (Playwright) | One end-to-end reset: request, read the email from the mail catcher API, open link, set password, log in | Proves the full journey once |

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Steps | Expected |
|---|---|---|---|
| PR-01 | Happy path | Request reset, open link, set `N3w-Passw0rd!`, log in | Login works with new password, fails with old |
| PR-02 | Unknown email | Request for `nobody@example.com` | Same message and status as a known email; no email sent |
| PR-03 | Link reuse | Use a link, then open it again | "This link has expired or was already used" |
| PR-04 | Expiry boundary | Fake time to 61 min after request, open link | Expired message |
| PR-05 | Old links die | Request 2 resets, open the first link | Rejected (if only newest is valid) |
| PR-06 | Host header poisoning | `POST /api/password-reset` with `Host: evil.example` | Email link still uses the real site domain |
| PR-07 | Sessions revoked | Log in on browser A, reset on browser B | Browser A is logged out on next request |
| PR-08 | Rate limit | 4 requests within an hour | 4th not sent; user sees the same generic message |

</details>

<details><summary>Playwright snippet: end-to-end reset using a mail catcher</summary>

Targets the made-up ShopLite app in a test environment that sends email to a local mail catcher. The mail catcher API URL and response shape (`{ messages: [{ to, html }] }`) are assumptions; adjust to your tool.

```ts
import { test, expect, type APIRequestContext } from '@playwright/test';

const MAIL_API = process.env.MAIL_API ?? 'http://localhost:8025/api/messages';

async function latestResetLink(request: APIRequestContext, to: string): Promise<string> {
  let link = '';
  await expect
    .poll(
      async () => {
        const res = await request.get(MAIL_API);
        const body = (await res.json()) as { messages: { to: string; html: string }[] };
        const mail = body.messages.find((m) => m.to === to);
        const match = mail?.html.match(/href="([^"]*\/reset-password\?token=[^"]+)"/);
        link = match ? match[1] : '';
        return link;
      },
      { timeout: 30_000 },
    )
    .not.toBe('');
  return link;
}

test('user can reset password from the emailed link', async ({ page, request }) => {
  const email = 'reset.user@example.com';
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText(/if an account exists/i)).toBeVisible();

  const link = await latestResetLink(request, email);
  expect(new URL(link).origin).toBe(new URL(page.url()).origin);

  await page.goto(link);
  await page.getByLabel('New password', { exact: true }).fill('N3w-Passw0rd!');
  await page.getByLabel('Confirm new password').fill('N3w-Passw0rd!');
  await page.getByRole('button', { name: 'Save password' }).click();

  await expect(page).toHaveURL(/\/account$/);
});
```

The `origin` assertion is cheap and catches "email links point to staging" (see [escaped bug 09](../escaped-bugs/09-email-links-point-to-staging.md)).

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Expiry, reuse, unknown email, password rules with boundary values, confirmation email.
- `[2-4]`: Same response for known and unknown email, rate limits, Host header check, session revocation, reading emails in automation via a mail catcher instead of a real inbox.
- `[4-5]`: Treats the token as a credential (entropy, hashed storage, referrer leaks), links the flow to MFA and account recovery policy, asks for audit logs and alerting on reset spikes.

</details>
