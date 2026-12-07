# Security and accessibility testing: concepts

> How a QA engineer tests for common security flaws and accessibility barriers, what to automate, and where a specialist takes over. Weighted evenly across `[0-2]`, `[2-4]` and `[4-5]`.

Security and accessibility look like two unrelated topics. They share three things that matter in an interview. Both are about users the happy path forgets: the attacker and the disabled user. Both have an open standard you can cite (OWASP for security, WCAG for accessibility). And both have the same trap: an automated scanner finds part of the problem and teams treat its green result as "done".

**Safety rule for this whole domain.** Only run attack payloads (SQL injection, XSS, scanners) against systems you own or are explicitly allowed to test, such as OWASP Juice Shop running in Docker on your own machine. Running them against a public site, including the practice sites used elsewhere in this repo, can be illegal and gets people fired. Passive checks (reading response headers, running axe on a page) are fine on public practice sites.

---

## 1. What security testing means for a QA engineer `[0-2]`

**The idea.** A QA engineer is not a penetration tester. A penetration tester (pentester) is a specialist who attacks a system the way a real attacker would, usually near release, often from outside the team. A QA engineer's security job is narrower and earlier:

- Turn security requirements into test cases ("a customer can only see their own orders").
- Run negative tests on every feature: wrong user, no token, expired token, bad input.
- Spot the classic smells while testing normally: IDs in URLs, secrets in responses, stack traces in error pages.
- Run cheap automated checks in CI: dependency scanning, a baseline scanner, header checks.
- Know when to escalate to the security team and how to file a security bug safely.

```
 Who finds what, roughly in time order

 design ──> code ──> PR / CI ──> test env ──> pre-release ──> production
   |          |          |            |              |               |
 threat     SAST,      dependency   QA negative     pentest        bug bounty,
 modelling  code       scan, ZAP    tests, access   (specialist)   monitoring,
 (team)     review     baseline     control checks                 WAF alerts
                       (CI)         (QA)
```

**Why it matters on a real team.** Most security bugs that reach production are not clever exploits. They are missing checks: an endpoint that forgot to verify ownership, a debug page left on, an old library. Those are exactly the things a tester who asks "what if the wrong person does this?" finds.

**Common misconceptions.**
- "Security is the security team's job." The security team is usually small. They rely on QA and developers to catch the basics in every sprint.
- "We ran a scanner, so we are secure." Scanners find known patterns. They do not understand your business rules, so they miss broken access control almost entirely.
- "Security testing means hacking." Most of it is careful negative testing of authentication and authorisation.

**What a senior answer adds.** A senior engineer talks about where security checks sit in the pipeline, who owns each layer, and how findings are triaged (severity, exploitability, who can fix it). They also know how to report a vulnerability: privately, to the right channel, with exact reproduction steps and without posting the exploit in a public ticket.

---

## 2. OWASP Top 10:2025 and how a tester spots each one `[0-2]` to `[2-4]`

**The idea.** The OWASP Top 10 is a ranked awareness list of the most important web application security risk categories, published by the Open Worldwide Application Security Project (OWASP). The current edition is **2025**, which replaced the 2021 list. Interviewers often still ask about 2021 names, so know both.

