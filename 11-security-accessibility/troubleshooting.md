# Security and accessibility testing: troubleshooting

> Thirteen real problems QA engineers hit when testing security and accessibility, each with checks, ranked causes, a fix and prevention. Targets `[2-4]` most.

Commands assume the project and containers from [labs.md](labs.md). Replace values in `<angle brackets>`. Only run attack payloads or scanners against systems you own or are allowed to test.

---

## 1. The axe test passes locally and fails in CI (or fails one run in five)

**Symptom.** `a11y-gate.spec.ts` is green on your laptop. In CI it sometimes fails with `color-contrast (serious)` or `aria-hidden-focus` on an element you have never seen fail locally.

**First checks.**
- `npx playwright test tests/a11y-gate.spec.ts --repeat-each=10`: shows whether it is flaky locally too, or only in CI.
- Open the CI trace with `npx playwright show-trace <path-to-trace.zip>`: shows what the page looked like at scan time (spinner, half-open animation, toast).
- Print `v.nodes.map(n => n.target)` for the failing rule: shows the exact element, often something transient.
- Compare viewport, colour scheme and fonts between local and CI (`devices[...]` in the config, `colorScheme`): shows whether CI renders a different layout or theme.

**Likely causes.**
1. The scan runs before the page settles: a loading overlay, a fade-in animation (mid-fade text has low contrast) or a toast is on screen.
2. Third-party content (chat widget, cookie banner, ads) loads at a different time in CI.
3. CI uses a different viewport or theme, so a different layout (mobile menu, dark mode) is scanned.
4. Missing fonts in the CI image change text size, which moves text between "normal" and "large" contrast thresholds.

**Fix.** Quick unblock: wait for a stable state before scanning (`await expect(page.getByRole('heading', { name: '<page heading>' })).toBeVisible()`, wait for the spinner to be hidden), and scope third-party widgets out with `.exclude('<selector>')` while a ticket tracks them. Real fix: scan defined states on purpose (after load, with modal open, with errors shown), set `reducedMotion: 'reduce'` in the test `use` options to cut animations, and pin viewport and colour scheme per project.

**Prevent.** Treat the a11y scan like any other assertion: it needs a stable page. Use the same Playwright Docker image locally and in CI when results differ.

---

## 2. First axe run reports hundreds of violations and the team wants to delete the check

**Symptom.** The first run of axe on the main app lists 300+ nodes across 20 rules. The PR adding the gate cannot go green. Someone suggests "we'll do accessibility later".

**First checks.**
- Group the results by rule: `results.violations.map(v => [v.id, v.impact, v.nodes.length])`: shows that a few rules usually account for most nodes.
- For the top rules, look at `nodes[].target`: shows whether they come from one shared component (header, button, design-system input).
- Check how many violations come from best-practice rules vs WCAG tags: shows how much is "nice to have" vs a WCAG failure.

**Likely causes.**
1. A shared component (navigation, form field, icon button) repeats the same issue on every page.
2. Best-practice rules are included in the gate, not just WCAG A/AA.
3. Third-party embeds are being scanned.
4. Real, long-standing debt that nobody has measured before.

**Fix.** Quick unblock: merge the check as report-only (attach the JSON, do not fail), and gate only on `serious`/`critical` WCAG A/AA rules for pages that already pass. Real fix: fix the shared components first (one fix clears many nodes), then tighten the gate page by page. If you must baseline, record today's violations per rule in a file and fail only on *new* ones.

**Prevent.** Put axe in the design-system component tests so issues are fixed once at the source. Add "no new serious/critical axe violations" to the definition of done.

---

## 3. axe is green, but a screen reader user cannot finish checkout

**Symptom.** Support forwards a complaint: "With VoiceOver I can't tell which delivery option I picked, and after I press Pay nothing is announced." The axe gate on checkout passes.

**First checks.**
- Do the flow yourself with VoiceOver (`Cmd+F5` on Mac) or NVDA on Windows, using only the keyboard: shows what the user hears.
- In Playwright: `console.log(await page.locator('body').ariaSnapshot())` on the delivery step: shows whether the radio buttons expose `checked` state and sensible names.
- Inspect the payment result area for `role="status"`, `role="alert"` or `aria-live`: shows whether the result message is announced.
- Tab through the step and note where focus lands after Pay: shows whether focus is lost (moves to `<body>`).

