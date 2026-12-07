# Security and accessibility testing: interview questions

> 39 interview questions on security and accessibility testing at a QA engineer's level, with spoken-style answers and follow-ups. Roughly even mix: 13 `[0-2]`, 14 `[2-4]`, 12 `[4-5]`.

Read [concepts.md](concepts.md) first. Try to answer out loud before opening each block.

---

## Security basics and OWASP

### Q1 `[0-2]` What is the OWASP Top 10, and which edition is current?
<details><summary>Answer</summary>

It is an awareness list from OWASP, the Open Worldwide Application Security Project, of the ten most important risk categories for web applications. The current edition is 2025; the previous one was 2021. The 2025 list starts with Broken Access Control, then Security Misconfiguration, then Software Supply Chain Failures, and it adds a new category at A10, Mishandling of Exceptional Conditions. As a tester I use it as a shared vocabulary for bug reports and as a reminder of what to try. It is not a full test standard; for that I would look at ASVS.

**Follow-up they'll ask:** Where did XSS and SSRF go? XSS has been part of Injection since 2021. SSRF had its own slot in 2021 and was folded into Broken Access Control in 2025.
</details>

### Q2 `[0-2]` What is the difference between a QA engineer's security testing and a penetration test?
<details><summary>Answer</summary>

A penetration test is done by a specialist who attacks the system like a real attacker, usually near release and with a set scope and permission. My job as a QA engineer is earlier and wider: I write negative tests for authentication and authorisation, check inputs and error handling, watch for things like IDs in URLs or stack traces in responses, and run cheap automated checks like dependency scans and a ZAP baseline in CI. I find the common, preventable bugs every sprint so the pentest can focus on deeper issues.

**Follow-up they'll ask:** When would you ask for a pentest? Before launching something high risk, such as payments, a new login method, or a public API, and after major architecture changes.
</details>

### Q3 `[2-4]` Pick three OWASP Top 10:2025 categories and tell me how you would spot each one as a tester.
<details><summary>Answer</summary>

- **A01 Broken Access Control:** I log in as two customers and an admin. I take customer A's token and request customer B's order by ID. I also call admin endpoints as a customer. Anything other than 403 or 404 is a bug.
- **A02 Security Misconfiguration:** I read response headers with `curl -I`, trigger errors with malformed input and look for stack traces or framework versions, and check for open directory listings or debug pages.
- **A07 Authentication Failures:** I check for lockout or rate limiting after repeated bad logins, check that wrong user and wrong password give the same message, and replay a token after logout to see if the server still accepts it.

**Follow-up they'll ask:** Which of these can a scanner find? Mostly A02. Scanners are weak at A01 because they do not know who should own what.
</details>

### Q4 `[4-5]` What are OWASP ASVS and WSTG, and how do you use them?
<details><summary>Answer</summary>

ASVS, the Application Security Verification Standard, is a list of security requirements grouped into chapters like authentication, session management and access control, with three levels of rigour. Version 5.0.0 came out in May 2025, and numbering changed from 4.0.3, so I say which version I cite. WSTG, the Web Security Testing Guide, is the how-to: each test has an ID like `WSTG-ATHZ-04` for IDOR and explains what to try. I use ASVS to write acceptance criteria and a coverage sheet, and WSTG to design the actual test steps.

**Follow-up they'll ask:** Which ASVS level would you pick for a typical B2C web shop? Level 1 as the baseline for everything, with Level 2 for the chapters that protect payments and personal data. The security team should agree the choice.
</details>

### Q5 `[4-5]` A startup with no security team asks you to "own security testing". What do you set up in the first month?
<details><summary>Answer</summary>

I would start with the cheapest controls that catch the most common issues, and be clear about what they do not cover.
1. Dependency scanning in CI (`npm audit --omit=dev --audit-level=high`, plus automated update PRs).
2. An access-control test matrix for the API with two users per role, because broken access control is the top risk and scanners miss it.
3. Auth and session API tests: no token, tampered token, token after logout.
4. A header check and a ZAP baseline against the test environment, report-only at first.
5. A private path for reporting security bugs, and a short threat-modelling question in refinement: "who must not be able to do this?".
I would tell leadership plainly that this is a baseline, not a pentest, and recommend an external test before any payments or health-data launch.