| # | 2025 category | Plain meaning | How a tester spots it |
|---|---|---|---|
| A01 | Broken Access Control | Users can do or see things they should not. Now also includes SSRF (server-side request forgery). | Swap IDs between two accounts; call admin APIs as a normal user; remove the token; change `role` in a request body. |
| A02 | Security Misconfiguration | Unsafe defaults, debug on, verbose errors, missing headers, open cloud storage. | Read response headers; trigger errors and look for stack traces; look for `/admin`, `/debug`, default credentials in test envs. |
| A03 | Software Supply Chain Failures | Vulnerable or compromised dependencies, build tools and pipelines. Grew out of 2021's "Vulnerable and Outdated Components". | Read `npm audit` / Dependabot output; check the lockfile is committed; ask who can change the CI pipeline. |
| A04 | Cryptographic Failures | Sensitive data sent or stored without proper encryption, weak algorithms, secrets in code. | Check HTTPS everywhere and HSTS; look for passwords, tokens or card numbers in responses, logs, URLs and local storage. |
| A05 | Injection | Untrusted input is treated as code: SQL, NoSQL, OS command, and cross-site scripting (XSS). | Enter `'`, `"`, `<script>`, `{{7*7}}` in fields and watch for errors, changed results or executed script. Only on systems you own. |
| A06 | Insecure Design | The design itself has no control, for example unlimited password-reset attempts. | In refinement, ask "what stops abuse?" for every flow: rate limits, limits on quantity, approval steps. |
| A07 | Authentication Failures | Weak login, session and credential handling. | Brute force without lockout, weak password rules, session still valid after logout or password change, session ID in URL. |
| A08 | Software or Data Integrity Failures | Trusting data or code without checking it: unsigned updates, tampered JWTs, insecure deserialisation. | Change a JWT payload and see if it is still accepted; change a price in a hidden field or request body. |
| A09 | Security Logging and Alerting Failures | Attacks are not logged or nobody is alerted. | After failed logins or access-denied tests, check the logs show them with user and time, and no passwords. |
| A10 | Mishandling of Exceptional Conditions | New in 2025. Errors and edge cases make the system fail open or leak data. | Send malformed JSON, huge payloads, missing fields; kill a dependency; check the app denies by default and does not leak internals. |

**What changed from 2021.** SSRF (A10:2021) was folded into Broken Access Control. "Vulnerable and Outdated Components" widened into Software Supply Chain Failures. Mishandling of Exceptional Conditions is new. Read the official pages for the full mapping; the names above are copied from owasp.org.

**Why it matters on a real team.** The list gives a shared vocabulary. Saying "this is an A01 issue" in a bug report gets the right priority faster than "I could see someone else's stuff".

**Common misconceptions.**
- "The Top 10 is a standard to test against." OWASP says it is an awareness document. For a checklist of requirements, use ASVS (section 3).
- "XSS has its own category." Since 2021 it sits under Injection.
- "Number 1 means most common bug." The ranking mixes how often the weakness is found and how bad it is.

**What a senior answer adds.** Map each category to a control in your pipeline and a named owner. For example: A03 is covered by dependency scanning that blocks high-severity issues; A01 by an access-control test matrix in the API suite; A09 by a check in the staging smoke test that a failed login appears in the logs.

---

## 3. OWASP ASVS and WSTG as references `[2-4]` to `[4-5]`

**The idea.** Two OWASP documents turn "test security" into concrete work.

- **ASVS (Application Security Verification Standard)** is a list of security *requirements*, grouped into chapters (authentication, session management, access control, validation and more) and three levels. Level 1 is the baseline for any app, Level 3 is for the most critical systems. The current version is **5.0.0** (released May 2025). Requirement numbers changed between 4.0.3 and 5.0, so always say which version you cite.
- **WSTG (Web Security Testing Guide)** is a *how-to-test* manual. Each test has an ID such as `WSTG-ATHZ-04` (testing for insecure direct object references) and explains what to try. The latest stable release is **v4.2**; a newer "latest" version is maintained on the website.

```
  ASVS  = WHAT must be true        "Verify the app enforces access control on the server"
  WSTG  = HOW to check it          "Change the object ID in the request, see if access is denied"
  Top 10 = WHY it matters          "Broken access control is the top risk"
```

**Why it matters on a real team.** When a product manager asks "are we secure enough?", "we meet ASVS Level 1 for these chapters, and these five requirements are open" is a real answer. It also gives you a ready-made source of test cases.

**Common misconceptions.**
- "We must test every ASVS requirement." Pick the level that matches the risk and the chapters that apply. A static marketing site does not need the session chapter.
- "WSTG is only for pentesters." Many WSTG tests (authorisation, session, input validation) are plain functional negative tests a QA engineer can run.

