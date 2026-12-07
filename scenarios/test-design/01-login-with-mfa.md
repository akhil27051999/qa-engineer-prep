# 01 How would you test a login page with MFA?

> Test design for a username/password login followed by a one-time code from an authenticator app. Covers authentication risks, time-based codes, lockout and session handling. Targets `[0-2]` and `[2-4]` most.

## The prompt

> "Our app, ShopLite, has a login page. After the password, users with MFA turned on must enter a 6-digit code from an authenticator app. There's also a 'Remember this device for 30 days' checkbox. How would you test it?"

MFA means multi-factor authentication: proving who you are with two different things, here something you know (password) and something you have (the phone that generates codes). The codes are **TOTP** (time-based one-time passwords, defined in RFC 6238): the app and the server share a secret and both compute a new code every 30 seconds.

## Clarifying questions to ask

Ask these before listing tests. Each answer changes what you test.

1. Which MFA methods exist: authenticator app only, or also SMS, email codes, backup codes, passkeys?
2. How many failed attempts before lockout, for password and for the code separately? Is lockout per account or per IP? How long does it last?
3. How much clock drift does the server accept? (Many servers accept the code from one 30-second step before or after. Ask, don't assume.)
4. Can a code be used twice inside its 30-second window?
5. What does "remember this device" store: a cookie, for how long, and is it cancelled when the password changes?
6. Is MFA optional or forced for some roles (for example admins)?
7. What happens if the user loses their phone: recovery codes, support reset?
8. Which browsers and devices are supported? Is there a native mobile app using the same API?
9. Are there SSO (single sign-on) logins that skip this page?
10. What are the password rules (min and max length, allowed characters)?

<details><summary>Risk map</summary>

| Risk | Impact | Likelihood | Why |
|---|---|---|---|
| MFA can be skipped (go straight to a logged-in URL after step 1) | Critical | Medium | Step 2 is often a separate page; the session may already be partly valid |
| Brute force of the 6-digit code | Critical | Medium | Only 1,000,000 combinations; without a limit it is guessable |
| Lockout too aggressive or never resets | High | Medium | Locks real users out, floods support |
| Clock drift rejects valid codes | High | Medium | Phones and servers drift; users see "invalid code" for a correct code |
| Remember-device cookie lives forever or survives a password change | High | Low | Stolen laptop keeps access |
| Error messages reveal whether the email exists (user enumeration) | Medium | High | "No account with that email" helps attackers |
| Accessibility: code field unusable with screen reader or autofill | Medium | Medium | Users cannot log in at all |

Test the top rows first: anything that lets someone in who should not get in, or keeps out someone who should.

</details>

<details><summary>Test ideas</summary>

**Functional**

- Valid password and valid code logs in and lands on the right page (or the page the user tried to open before login).
- User without MFA logs in with password only.
- "Remember this device" ticked: next login on the same browser skips the code step. Unticked: code asked again.
- Recovery code logs in once, then is marked used.
- Logout ends the session; the back button does not show account pages.

**Negative and edge**

- Wrong password, right code; right password, wrong code.
- Code from a different account's authenticator.
- Same valid code used twice in the same window (should fail the second time; RFC 6238 says a verifier should not accept the same code again after a successful check).
- Code with spaces ("123 456"), pasted with a trailing newline, typed with leading zeros ("012345"). Leading zeros are a classic bug: the code is stored or compared as a number and loses the zero.
- Session times out on the code page, then the user submits a code.
- Two tabs: log in on one, enter code on the other.
- Email in different case (`Ana@Example.com` vs `ana@example.com`).

**Boundary values** (confirm the real limits; these are example numbers)

| Input | Values to test |
|---|---|
| Code length (6) | 5 digits, 6 digits, 7 digits, empty |
| Code time window (30 s steps, drift of ±1 step assumed) | code from current step, previous step (accepted if drift allowed), two steps ago (rejected), next step |
| Failed code attempts (lockout at 5 assumed) | 4 fails then correct code works; 5th fail locks; 6th attempt with a correct code is still refused |
| Lockout duration (15 min assumed) | try at 14:59 (refused), at 15:00 (allowed) |
| Remember device (30 days) | day 29 (skips code), day 30 boundary, day 31 (asks for code) |
| Password length (min 8, max 64 assumed) | 7, 8, 64, 65 characters |

**Security**

- Open the post-login URL directly after step 1 without a code: must redirect to the code page or login.
- Replay the step-2 request with a captured session from step 1 of another login.
- Rate limit on the code endpoint per account and per IP.
- Same error text and similar response time for "unknown email" and "wrong password".
- Session cookie flags: `HttpOnly`, `Secure`, `SameSite`. New session ID issued after login (prevents session fixation).
- Remember-device token is cancelled when the password changes or MFA is reset.
- The TOTP secret never appears in API responses or logs after setup.

**Performance**

- Login response time under normal load (agree a target, for example p95 under 1 s, with the team).
- Behaviour when many users log in at once at 9:00 on Monday: rate limiting must not block real users behind one office IP.

**Accessibility**

- Code field has a visible label and `autocomplete="one-time-code"` so phones can suggest the code from SMS.
- Errors are announced to screen readers and linked to the field.
- Whole flow works by keyboard; focus moves to the code field on step 2.
- No time limit on the code page that a slower user cannot extend (WCAG 2.2.1 Timing Adjustable).

**Compatibility**

- Supported browsers (Chromium, Firefox, WebKit/Safari), mobile browsers, password managers filling both steps.
- Private/incognito mode (remember-device cookie should not persist after the window closes).

**Data**

- Accounts in every state: no MFA, MFA on, locked, recovery codes all used, password expired.
- Accounts with Unicode in the password (`pässwörd`, emoji).

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why here |
|---|---|---|
| Unit | Code check with fake time: current step, ±1 step, ±2 steps, leading zeros, reuse | Time can be controlled exactly; runs in milliseconds |
| Unit | Lockout counter and reset timing | Pure logic; boundary values are cheap to cover |
| API | Login + code endpoints: wrong code, lockout after N, rate limit, enumeration (same status and body), skipping step 2 | Security rules live on the server; no browser needed |
| UI (Playwright) | One happy path with a real TOTP generated in the test; one "remember device" path; one a11y scan | Proves the pages are wired together; keep it to a few tests |
| Manual / exploratory | Real phone authenticator, password managers, screen reader walkthrough | Hard to automate and changes rarely |

Most security checks belong at API level: they are faster, more stable and a UI test cannot prove the server enforces the rule anyway.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Preconditions | Steps | Expected |
|---|---|---|---|---|
| LOGIN-01 | Happy path with MFA | User `mfa.user@example.com` with MFA on | Enter email and password, submit; enter current code | Lands on `/account`; session cookie set |
| LOGIN-02 | Code with leading zero | Fake clock set so the code is `0xxxxx` | Enter the code as shown | Accepted |
| LOGIN-03 | Reused code | User just logged in with code C | Log out; log in again using code C in the same 30 s step | "Invalid code"; not logged in |
| LOGIN-04 | Lockout at 5 failed codes | Fresh user | Enter 5 wrong codes, then the correct code | Account locked message; correct code refused |
| LOGIN-05 | Skip step 2 | Password step done, code page shown | Open `/account` directly | Redirected to code page; no account data returned |
| LOGIN-06 | Remember device expires | Device remembered 31 days ago (fake time or seeded cookie) | Log in | Code is asked again |
| LOGIN-07 | Enumeration | None | Log in with unknown email; with known email and wrong password | Same message, same status code |
| LOGIN-08 | Password change revokes remembered devices | Device remembered | Change password on another device; log in on the remembered one | Code is asked |

</details>

<details><summary>Playwright snippet: happy path with a real TOTP code</summary>

This targets the made-up ShopLite app (set `baseURL` in `playwright.config.ts`). It needs a test user whose TOTP secret is known to the test, stored as a CI secret, never in the repo. It uses the `otpauth` package (`npm i -D otpauth`).

```ts
import { test, expect } from '@playwright/test';
import * as OTPAuth from 'otpauth';

const email = process.env.MFA_TEST_EMAIL ?? 'mfa.user@example.com';
const password = process.env.MFA_TEST_PASSWORD ?? '<test-password>';
const secret = process.env.MFA_TEST_SECRET ?? '<base32-secret>';

function currentCode(): string {
  const totp = new OTPAuth.TOTP({
    secret: OTPAuth.Secret.fromBase32(secret),
    digits: 6,
    period: 30,
    algorithm: 'SHA1',
  });
  return totp.generate();
}

test('user with MFA can log in with a valid authenticator code', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page.getByRole('heading', { name: 'Enter your code' })).toBeVisible();
  await page.getByLabel('6-digit code').fill(currentCode());
  await page.getByRole('button', { name: 'Verify' }).click();

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
});
```

A flake risk worth mentioning: if the code is generated at second 29 of a step and submitted at second 31, it may be rejected when the server allows no drift. Fix it by waiting for a fresh step when fewer than 3 seconds remain, or by testing time logic at unit level with a fake clock.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Asks clarifying questions before listing tests. Covers happy path, wrong password, wrong code, lockout, and uses real boundary values (5, 6, 7 digits; attempt 4, 5, 6). Mentions leading zeros.
- `[2-4]`: Splits work by level: time logic in unit tests with a fake clock, security rules at API level, a thin UI layer. Knows how to generate a TOTP in the test, keeps secrets out of the repo, and names the "skip step 2" and enumeration risks.
- `[4-5]`: Starts from a risk map and says what to test first. Talks about recovery flows and support cost, rate limiting per account vs per IP trade-offs, how MFA test users are provisioned per environment, and how to keep auth tests stable in CI (dedicated users per worker so lockouts don't collide).

</details>