**Follow-up they'll ask:** How do you measure progress? Number of endpoints covered by the access-control matrix, time to fix high-severity dependency issues, and open security bugs by severity.
</details>

---

## Authentication, sessions and access control

### Q6 `[0-2]` What is the difference between authentication and authorisation?
<details><summary>Answer</summary>

Authentication checks who you are: login, password, MFA. Authorisation checks what you are allowed to do once the system knows who you are: can this customer see this order, can this user call the admin API. A failed authentication should give 401 Unauthorized. A failed authorisation should give 403 Forbidden, or 404 if the team prefers not to reveal that the object exists. Most serious bugs I would look for are authorisation bugs, because every endpoint needs the check.

**Follow-up they'll ask:** Is 401 or 403 more correct when no token is sent? 401, because the server does not know who you are yet.
</details>

### Q7 `[0-2]` What is an IDOR? Give an example.
<details><summary>Answer</summary>

IDOR stands for Insecure Direct Object Reference. The app takes an ID from the request and returns the object without checking it belongs to the caller. Example: I am logged in as customer A and my order page calls `GET /api/orders/1042`. I change it to `1043` and see customer B's order with their address. The fix is a server-side ownership check on every request, not hiding the ID.

**Follow-up they'll ask:** Do UUIDs fix it? They make guessing harder, but IDs leak through URLs, emails and other responses. The server still has to check ownership.
</details>

### Q8 `[2-4]` How would you test the logout feature from a security point of view?
<details><summary>Answer</summary>

First the obvious: after logout the UI shows the login page and the back button does not show private pages from cache. Then the important part at the API level: I copy a request with the session token before logging out, log out, and replay it with curl. It must return 401. I check the same after "change password" and "log out of all devices". I also check the session cookie flags (`HttpOnly`, `Secure`, `SameSite`) and the token's expiry. If the server still accepts the old token, logout is client-side only, which means a stolen token keeps working.

**Follow-up they'll ask:** How do you automate it? An API test: log in, call a protected endpoint (200), call logout, call again with the same token, expect 401.
</details>

### Q9 `[4-5]` How do you test an API for broken access control systematically, not just by trying a few IDs?
<details><summary>Answer</summary>

I build an access-control matrix: endpoints and methods down the side, roles across the top, expected status in each cell, including "other user's object" as its own column. Test data has at least two users per role. Then I generate parameterised API tests from the matrix, so each cell is one test. I cover all ways an ID can arrive: path, query, body, headers. I also test mass assignment by sending fields like `role` or `isAdmin` in update requests. New endpoints must get a row before they merge.

**Follow-up they'll ask:** 403 or 404 for another user's object? Either can be right. 404 avoids confirming the object exists. The team agrees once and the matrix encodes it.
</details>

### Q10 `[2-4]` What would you check in a JWT-based auth system?
<details><summary>Answer</summary>

- A token with one changed character in the signature is rejected. (I change a middle character, because the last base64url character can contain padding bits.)
- A token with a changed payload, for example a different user ID, is rejected.
- A token with `alg` set to `none` is rejected.
- Expired tokens are rejected, and the expiry is reasonably short.
- No secrets or personal data in the payload, since anyone can decode it.
- Logout or revocation actually stops the token being accepted.

**Follow-up they'll ask:** Is a JWT encrypted? Normally no. It is signed. The payload is just base64url-encoded JSON.
</details>

### Q11 `[4-5]` A customer reports seeing another customer's invoice. Walk me through what you do as the QA lead.
<details><summary>Answer</summary>

First, treat it as a security incident, not a normal bug: report it privately to the security or incident owner straight away, because it may be a data breach with legal deadlines. I reproduce it in a test environment with test accounts, not by browsing real customers' data. I find the endpoint and confirm it is a missing ownership check. While developers fix it, I check sibling endpoints for the same pattern, since one missing check usually means others. After the fix, I add cross-user tests for every affected endpoint and check our suite to see why it missed this, usually because tests never used one user's token on another's object. In the retro I would push for the access-control matrix and for "who must not be able to do this?" in refinement.