**What a senior answer adds.** Use ASVS to write acceptance criteria ("Given a logged-in customer, when they request another customer's order, then the API returns 403 or 404") and keep a traceability sheet: requirement, test ID, automated or manual, last result. That sheet is what an auditor or a new security lead will ask for.

---

## 4. Authentication and session testing `[2-4]`

**The idea.** Authentication answers "who are you?". A session is how the app remembers the answer between requests, usually with a cookie or a token such as a JWT (JSON Web Token, a signed string the server can check without a database lookup).

What to test:

| Area | Test |
|---|---|
| Login | Wrong password and unknown user give the same message (no user enumeration). Lockout or rate limit after repeated failures. |
| Passwords | Length rules, breached-password checks if required, password not echoed in responses or logs. |
| Reset flow | Reset link is single-use, expires, and is tied to one user. Reset does not reveal whether the email exists. |
| Session lifetime | Idle timeout and absolute timeout work. Old session dies after logout, after password change and after "log out everywhere". |
| Tokens | A token with one changed character is rejected. A token signed with `alg: none` is rejected. Expired tokens are rejected. |
| Cookies | Session cookie has `HttpOnly`, `Secure` and a sensible `SameSite` value. |
| MFA | Codes expire, cannot be reused, and cannot be skipped by calling the next step's API directly. |

```
 login ──> server issues session/token ──> client sends it on each request
                                              |
          logout / password change ──> server must stop accepting it
          (if logout only deletes the cookie in the browser, a stolen copy still works)
```

**Why it matters on a real team.** Session bugs are easy to miss because the happy path works. A user logs out, the UI shows the login page, and everyone moves on. The question is whether the old token still works when replayed with curl.

**Common misconceptions.**
- "Logout works because the UI shows the login page." Test the server: replay the old token.
- "JWTs are encrypted." A normal JWT is only signed. Anyone can decode the payload (it is base64url). Never put secrets in it.

**What a senior answer adds.** Ask how revocation works with stateless tokens (short expiry plus refresh tokens, or a deny-list), and test that design decision directly. Automate the token checks as API tests so they run on every build.

---

## 5. Broken access control and IDOR `[2-4]`

**The idea.** Authorisation answers "are you allowed to do this?". Broken access control is the top OWASP risk because every endpoint needs the check and it only takes one missing one. **IDOR (Insecure Direct Object Reference)** is the most common form: the app uses an ID from the request (`/orders/1042`) and returns the object without checking that it belongs to the caller.

The core test needs **two accounts** of the same role and one of a different role:

```
            Alice (customer)       Bob (customer)        Admin
 own data       200                    200                200
 other's data   403/404  <── IDOR test: Alice asks for Bob's order with Alice's token
 admin API      403      <── vertical test: customer calls an admin-only endpoint
 no token       401      <── unauthenticated test
```

Variations to try: change the ID in the path, the query string, the JSON body and hidden form fields; try sequential IDs and IDs from another tenant; use `PUT` or `DELETE` where only `GET` was checked; add `"role": "admin"` or `"isAdmin": true` to a profile update (mass assignment).

**Why it matters on a real team.** UI tests do not catch these, because the UI never shows you another user's link. You must test at the API layer. In [labs.md](labs.md) Lab 3 you prove this bug exists in Juice Shop's basket API with a short Playwright API test.

**Common misconceptions.**
- "Our IDs are UUIDs, so IDOR is impossible." Random IDs make guessing harder, but IDs leak (in URLs, emails, logs, other API responses). The server must still check ownership.
- "The button is hidden for normal users." Hiding a button is not access control. The API must refuse.
- "403 vs 404 does not matter." Either can be correct. 404 avoids confirming the object exists. Agree with the team which one the API uses and test for it.

**What a senior answer adds.** Build an **access-control matrix** (roles across, endpoints down, expected status in each cell) and generate API tests from it. When a new endpoint is added, the matrix forces someone to decide who may call it.

---

## 6. Input validation, XSS and SQL injection basics `[0-2]` to `[2-4]`