**Likely causes.**
1. Custom radio "cards" built from `<div>`s with click handlers, with no role or checked state.
2. The result message is inserted into the page with no live region, so it is never announced.
3. Focus is not moved or managed after the async step, so the user is left at the top of the page.
4. Names exist but are not meaningful ("option 1", "button").

**Fix.** Quick unblock: replace the custom cards with native `<input type="radio">` inside `<label>` (styled), add `role="status"` to the result container, and move focus to the result heading. Real fix: add a keyboard-path Playwright test for checkout that asserts focus and `toMatchAriaSnapshot` for the delivery options.

**Prevent.** Manual screen reader review for every new interactive component before it joins the design system. Write accessibility acceptance criteria ("selected option is announced") in the ticket.

---

## 4. Keyboard test passes in Chromium and fails in WebKit

**Symptom.** A test that presses `Tab` and expects a link or button to be focused passes on the `chromium` project and fails on `webkit` with `expect(locator).toBeFocused() failed`.

**First checks.**
- Log the focused element after each Tab: `await page.evaluate(() => document.activeElement?.outerHTML)`: shows where focus actually went.
- Repeat with `Alt+Tab` in WebKit: shows whether the platform's "tab to all controls" setting is the cause.
- Check the OS: this behaviour comes from macOS/Safari defaults.

**Likely causes.**
1. WebKit follows Safari's macOS default: `Tab` moves only between text fields, and `Option+Tab` reaches links and buttons. In a local check with Playwright 1.65.2 on macOS, Chromium tabbed `link > input > button`, while WebKit tabbed `input > BODY > input`. With `Alt+Tab` WebKit tabbed `link > input > button`.
2. A real cross-browser bug (an element made focusable with a browser-specific trick).

**Fix.** Quick unblock: in WebKit projects, press `Alt+Tab` for "move to next control" (a small helper: `const next = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'`). Real fix: decide which browsers the keyboard tests must cover and document the WebKit difference in the helper, so nobody "fixes" the app for a test artefact.

**Prevent.** Keep keyboard helpers in one place. Run keyboard-path tests on Chromium in every PR and on WebKit nightly.

---

## 5. ZAP baseline makes every pipeline red

**Symptom.** The new ZAP stage fails every run with exit code 2. Developers start re-running the pipeline until it passes, or ask to remove the stage.

**First checks.**
- Read the summary line in the job log, for example `FAIL-NEW: 0 FAIL-INPROG: 0 WARN-NEW: 6 ...`: shows whether the exit is from warnings or real failures.
- Check the baseline exit code meaning: `0` clean, `1` at least one FAIL, `2` warnings only, `3` other error.
- List the warning IDs and names from `baseline.json` (command in Lab 8): shows which rules fire.

**Likely causes.**
1. The CI step treats any non-zero exit as failure, and by default every alert is a WARN, so exit 2 fails the job.
2. Informational rules (cacheable content, "modern web application") are counted alongside real issues.
3. Real missing headers that nobody has fixed yet.

**Fix.** Quick unblock: run with `-I` (do not fail on warnings) so the stage reports without blocking. Real fix: generate a rules file with `-g gen.conf`, agree with the security team which rule IDs are `FAIL`, which stay `WARN` and which are `IGNORE` (with a reason), and pass it with `-c`. Lab 8 shows CSP set to FAIL and caching set to IGNORE giving exit 1 only for CSP.

**Prevent.** Keep the rules file in the repo, reviewed like code, with an owner and a review date for each IGNORE.

---

## 6. ZAP in Docker cannot reach the app on localhost

**Symptom.** `zap-baseline.py -t http://localhost:3000` fails quickly with connection errors, or reports a near-empty site, while the app works fine in your browser at `http://localhost:3000`.

**First checks.**
- `docker ps --format '{{.Names}} {{.Ports}}'`: shows how the app is published (for example `127.0.0.1:3000->3000/tcp`).
- `docker run --rm --network <net> curlimages/curl -sI http://<app-container>:3000/`: shows whether a container on that network can reach the app by name.
- `docker network inspect <net>`: shows which containers are attached.

**Likely causes.**
1. Inside the ZAP container, `localhost` means the ZAP container itself, not your machine.
2. The app container and ZAP are on different Docker networks.
3. The app listens only on `127.0.0.1` inside its own container.