**Follow-up they'll ask:** Who decides whether customers are notified? Not QA. Security, legal and leadership. My job is to give them accurate facts on scope: which endpoint, since when, what data.
</details>

---

## Injection, input validation and headers

### Q12 `[0-2]` Explain SQL injection in simple terms.
<details><summary>Answer</summary>

SQL injection happens when an app builds a database query by gluing user input into the SQL text. An attacker types input that ends the intended value and adds their own SQL. The classic example on a login form is `' OR 1=1--`: the quote closes the email string, `OR 1=1` makes the condition always true, and `--` comments out the password check. In OWASP Juice Shop running locally, that input logs you in as the admin. The fix is parameterised queries, where input is always treated as data.

**Follow-up they'll ask:** Would you try that on a public site? No. Only on systems I own or have written permission to test, like Juice Shop in Docker.
</details>

### Q13 `[0-2]` What is XSS and what are its main types?
<details><summary>Answer</summary>

Cross-site scripting is when the app puts user input into a page without encoding it, so the browser runs it as script in another user's session. Reflected XSS comes back immediately from the request, like a search term. Stored XSS is saved, like a product review, and runs for everyone who views it. DOM-based XSS happens entirely in front-end JavaScript, for example code that writes the URL fragment into `innerHTML`. The impact can be stealing session data or acting as the user. Fixes are context-aware output encoding, safe framework defaults and a Content-Security-Policy.

**Follow-up they'll ask:** Is it its own OWASP category? Not since 2021. It is part of Injection.
</details>

### Q14 `[0-2]` Which security headers would you check, and how?
<details><summary>Answer</summary>

I run `curl -sI <url>` or a Playwright API test and look for: `Content-Security-Policy`, `Strict-Transport-Security` on HTTPS, `X-Content-Type-Options: nosniff`, `X-Frame-Options` or CSP `frame-ancestors` against clickjacking, `Referrer-Policy`, and `Permissions-Policy`. On session cookies I check `HttpOnly`, `Secure` and `SameSite`. I also check `Access-Control-Allow-Origin` is not `*` on endpoints with user data.

**Follow-up they'll ask:** What about `X-XSS-Protection`? Modern browsers have dropped that filter, so it does not count as protection. CSP is what matters.
</details>

### Q15 `[2-4]` A search box returns a 500 error when you type a single quote. What do you do?
<details><summary>Answer</summary>

That is a strong sign the input reaches a query unescaped, so I treat it as a possible SQL injection. I note the exact request and the response, especially any database error text, which is itself an information leak. I check the same field via the API directly, not just the UI. I do not try to exploit it further on a shared environment. I file it privately as a security bug with the reproduction, suggest parameterised queries as the fix, and ask developers to check other queries built the same way.

**Follow-up they'll ask:** What if the 500 has no database message? Still file it. A generic 500 on a quote is unhandled input either way, and attackers use blind techniques that do not need error text.
</details>

### Q16 `[2-4]` You tried `<script>alert(1)</script>` in a field and nothing happened. Is the field safe from XSS?
<details><summary>Answer</summary>

No. It only proves that one payload did not run in one context. Browsers do not run `<script>` tags inserted through `innerHTML`, but they do run event handlers like `<img src=x onerror=...>` or `javascript:` URLs in iframes. In Juice Shop's search, the script-tag payload does nothing, while an iframe payload fires an alert. Also the output might be safe on this page but unsafe where the value is shown elsewhere, like an admin view or an email. I would look at how the value is rendered in each place and ask developers whether the framework's auto-escaping is bypassed anywhere.

**Follow-up they'll ask:** How do you know where a value is rendered? Trace it: search the UI for every screen that shows that field, and ask developers or grep the front-end code for raw-HTML APIs.
</details>

### Q17 `[4-5]` How would you build a team-wide approach to input validation testing without everyone becoming a security expert?
<details><summary>Answer</summary>