**The idea.** Injection happens when input crosses from "data" into "code". Two forms every tester should be able to explain:

- **SQL injection (SQLi).** The app builds a database query by pasting user input into a string. Input such as `' OR 1=1--` closes the string, adds a condition that is always true and comments out the rest. In Juice Shop this logs you in as the first user in the table, the admin. The fix is parameterised queries (placeholders), not filtering quotes.
- **Cross-site scripting (XSS).** The app puts user input into a page without encoding it, so the browser runs it as script. *Reflected* XSS comes from the current request (a search box), *stored* XSS is saved and shown to other users (a review), *DOM-based* XSS happens entirely in front-end JavaScript. The fix is output encoding by context, safe framework defaults, and a Content-Security-Policy as a second layer.

```
 SQLi:  "SELECT * FROM Users WHERE email = '" + input + "' AND password = '...'"
         input = ' OR 1=1--
         => SELECT * FROM Users WHERE email = '' OR 1=1--' AND password = '...'
                                               └── always true ──┘└─ rest ignored ─┘
```

What a tester does without attacking anything: check that each field rejects or safely handles the wrong type, length, characters and encoding, both in the UI and directly at the API. Validation in the browser is for the user's convenience; validation on the server is the security control.

**Why it matters on a real team.** You do not need to be an exploit writer. You need to notice that typing `'` into a search box gives a 500 error with a database message, and file that as a likely injection point.

**Common misconceptions.**
- "Front-end validation protects us." Anyone can skip the browser and call the API directly.
- "We escape `<script>` so XSS is fixed." Payloads also work through attributes, event handlers (`onerror`), `javascript:` URLs and iframes. Encoding must match the context.
- "ORMs make SQLi impossible." Most ORMs allow raw queries, and those are where SQLi comes back.

**What a senior answer adds.** Push for safe-by-default patterns (parameterised queries, framework auto-escaping, a strict CSP) and add tests that fail if they are bypassed. Keep a small list of payloads as test data for the team's own local or test environments, owned and reviewed, rather than everyone copying lists from the internet.

---

## 7. Security headers and cookies `[0-2]`

**The idea.** HTTP response headers tell the browser to switch on built-in protections. They are cheap to check with `curl -I` or a Playwright API test.

| Header | What it does | What good looks like |
|---|---|---|
| `Content-Security-Policy` | Limits where scripts, styles and frames can load from. Main defence-in-depth against XSS. | Present, no `unsafe-inline` for scripts if avoidable. |
| `Strict-Transport-Security` | Forces HTTPS on future visits (HSTS). | `max-age` set on HTTPS sites. Not meaningful on plain `http://localhost`. |
| `X-Content-Type-Options` | Stops the browser guessing content types. | `nosniff` |
| `X-Frame-Options` or CSP `frame-ancestors` | Stops other sites framing yours (clickjacking). | `DENY`, `SAMEORIGIN`, or a `frame-ancestors` rule. |
| `Referrer-Policy` | Limits how much of the URL leaks to other sites. | `strict-origin-when-cross-origin` or stricter. |
| `Permissions-Policy` | Turns off browser features (camera, payment) you do not use. | Present for features the app does not need. |
| `Access-Control-Allow-Origin` | CORS: which other origins may read responses. | Not `*` on endpoints that return user data. |
| `Set-Cookie` flags | `HttpOnly` hides the cookie from scripts, `Secure` sends it only over HTTPS, `SameSite` limits cross-site sending. | All three set on session cookies. |

Against Juice Shop 20.5.0 locally, the home page returned `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN`, had no `Content-Security-Policy`, and sent `Access-Control-Allow-Origin: *`.

**Why it matters on a real team.** Missing headers are among the most common scanner findings. They are low effort to fix and easy to protect with a regression test.

**Common misconceptions.**
- "`X-XSS-Protection` protects us." Modern browsers have removed that filter. CSP is what counts.
- "Headers are a dev/ops concern." A one-line test catches the day a proxy change drops them.