**Fix.** Quick unblock: put both containers on one network and target the app by container name (`docker network create zapnet`, `docker network connect zapnet <app>`, `-t http://<app>:3000`). On Docker Desktop you can also target `http://host.docker.internal:<port>` for an app running directly on the host. Real fix: in CI, run the app and ZAP as services in the same job network.

**Prevent.** Write the scan as a script or compose file in the repo, not a one-off command, so the networking is part of the code.

---

## 7. ZAP finishes but writes no report

**Symptom.** The log shows the full scan results and then `Job report failed to generate report: AccessDeniedException /zap/wrk/baseline.html`.

**First checks.**
- `ls -la <host-folder>`: shows whether the folder you mounted exists and who owns it.
- Check the `-v` flag: the host folder must be mounted at `/zap/wrk` with `:rw`.
- Note where the folder lives. In testing on macOS with Docker Desktop, a folder under `/private/tmp` gave this error; the same command from a folder under the home directory worked.

**Likely causes.**
1. The host folder is not shared with Docker Desktop, or is a location Docker Desktop cannot write to.
2. The container user (`zap`) has no write permission on the mounted folder (common on Linux CI runners).
3. Wrong mount path, so `/zap/wrk` is not mounted at all.

**Fix.** Quick unblock: run from a folder under your home directory or the CI workspace, mounted with `-v "$(pwd):/zap/wrk:rw"`. On Linux, make the folder writable for the container user (`chmod a+w <folder>`) or run with `--user "$(id -u)"`. Real fix: create the report folder in the pipeline step before the scan.

**Prevent.** Fail the CI step if the report file is missing, so a "green" scan with no evidence is caught.

---

## 8. npm audit blocks every PR because of a dev-only package with no fix

**Symptom.** `npm audit --audit-level=high` exits 1 on every branch. The advisory is in a transitive dependency of a build tool. `npm audit fix` says no fix is available, or only with `--force`.

**First checks.**
- `npm audit --omit=dev`: shows whether the issue reaches production code at all.
- `npm ls <package>`: shows which of your direct dependencies pulls it in.
- `npm audit --json | jq '.vulnerabilities["<package>"]'`: shows the affected range and whether a fix exists.
- Read the advisory: shows whether the vulnerable function is reachable the way you use the tool.

**Likely causes.**
1. A build or test tool depends on an old version; the risk is limited to developer and CI machines.
2. The upstream maintainer has not released a fix yet.
3. The gate runs over all dependencies with no exception process.

**Fix.** Quick unblock: gate production dependencies with `npm audit --omit=dev --audit-level=high`, and report dev dependencies without blocking. Real fix: update the direct dependency that pulls it in, or use an `overrides` entry in `package.json` to force a patched version once you have tested it. Record any accepted risk with an owner and an expiry date.

**Prevent.** Turn on automated dependency update PRs (for example Dependabot or Renovate) so fixes arrive in small steps, and review the exception list monthly.

---

## 9. Access-control tests are green, but production had an IDOR

**Symptom.** A customer reports they could see another customer's invoice by changing a number in the URL. The API suite has an "authorisation" test file that has been green for months.

**First checks.**
- Read the authorisation tests: does any test use **one user's token on another user's object**? Shows whether the IDOR case was ever tested.
- Check which tokens the suite uses: `grep -rn 'Authorization' tests/`: shows whether every test runs as the same user or as an admin.
- Check whether tests call the real auth middleware or a mocked one: `grep -rn 'mock' tests/ | grep -i auth`.
- List the API routes and compare with routes covered by access-control tests: shows the untested endpoints.