I would make it data, not heroics. A small, reviewed list of test inputs per category (quotes, angle brackets, very long strings, Unicode, null bytes, wrong types) lives in the test framework as fixtures, owned by QA and reviewed by security. API tests for every write endpoint run that list and assert a clean 400 with a helpful message, never a 500 or an echo of raw input. In parallel, I push developers toward safe defaults: parameterised queries, framework escaping, a schema validator on every request body. Then the tests mostly guard against someone bypassing the defaults.

**Follow-up they'll ask:** Won't that slow the suite? Run the full list nightly and a short list per PR. Most cases are fast API calls.
</details>

---

## Security automation in CI

### Q18 `[2-4]` What does a ZAP baseline scan do, and what does it not do?
<details><summary>Answer</summary>

The ZAP baseline spiders the target for about a minute and runs passive rules only. It reads the responses and flags things like missing headers, cookie flags, information leaks and some risky JavaScript, but it does not send attacks. That makes it safe to run in CI against your own test environment. It does not find access-control bugs, business logic flaws or most injection. When I ran it against Juice Shop, which is full of SQL injection, XSS and IDOR bugs, it reported six header and content warnings and none of those.

**Follow-up they'll ask:** What do its exit codes mean? 0 clean, 1 at least one FAIL, 2 warnings only, 3 other error. A rules file decides which rule IDs count as FAIL.
</details>

### Q19 `[2-4]` What is the difference between SAST, DAST and SCA?
<details><summary>Answer</summary>

SAST, static application security testing, reads source code for risky patterns, like string-built SQL. DAST, dynamic testing, attacks or inspects the running app over HTTP, like ZAP. SCA, software composition analysis, checks your dependencies against known vulnerability databases, like `npm audit` or Dependabot. They overlap very little, so mature pipelines use all three. As a QA engineer, I most often own DAST in the test environment and help triage SCA results.

**Follow-up they'll ask:** Which produces the most false positives? Usually SAST, because it cannot see runtime context.
</details>

### Q20 `[2-4]` `npm audit` fails the build on a high-severity issue in a test tool's dependency. What do you do?
<details><summary>Answer</summary>

I check if it affects production with `npm audit --omit=dev`. If it is dev-only, I find which direct dependency pulls it in with `npm ls <package>` and see if updating that fixes it. I read the advisory to judge whether the vulnerable code is reachable in how we use it. If there is no fix yet, I record an exception with an owner and an expiry date rather than turning the gate off. Longer term, I would split the gate: block on production dependencies at high, report dev dependencies.

**Follow-up they'll ask:** Is `npm audit fix --force` OK? Only after review. It can install breaking major versions.
</details>

### Q21 `[4-5]` How do you decide what security checks block a merge and which only report?
<details><summary>Answer</summary>

I agree it with the security owner, using two questions: how confident is the check, and how bad is the issue. High-confidence, high-impact checks block: known high or critical CVEs in production dependencies, access-control and auth regression tests, a missing CSP once it has been fixed. Noisy or low-impact checks report only: informational scanner rules, best-practice header advice. Every exception lives in a reviewed file with a reason, an owner and an expiry date. And I watch one health signal: if people start re-running pipelines to get past a gate, the gate is mis-tuned.

**Follow-up they'll ask:** How do you introduce a new gate without blocking everyone? Run it report-only for a couple of weeks, fix or baseline what it finds, then switch to blocking on new findings only.
</details>

### Q22 `[4-5]` A manager says, "We ran ZAP and npm audit, we're secure." How do you respond?
<details><summary>Answer</summary>

I would say those are good, cheap controls, and be precise about what they cover. npm audit only covers known CVEs in our dependencies. The ZAP baseline only reads responses, so it covers headers and configuration. Neither tests whether a customer can see another customer's data, which is the top OWASP risk, or our business rules like refunds or discounts. I would show the gap in one table: risk, what covers it today, what is missing. Then propose the next step, for example an access-control test matrix and an external pentest before the payments launch.

**Follow-up they'll ask:** What if there is no budget for a pentest? Then say what risk remains in plain words and let the decision-maker accept it explicitly, in writing.
</details>

---

## Accessibility fundamentals and WCAG