**What a senior answer adds.** Headers are often set at the CDN or ingress, not in app code. Test them on the real deployed URL in a smoke test, not only on the local dev server.

---

## 8. Automated security checks in CI: ZAP baseline and dependency scanning `[2-4]` to `[4-5]`

**The idea.** Three kinds of automated tools, each finding different things:

| Type | Looks at | Example tools | Finds | Misses |
|---|---|---|---|---|
| SCA (software composition analysis), dependency scanning | Your lockfile | `npm audit`, Dependabot, OWASP Dependency-Check, Snyk, Trivy | Known CVEs (public vulnerability IDs) in libraries | Your own code |
| SAST (static analysis) | Source code | Semgrep, CodeQL, SonarQube | Risky code patterns | Runtime and config issues; many false positives |
| DAST (dynamic analysis) | The running app over HTTP | OWASP ZAP | Missing headers, cookie flags, some injection | Business logic, access control |

**ZAP baseline scan.** ZAP (Zed Attack Proxy, an open-source DAST tool long known as OWASP ZAP; since September 2024 called "ZAP by Checkmarx" after its project leaders joined Checkmarx) ships a Docker image with a script, `zap-baseline.py`. It spiders the target for about a minute and runs **passive** rules only: it reads responses, it does not attack. That makes it safe for CI against your own test environment. The full scan (`zap-full-scan.py`) runs active attacks and must only point at systems you own.

```
 CI pipeline (one way to arrange it)

 PR opened ──> unit tests ──> npm audit --audit-level=high ──> build ──> deploy to test env
                                   (blocks on high/critical)                   |
                                                                               v
                                         ZAP baseline (passive) ──> report as artifact
                                         API access-control tests ──> pass/fail
```

In [labs.md](labs.md) Lab 8, a baseline scan of Juice Shop (an app full of deliberate SQLi, XSS and IDOR bugs) reported 6 warnings, all about headers, caching and JavaScript, and 0 failures. It found none of the injection or access-control bugs the earlier labs prove. That is the clearest demonstration of what passive scanning can and cannot do.

Baseline exit codes: `0` no warnings or failures, `1` at least one FAIL, `2` at least one WARN and no FAIL, `3` other error. You tune which rules WARN, FAIL or are ignored with a rules file (`-c`), so the scan can gate a build without failing on known, accepted findings.

**Why it matters on a real team.** These checks run on every change for free and catch regressions: a dropped header, a new library with a known CVE.

**Common misconceptions.**
- "A clean ZAP baseline means the app is secure." It ran passive rules only. It does not log in unless configured, and it cannot judge access control.
- "Fail the build on every audit warning." A gate nobody can pass gets switched off. Start with high and critical only, triage the rest.
- "`npm audit fix --force` is the fix." `--force` can install breaking major versions. Review what changes.

**What a senior answer adds.** Decide thresholds with the security team, keep an allow-list with an expiry date and an owner for each accepted finding, and track time-to-fix for high-severity dependency issues as a metric.

---

## 9. Why accessibility testing matters `[0-2]`

**The idea.** Accessibility (often shortened to a11y: "a", 11 letters, "y") means people with disabilities can use the product: people who are blind and use a screen reader, people with low vision who zoom to 400%, people who cannot use a mouse, people who are deaf, people with cognitive or motor impairments. It also helps everyone else: captions in a noisy room, keyboard shortcuts, clear error messages.

**Why it matters on a real team.** It is a quality attribute with users, legal duties and contracts behind it. Many public-sector buyers and some laws require conformance to WCAG, usually level AA. For example, the European Accessibility Act has applied to many consumer products and services in the EU since 28 June 2025. Exact legal duties depend on country and sector, so a QA engineer should know the standard and leave legal interpretation to legal teams.

**Common misconceptions.**
- "Accessibility is only for blind users." Keyboard, motor, cognitive, hearing and low-vision needs are just as real.
- "We can add it at the end." Fixing a custom widget after release is far more work than building it with native HTML at the start.