**Likely causes.**
1. Tests only check "own data returns 200" and "no token returns 401". The cross-user case is missing (Lab 3's Break it shows exactly this).
2. The suite runs everything as an admin, who is allowed to see everything.
3. New endpoints were added without anyone adding them to the access-control tests.
4. Auth is mocked in the test environment.

**Fix.** Quick unblock: add the cross-user test for the reported endpoint, confirm it fails, then get the server-side ownership check fixed and the test green. Real fix: build an access-control matrix (roles by endpoints, expected status) and generate tests from it with at least two users per role.

**Prevent.** A PR checklist item or lint rule: every new route needs an entry in the matrix. Seed test data with two customers and one admin as standard fixtures.

---

## 10. The old session still works after logout

**Symptom.** While testing, you log out, then replay a request you copied from DevTools with curl. It still returns your account data.

**First checks.**
- Replay with the old token: `curl -s -o /dev/null -w '%{http_code}\n' -H 'Authorization: Bearer <old-token>' https://<test-env>/api/me`: confirms the server still accepts it.
- Look at the logout request in DevTools Network: shows whether logout calls the server at all, or only clears local storage.
- Decode the JWT payload (the middle part, base64url) and read `exp`: shows how long a stolen token stays useful.
- Repeat after "change password": shows whether that kills sessions.

**Likely causes.**
1. Logout is client-side only: the app deletes the token in the browser, the server never knows.
2. Stateless JWTs with a long expiry and no revocation list.
3. Server-side sessions not invalidated on logout or password change.

**Fix.** Quick unblock: file it as a security bug (A07 Authentication Failures) with the curl reproduction, through the private security channel. Real fix is a design choice for the developers: short-lived access tokens plus revocable refresh tokens, or a server-side session store or deny-list, and server-side invalidation on logout and password change.

**Prevent.** Add an automated API test: log in, log out, replay the token, expect 401. Run it on every build.

---

## 11. Security headers are present locally but missing in staging

**Symptom.** The header test passes against `http://localhost:3000`. A ZAP baseline against staging reports `Content Security Policy (CSP) Header Not Set` and missing `X-Frame-Options`.

**First checks.**
- `curl -sI https://<staging-host>/ | grep -iE 'content-security|x-frame|strict-transport|x-content-type'`: shows what the deployed edge actually returns.
- Compare with `curl -sI http://localhost:3000/`: shows the difference.
- `curl -sI https://<staging-host>/<static-file>.js` vs `/api/<endpoint>`: shows whether static files and API responses come from different layers.

**Likely causes.**
1. Headers are set by the app locally but a CDN, ingress or reverse proxy in staging replaces or strips them.
2. Static assets are served by a different service (object storage, CDN) that never had the headers.
3. Staging config differs from production (headers set only in production config).

**Fix.** Quick unblock: confirm which layer sets headers per environment with the platform team and fix staging config to match production. Real fix: set security headers in one place (usually the edge), and remove duplicates.

**Prevent.** Run the header test as a post-deploy smoke test against each environment's real URL, not only against the local server.

---

## 12. Security tests get blocked or lock out shared accounts

**Symptom.** Negative login tests start failing with `403` and an HTML page you did not write, or every test that logs in as `qa-user@example.com` fails with "account locked".

**First checks.**
- Look at the `403` response body and headers (for example a `server` or vendor header): shows whether a WAF (web application firewall) or bot protection answered, not your app.
- Check the account in the admin tool or database: shows lockout state and failed-attempt count.
- `grep -rn 'qa-user@example.com' tests/`: shows how many tests share the account.

**Likely causes.**
1. The brute-force or lockout test uses the same account as functional tests.
2. A WAF in staging blocks payload-like strings (`' OR 1=1--`, `<script>`) before they reach the app.
3. Parallel workers trigger rate limits on login.

**Fix.** Quick unblock: unlock the account and run the lockout test on its own dedicated user. Real fix: create a fresh user per test (as `newUser()` does in the labs), and agree with the platform team on an allow-list for the test runner's traffic, or run payload tests in an environment without the WAF and test the WAF separately.

**Prevent.** Separate test data by purpose: lockout and rate-limit tests own their users; functional tests never share accounts across workers.

---

## 13. You found a real vulnerability. Now what?

**Symptom.** While testing the ShopLite order API you find that changing `customerId` in the body of `PUT /orders/{id}` lets you move another customer's order to your account. You are about to paste the steps into the team's public channel.

**First checks.**
- Check the company's security reporting process (security team contact, private tracker project, `SECURITY.md`): shows where it must go.
- Confirm the reproduction once more in a test environment with test accounts: shows it is real and not a test-data artefact.
- Check whether it also affects production, **without** touching real customer data. If you cannot confirm safely, say so.

**Likely causes.** Not applicable: this is a process problem. The risks are leaking the exploit (public channel, public issue tracker, screenshots with real data) and delaying the report.

**Fix.** Report privately to the security owner with: title, affected endpoint, exact steps with test accounts, expected vs actual result, impact in plain words, and the OWASP category (A01:2025). Do not exploit further than needed to prove it. Mark the ticket restricted. Keep evidence (request and response) without real personal data.

**Prevent.** Make sure the team has a written, known path for security bugs, and add the case as an automated regression test once fixed.