### Q23 `[0-2]` What is WCAG and what does POUR stand for?
<details><summary>Answer</summary>

WCAG, the Web Content Accessibility Guidelines, is the W3C standard for web accessibility. Version 2.2 is the current Recommendation, since October 2023. POUR is its four principles. Perceivable: users can perceive the content, for example images have text alternatives and text has enough contrast. Operable: everything works with a keyboard and users have enough time. Understandable: clear language, labels and error messages. Robust: it works with assistive technology, so controls expose name, role and state.

**Follow-up they'll ask:** Is there a WCAG 3? It is a working draft, not a Recommendation. Teams and laws still use 2.x.
</details>

### Q24 `[0-2]` What are levels A, AA and AAA? Which one do teams usually target?
<details><summary>Answer</summary>

Each success criterion has a level. A is the minimum; failing it can block some users completely. AA includes A plus more, and it is the usual target in laws, contracts and company policies. AAA is the highest, and W3C itself says it is not recommended as a general policy for whole sites, because some content cannot meet it. So teams usually say "WCAG 2.2 AA".

**Follow-up they'll ask:** Give an example of a difference between AA and AAA. Contrast: AA needs 4.5:1 for normal text, AAA needs 7:1.
</details>

### Q25 `[0-2]` What are the WCAG contrast requirements?
<details><summary>Answer</summary>

For AA, normal text needs a contrast ratio of at least 4.5:1 against its background, and large text (about 18pt, or 14pt bold) needs 3:1. For AAA it is 7:1 and 4.5:1. Separately, non-text things like input borders, icons and focus indicators need 3:1 at AA. For example, `#767676` on white is about 4.54:1 and just passes AA, while `#999999` on white is about 2.85:1 and fails.

**Follow-up they'll ask:** Is colour alone ever OK to show an error? No, that fails 1.4.1 Use of Color. Add text or an icon.
</details>

### Q26 `[2-4]` What is new in WCAG 2.2 compared with 2.1?
<details><summary>Answer</summary>

It added nine success criteria and removed one. At A and AA, the new ones are: Focus Not Obscured (Minimum), so a sticky header cannot hide the focused element; Dragging Movements, so anything done by dragging has a single-pointer alternative; Target Size (Minimum), 24 by 24 CSS pixels with exceptions; Consistent Help, help links in the same place across pages; Redundant Entry, do not make users re-type information they already gave; and Accessible Authentication (Minimum), no cognitive tests like memorising or transcribing to log in, so paste and password managers must work. The AAA additions are Focus Not Obscured (Enhanced), Focus Appearance and Accessible Authentication (Enhanced). 4.1.1 Parsing was removed.

**Follow-up they'll ask:** How would you test Accessible Authentication? Check that the login and OTP fields allow paste and password-manager autofill, and that any CAPTCHA has an alternative.
</details>

### Q27 `[4-5]` Your product manager asks, "Do we really need accessibility? We have few disabled users." How do you answer?
<details><summary>Answer</summary>

I would start with the fact that you usually cannot tell who is disabled from analytics: screen reader users, keyboard users and people zooming do not show up as a segment, and people who hit a barrier just leave. Then the business side: many public-sector and enterprise buyers require WCAG AA, and laws in several markets require it, for example the European Accessibility Act has applied in the EU since June 2025. Legal specifics are for our legal team. Then cost: fixing a component when it is built is cheap, retrofitting the whole app later is not. I would propose a low-cost start: axe in CI, a keyboard pass on key journeys, and fixing shared components first.

**Follow-up they'll ask:** What would you measure? Open accessibility bugs by severity, axe serious/critical count on key pages, and how many key journeys pass a manual keyboard and screen reader check.
</details>

---

## Semantics, keyboard and screen readers

### Q28 `[0-2]` Why is `<div onclick>` worse than `<button>`?
<details><summary>Answer</summary>

A `<button>` has the button role, an accessible name from its text, is in the tab order, and responds to Enter and Space, all built in. A `<div>` with a click handler has none of that: a keyboard user cannot reach it, and a screen reader does not announce it as a button. To fix a div you would need `role="button"`, `tabindex="0"` and key handlers, which is more code and easy to get wrong. In my lab, axe did not flag such a div, but a keyboard test could not find a focusable "Sign up" button.