**What a senior answer adds.** Treat accessibility like security: requirements in the ticket, checks in CI, manual review for key journeys, and a named owner.

---

## 10. WCAG 2.2: POUR and levels A, AA, AAA `[0-2]`

**The idea.** The Web Content Accessibility Guidelines (WCAG) from the W3C are the standard most teams and laws point to. **WCAG 2.2** became a W3C Recommendation in October 2023. It is organised as 4 principles, then guidelines, then testable **success criteria** (SC), each with a level.

**POUR, the four principles:**

| Principle | Question | Example success criteria |
|---|---|---|
| **P**erceivable | Can users perceive the content? | 1.1.1 text alternatives for images, 1.4.3 contrast, captions for video |
| **O**perable | Can users operate the UI? | 2.1.1 everything works by keyboard, 2.4.7 visible focus, no keyboard traps |
| **U**nderstandable | Can users understand it? | 3.1.1 page language set, 3.3.1 errors identified in text, 3.3.2 labels or instructions |
| **R**obust | Does it work with assistive tech? | 4.1.2 name, role, value exposed for every control |

**Levels:**
- **A**: the minimum. Failing these blocks some users completely.
- **AA**: the usual target in laws, contracts and company policies. Includes all of A.
- **AAA**: the highest. W3C itself says it is not recommended as a general policy for entire sites, because some content cannot meet it.

**New in 2.2 (nine success criteria):** 2.4.11 Focus Not Obscured (Minimum) AA, 2.4.12 Focus Not Obscured (Enhanced) AAA, 2.4.13 Focus Appearance AAA, 2.5.7 Dragging Movements AA, 2.5.8 Target Size (Minimum) AA (24 by 24 CSS pixels, with exceptions), 3.2.6 Consistent Help A, 3.3.7 Redundant Entry A, 3.3.8 Accessible Authentication (Minimum) AA, 3.3.9 Accessible Authentication (Enhanced) AAA. SC 4.1.1 Parsing was removed in 2.2.

**Why it matters on a real team.** "Make it accessible" is vague. "Meets WCAG 2.2 AA" is testable, and every failure maps to a numbered criterion you can put in a bug title.

**Common misconceptions.**
- "AAA is the goal." AA is the realistic, widely required target.
- "WCAG 3 replaces 2.2." WCAG 3 is still a working draft. 2.2 is the current Recommendation.

**What a senior answer adds.** Cite SC numbers in bug reports, agree the target level in the definition of done, and know the new 2.2 criteria, because they are a common interview check that you are current.

---

## 11. Semantic HTML and ARIA basics `[0-2]` to `[2-4]`

**The idea.** Browsers build an **accessibility tree** from the page: each element gets a *role* (button, link, textbox), a *name* (the text a screen reader reads) and a *state* (checked, expanded, disabled). Screen readers read this tree, not the pixels. Playwright reads it too: `getByRole('button', { name: 'Sign up' })` queries the accessibility tree.

- **Semantic HTML** uses the element that means what you want: `<button>`, `<a href>`, `<label for>`, `<nav>`, `<main>`, `<h1>`–`<h6>`, `<table>` for tables. You get role, name, keyboard support and focus for free.
- **ARIA** (Accessible Rich Internet Applications) is a set of attributes (`role`, `aria-label`, `aria-expanded`, `aria-live` and others) that patch the tree when HTML has no native element, for example a tab panel or combobox.

**The first rule of ARIA:** if a native HTML element does the job, use it instead of ARIA. A `<div role="button">` still needs `tabindex="0"` and Enter and Space key handling written by hand. A `<button>` has all of it.

```
 <div onclick="save()">Save</div>     role: none (generic)  focusable: no   Enter works: no
 <button onclick="save()">Save</button> role: button        focusable: yes  Enter works: yes
```

**Why it matters on a real team.** Good semantics make both screen readers and test automation work. If a test cannot find a control with `getByRole`, a screen reader user probably cannot either.