**Follow-up they'll ask:** What is the first rule of ARIA? If a native HTML element does the job, use it instead of adding ARIA.
</details>

### Q29 `[0-2]` How do you do a basic keyboard accessibility test?
<details><summary>Answer</summary>

I put the mouse away. I press Tab through the page and check every interactive element is reachable in a logical order, focus is always visible, and nothing traps focus. I use Enter and Space to activate controls, arrow keys inside menus and radio groups, and Escape to close dialogs, checking focus returns to the button that opened it. I check the focused element is not hidden behind a sticky header, which is new in WCAG 2.2. And I check there is a skip link on pages with long navigation.

**Follow-up they'll ask:** Can you automate that? Partly: Playwright can press Tab and assert `toBeFocused()`. Judging whether the order is logical still needs a person.
</details>

### Q30 `[2-4]` How do ARIA and the accessibility tree relate to Playwright locators?
<details><summary>Answer</summary>

The browser builds an accessibility tree with a role, name and state for each element. Screen readers read that tree. `getByRole('button', { name: 'Sign up' })` queries the same tree. So if I cannot find a control by role and name, a screen reader user probably cannot either, which makes role-based locators a free accessibility check. Playwright also has `ariaSnapshot()` to print the tree and `toMatchAriaSnapshot()` to assert it, which I use to lock down a component's roles and names.

**Follow-up they'll ask:** Should you add `aria-label` to make a locator work? Only if there is no visible label. Fix the markup, for example add a `<label>`, rather than adding ARIA just for the test.
</details>

### Q31 `[2-4]` Which screen readers would you test with, and what do you check in a first pass?
<details><summary>Answer</summary>

It depends on the users, but common pairs are VoiceOver with Safari on macOS and iOS, NVDA with Chrome or Firefox on Windows, JAWS on Windows in enterprise settings, and TalkBack on Android. In a first pass I navigate by headings to check structure, open the landmarks list, tab through a form and listen to each field's label and required state, trigger a validation error and check it is announced, and check dynamic updates like "added to cart" are announced through a live region.

**Follow-up they'll ask:** Do you need to be an expert user? No, but I need to know the basic commands, and I should not claim a flow works for real users from my own one-off check. Testing with disabled users is better where possible.
</details>

### Q32 `[2-4]` A keyboard test passes in Chromium but fails in WebKit. Why might that be?
<details><summary>Answer</summary>

On macOS, Safari by default moves Tab only between text fields; links and buttons need Option+Tab, unless the user changes a setting. Playwright's WebKit follows that. In a quick check, Chromium tabbed link, input, button, while WebKit tabbed only to the input, and Alt+Tab reached all three. So I first check whether it is this platform behaviour before calling it a product bug. I put the key choice in a helper and document why.

**Follow-up they'll ask:** Could it still be a real bug? Yes, for example a custom element made focusable in a browser-specific way. Log `document.activeElement` after each key press to see.
</details>

---

## Accessibility automation

### Q33 `[0-2]` How do you add an automated accessibility check to a Playwright test?
<details><summary>Answer</summary>

Install `@axe-core/playwright`, then in a test: navigate to the page, get it into the state you care about, and run `await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()`. The result has a `violations` array with rule ID, impact, WCAG tags and failing nodes. I usually assert that there are no serious or critical violations, and attach the full JSON to the report for debugging.

**Follow-up they'll ask:** Why use tags? Without them axe also runs best-practice rules that are useful but are not WCAG failures, which makes a gate noisier.
</details>

### Q34 `[2-4]` What can automated accessibility tools not catch?
<details><summary>Answer</summary>

They check what can be decided from the DOM. They cannot judge meaning or experience. For example: whether alt text actually describes the image, whether focus order is logical, whether focus goes to the right place after a dialog, whether an error is announced at the right time, whether a custom `<div>` is meant to be a button, whether link text makes sense, and whether captions are accurate. In my lab, axe passed a fake div button that keyboard users could not reach, and it did not flag a decorative arrow glyph inside a checkbox's accessible name on the TodoMVC demo. So automation is the floor, not the finish line.

**Follow-up they'll ask:** What does axe's `incomplete` list mean? Checks axe could not decide, like contrast on a background image. A person must review them.
</details>

### Q35 `[2-4]` The axe test fails in CI only sometimes. How do you debug it?
<details><summary>Answer</summary>

I treat it like any flaky test. I rerun it locally with `--repeat-each=10`, then look at the CI trace to see the page at scan time. Usually the scan ran while something was moving: a spinner, a fade-in animation that briefly lowers contrast, a toast, or a third-party widget loading late. The fix is to wait for a stable state with a web-first assertion before scanning, set reduced motion, and exclude third-party widgets with `.exclude()` while a ticket tracks them. I also check CI uses the same viewport and colour scheme as local.

**Follow-up they'll ask:** Would you add a retry? Not as the fix. A retry hides the real timing issue.
</details>

### Q36 `[4-5]` You introduce axe and it finds 300 violations. How do you roll it out without the team rejecting it?
<details><summary>Answer</summary>

I group findings by rule and by component. Usually a handful of shared components cause most of them, so fixing the design-system button or input clears many nodes at once. I start report-only, attach the results to every run, and gate only on serious and critical WCAG A/AA violations on pages already clean. If needed, I baseline today's findings and fail only on new ones. I share progress as a simple trend per key page. I also make sure people know a green gate is not "accessible", so manual checks stay in the plan.

**Follow-up they'll ask:** Who fixes them? The team that owns the component. QA's role is to make them visible, prioritised and easy to verify.
</details>

### Q37 `[4-5]` Design an accessibility testing strategy for a design-system-based web app.
<details><summary>Answer</summary>

Layers, cheapest first:
1. Linting in the editor and PR (for example `eslint-plugin-jsx-a11y` for React).
2. Component tests in the design system: axe on every component state, plus keyboard and `toMatchAriaSnapshot` checks for interactive components. This is where most issues are fixed once.
3. End-to-end: axe on key pages and states (errors, modals), plus a keyboard-path test for each critical journey like sign-up and checkout.
4. Manual: screen reader review of new components and journeys on the browser/reader pairs our users use.
5. Periodic expert audit, and a user feedback channel and accessibility statement.
Acceptance criteria name WCAG 2.2 AA. Gates block on serious/critical WCAG issues. Metrics: open accessibility bugs by severity and journeys passing manual review.

**Follow-up they'll ask:** Where does most of the value come from? The component layer. Product pages inherit fixed components for free.
</details>

---

## Leadership and reporting

### Q38 `[4-5]` How do you write a good security bug report?
<details><summary>Answer</summary>

It goes through the private security channel, not a public tracker or chat. The title says impact plainly, like "Customer can read another customer's order via GET /orders/{id}". Then: environment, test accounts used, exact steps or a curl command, expected vs actual result, scope (which endpoints and methods you checked), the OWASP category, and evidence with no real personal data. I do not exploit further than needed to prove it, and I do not guess at severity numbers; I give facts and let the security owner score it. After the fix, I add a regression test.

**Follow-up they'll ask:** Would you tell the developer directly? Yes, if that is the agreed process, but privately and with the security owner informed.
</details>

### Q39 `[4-5]` Release is tomorrow. You found one high-severity accessibility bug (checkout cannot be completed by keyboard) and one medium security finding (missing CSP). How do you advise the go/no-go?
<details><summary>Answer</summary>

I separate impact from effort. The keyboard bug blocks a group of users from paying at all, on the most important journey, and may breach our WCAG AA commitments, so I would recommend fixing it before release or not releasing the affected change. The missing CSP is a defence-in-depth gap, not an exploitable bug by itself, so it can usually ship with a ticket, an owner and a date, if the security owner agrees. I present both in one short note: what is broken, who is affected, options with their cost, and my recommendation. The decision belongs to the release owner, and I make sure it is made explicitly and recorded.

**Follow-up they'll ask:** What if they ship anyway? I record the accepted risk, make sure support knows about the workaround, and push for the fix in the next release.
</details>