**Common misconceptions.**
- "Add ARIA to make it accessible." Wrong ARIA is worse than none. `aria-hidden="true"` on a focusable element, or a wrong role, actively misleads.
- "`aria-label` everywhere." Visible text and `<label>` elements are better. `aria-label` is invisible to sighted users and often not translated.

**What a senior answer adds.** Push the team toward role-based locators. They double as a cheap accessibility check, and Playwright's `toMatchAriaSnapshot` lets you assert the accessibility tree of a component directly.

---

## 12. Keyboard and screen reader testing `[2-4]`

**The idea.** Two manual checks that catch what scanners cannot.

**Keyboard-only pass.** Put the mouse away and use:

| Key | Expectation |
|---|---|
| `Tab` / `Shift+Tab` | Moves through every interactive element in a logical order. |
| `Enter` | Activates links and buttons. |
| `Space` | Activates buttons, toggles checkboxes. |
| Arrow keys | Move within composite widgets (radio groups, menus, tabs). |
| `Esc` | Closes dialogs and menus, and focus returns to where it was. |

Check: focus is always visible (2.4.7), nothing traps focus (2.1.2), focus is not hidden behind sticky headers (2.4.11, new in 2.2), modal dialogs keep focus inside until closed, and a "skip to content" link exists on pages with long navigation.

**Screen reader basics.** Know which screen reader goes with which platform: VoiceOver (built into macOS and iOS, toggle with `Cmd+F5` on Mac), NVDA (free, Windows), JAWS (commercial, Windows), TalkBack (Android). A first pass: navigate by headings, open the landmarks list, tab through a form and listen to each field's label, trigger an error and check it is announced.

**Why it matters on a real team.** A form can pass every automated rule and still be unusable: focus jumps to the footer after submit, an error appears visually but is never announced, a custom dropdown cannot be opened with the keyboard.

**Common misconceptions.**
- "Keyboard testing is only for screen reader users." Many keyboard users can see perfectly: people with motor impairments, power users, switch-device users.
- "If VoiceOver works, all screen readers work." They differ. Test the combinations your users actually use.

**What a senior answer adds.** Automate the keyboard path for critical journeys with Playwright (`page.keyboard.press('Tab')` then `toBeFocused()`), keep manual screen reader checks for new components and key flows, and involve disabled users in research where possible.

---

## 13. Colour contrast `[0-2]`

**The idea.** Contrast ratio compares the relative luminance of text and background, from 1:1 (same colour) to 21:1 (black on white).

| Criterion | Level | Normal text | Large text (at least 18pt, or 14pt bold) |
|---|---|---|---|
| 1.4.3 Contrast (Minimum) | AA | 4.5:1 | 3:1 |
| 1.4.6 Contrast (Enhanced) | AAA | 7:1 | 4.5:1 |
| 1.4.11 Non-text Contrast | AA | UI parts and meaningful graphics: 3:1 | |

Real numbers from the contrast script in [labs.md](labs.md) Lab 6: `#999999` on white is 2.85:1 (fails AA), `#767676` on white is 4.54:1 (passes AA), `#595959` on white is 7.00:1 (passes AAA).

Also check **1.4.1 Use of Color**: colour must not be the only way information is shown. A red border alone on an invalid field fails; add an icon or text.

**Why it matters on a real team.** Low contrast text is the most common automatically detected error in WebAIM's yearly scan of the top one million home pages (found on 83.9% of pages in the 2026 report). The fix is usually a design-token change, so finding it early saves design rework.

**Common misconceptions.**
- "Grey placeholder text is fine." Placeholder text that carries information must meet contrast too, and placeholders should not replace labels.
- "Axe checks all contrast." Text on images or gradients is often reported as *incomplete* (needs review), not pass or fail.

**What a senior answer adds.** Check contrast in the design system's colour tokens once, so every component inherits passing colours, and include hover, focus, disabled and dark-mode states.

---

## 14. Automated accessibility checks with axe-core and what they miss `[2-4]` to `[4-5]`

**The idea.** **axe-core** (by Deque) is an open-source rules engine that inspects the rendered DOM. `@axe-core/playwright` wraps it so a Playwright test can scan any page state: after login, with a modal open, with an error showing.

```ts
const results = await new AxeBuilder({ page })
  .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  .analyze();
```

Each violation has an `id` (rule), an `impact` (`minor`, `moderate`, `serious`, `critical`), `tags` (which WCAG SC or `best-practice`) and `nodes` (the failing elements). Results also include `incomplete`: things axe could not decide and a human must review.

**What automation catches well:** missing alt attributes, missing form labels, contrast on plain backgrounds, missing page language, duplicate IDs in ARIA references, invalid ARIA attributes, empty buttons and links.

**What automation cannot judge** (you need a human):
- Whether alt text is *meaningful* (`alt="image"` passes the rule).
- Whether a `<div onclick>` is meant to be a button. In Lab 5, axe reported image-alt, label and color-contrast on the fixture page, but said nothing about the fake `<div>` button that cannot be reached with `Tab`. The keyboard test caught it.
- Logical focus order, focus after a dialog closes, and keyboard traps in custom widgets.
- Whether an error message is announced at the right time and makes sense.
- Whether headings describe the content, whether link text makes sense out of context, whether instructions are understandable.
- Captions and audio description quality, reading level, cognitive load.
- Whether an accessible name is *sensible*. On the TodoMVC demo, the toggle-all checkbox's accessible name is `❯Mark all as complete`, including a decorative arrow glyph. No rule flags it; a screen reader user hears it.

**Why it matters on a real team.** An axe check in CI stops regressions of the easy-to-detect issues for almost no cost. Teams then wrongly report "accessible" because the check is green.

**Common misconceptions.**
- "Zero axe violations means WCAG AA compliant." Many success criteria need human judgement. Deque and other tool makers say the same.
- "Scan only the home page." Scan the states users reach: forms with errors, open menus, modals, logged-in pages.
- "Fail the build on every rule." Start with `serious` and `critical` on WCAG A/AA tags, and fix or baseline the rest, or the gate will be disabled.

**What a senior answer adds.** A layered plan: lint rules in the editor (for example `eslint-plugin-jsx-a11y` in React), axe in component and end-to-end tests, a keyboard-path test per critical journey, manual screen reader review of new components, and periodic expert audits. Track open accessibility bugs by severity like any other defect.

---

## 15. Building security and accessibility into a team `[4-5]`

**The idea.** Both areas fail when they are a phase at the end. They work when they are part of how stories are written and closed.

| Stage | Security | Accessibility |
|---|---|---|
| Refinement | "Who must NOT be able to do this?" Abuse cases next to use cases. | "How does a keyboard or screen reader user do this?" |
| Acceptance criteria | Access-control rules per role, input limits, logging needs. | WCAG 2.2 AA, named components, focus behaviour. |
| Development | Parameterised queries, framework defaults, secrets manager. | Native elements, design-system components already audited. |
| CI | Dependency scan, ZAP baseline, access-control API tests. | axe on key pages and states, keyboard path tests. |
| Release | Pentest for high-risk changes; open findings triaged. | Manual review of new flows; known issues documented. |
| Production | Logging and alerting on auth failures; bug bounty if mature. | Feedback channel for users; accessibility statement. |

**Why it matters on a real team.** A QA lead cannot personally test every endpoint and component. The leverage is in the definition of done, shared components and automated gates.

**Common misconceptions.**
- "We need a security tester and an accessibility tester before we start." Start with the cheap layers: negative tests, header checks, `npm audit`, axe, keyboard pass. Bring specialists in for depth.
- "A one-off audit fixes it." Without gates and ownership, the next release brings the issues back.

**What a senior answer adds.** Show the trade-off reasoning: which risks get automated gates, which get manual review, which get a specialist, and how you report the remaining risk to stakeholders in plain words ("we have not tested with JAWS; our users are mostly on VoiceOver and NVDA, so we accept that risk for this release").
