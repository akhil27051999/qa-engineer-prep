# Manual and exploratory testing: troubleshooting

> Twelve problems testers hit in day-to-day manual and exploratory work: bugs that will not reproduce, rejected bugs, environment drift, missing test data, platform-only failures and noisy triage. Targets `[0-2]` and `[2-4]`, with `[4-5]` process fixes in each Prevent section.

Each problem follows the same shape: **Symptom**, **First checks**, **Likely causes**, **Fix**, **Prevent**. Browser steps use Chrome DevTools names; Firefox and Safari have equivalents. Commands use public practice sites or placeholders such as `https://staging.example.com` that you replace with your own environment.

---

## 1. You cannot reproduce a bug someone reported

**Symptom**
A customer or colleague says "checkout fails with an error". You follow the same steps and everything works. The ticket is heading for "Cannot reproduce".

**First checks**
- Ask for the exact environment: URL, account or role, browser and version, device, time of the attempt (with time zone) and a screenshot or video. Most "cannot reproduce" tickets are missing one of these.
- Use the **same account type and data**. On saucedemo, the checkout name bug reproduces only with `problem_user`, never with `standard_user`.
- Check whether you are on the same build: `curl -s https://staging.example.com/version` (or the app's About page / footer) shows which version each environment runs.
- Search logs or error tracking around the reported time using the user ID or a request ID from their screenshot.
- Repeat the steps several times and on a slower network (DevTools → Network → throttling preset) in case it is timing-related.

**Likely causes**
1. Different user state: role, account data, saved cart, feature flag, A/B variant.
2. Different environment or build.
3. Timing or network: only happens on slow connections or with double clicks.
4. Browser-specific behaviour, extensions or cached old assets.

**Fix**
- Quick unblock: reply with what you tried (environment, account type, steps, attempts) and ask one precise question, for example "Which account were you logged in with?". Do not close the ticket while waiting.
- Real fix: once reproduced, write minimal steps, the exact condition that triggers it and attach evidence (video, HAR, trace).

**Prevent**
- A bug template with required fields for environment, account and frequency.
- Show a request ID or support code on error screens so users and testers can quote it.

---

## 2. The developer rejects your bug as "works as designed"

**Symptom**
You report that saucedemo keeps the cart after logout and shows it to the next user who logs in on the same browser. The ticket comes back "Not a bug: works as designed".

**First checks**
- Re-read the requirement or story. If there is one, quote the relevant line. If there is none, the "design" may be undocumented.
- Name your oracle: which FEW HICCUPPS consistency is broken? Here: comparable products (most shops clear or isolate carts per user), users' desires (privacy on a shared computer), and possibly statutes (privacy rules).
- Re-check the evidence in DevTools → Application → Local storage: the key `cart-contents` (for example `[4]`) is still there after logout, which shows the cart is stored per browser, not per user.
- Think through the impact: who is affected (shared or kiosk devices), and what is the worst realistic outcome?

**Likely causes**
1. The behaviour really is intended, and the requirement was never written down.
2. The developer and tester have different oracles; nobody has asked the product owner.
3. The report described a symptom without the impact, so it looked trivial.

**Fix**
- Quick unblock: do not argue in the ticket. Add the impact and the oracle in one short comment, and ask the product owner to decide.
- Real fix: if the product owner accepts the behaviour, record the decision in the requirement so the question does not come back. If not, the bug is reopened with a clear priority.

**Prevent**
- Ask "what should happen on logout to the cart?" during refinement for any feature that stores state.
- Keep "works as designed" decisions in a searchable place (story comments, a decision log), so testers can check before filing.

---

## 3. It works in staging but fails in production

**Symptom**
A feature passed all testing in staging. In production, users see an error on the payment step.

**First checks**
- Compare versions: `curl -s https://staging.example.com/version` and `curl -s https://www.example.com/version` (or the build number in each footer) show whether the same build is deployed.
- Compare the failing request in DevTools → Network on both: status code, response body, request headers. A 403 in production and 200 in staging often means configuration or permissions.
- `curl -sI https://www.example.com/ | grep -iE "cache|age|cf-|x-served"` shows caching headers; a CDN can serve stale JavaScript to some users.
- Ask what differs by design: feature flags, third-party keys (sandbox vs live), data volume, region, secrets, CORS or content security policy settings.

**Likely causes**
1. Configuration drift: different feature flags, environment variables, third-party credentials or allowed origins.
2. Data differences: production has data shapes (long names, old records, nulls) that staging never had.
3. Scale and timing: timeouts under real load.
4. Caching: users get an old front end calling a new API, or the reverse.

**Fix**
- Quick unblock: roll back or turn off the feature flag if available. Reproduce in staging by copying the production configuration value or data shape that differs.
- Real fix: make the difference explicit and testable, for example add the missing config to the deployment checklist, or add the production data shape to the test data set.

**Prevent**
- Keep environments defined in code with a diff that can be reviewed.
- Add a post-deploy smoke test in production with a dedicated test account.
- Use anonymised production-like data in staging for high-risk features.

---

## 4. Test data is missing, used up or changed by someone else

**Symptom**
Your test needs a user with an expired subscription. None exists. Or the test account you used yesterday now has a different cart because another tester used it.

**First checks**
- Find out how test data is created: seed scripts, an admin UI, API endpoints, a database snapshot.
- Check whether the account is shared: ask the team or look at the account's recent activity in the admin view.
- Check for a reset: did a nightly environment refresh wipe it?
- For practice: on saucedemo, the cart lives in your browser's local storage, so a fresh browser profile (or Playwright's isolated browser context) always starts empty. Check with DevTools → Application → Local storage → `cart-contents`.

**Likely causes**
1. Shared accounts used by many testers and automated suites at the same time.
2. No way to create rare states (expired, suspended, refunded) except by waiting.
3. Environment refreshes that reset data without notice.

**Fix**
- Quick unblock: create your own account and state through the API or admin tools, and label it with your name and purpose.
- Real fix: give each test (manual or automated) its own data, created at the start and cleaned up at the end. Ask developers for test-only endpoints or seed scripts that create rare states directly.

**Prevent**
- A documented test data catalogue: which accounts exist, who owns them, and how to create more.
- Never share mutable accounts between automated suites and manual testers.

---

## 5. The bug only happens on one browser or device

**Symptom**
A customer on an iPhone cannot tap the "Place order" button. Desktop Chrome works fine.

**First checks**
- Reproduce with emulation first: DevTools → Toggle device toolbar, pick an iPhone profile, reload. This checks layout and touch, but not real Safari.
- Run in a real WebKit engine: `npx playwright open --browser=webkit https://www.saucedemo.com` opens Playwright's WebKit build for manual exploration (requires `npx playwright install webkit` once).
- Check the page has a viewport meta tag: `curl -sL https://www.example.com/ | grep -io '<meta[^>]*viewport[^>]*>'`. No output means phones lay the page out at desktop width and shrink it.
- Look for elements covering the button (DevTools → Elements, hover the area) such as a cookie banner or sticky footer.
- If you have it, try a real device or a cloud device lab before closing.

**Likely causes**
1. Layout: another element overlaps the button at that screen size.
2. Hover-only interactions that do not work on touch.
3. Engine differences in CSS or JavaScript support.
4. Browser privacy features blocking a third-party script the button depends on.

**Fix**
- Quick unblock: report with exact device, OS and browser versions, plus a screenshot showing the overlap or the console error.
- Real fix: add the device or engine to the automated cross-browser smoke run (see [Lab 7](labs.md#lab-7-same-test-every-engine-and-a-phone)).

**Prevent**
- A browser and device support policy driven by analytics.
- Cross-engine smoke tests in CI, plus scheduled real-device checks for checkout.

---

## 6. A bug happens "sometimes"

**Symptom**
"The menu sometimes has five items and sometimes four." "Save sometimes fails." No pattern is visible.

**First checks**
- Repeat and count: do the steps 20 times and write down the rate. For a page, a loop in Playwright does this in seconds (see [Lab 6](labs.md#lab-6-pin-down-an-intermittent-behaviour), where the-internet's Gallery link appeared on roughly half of 20 loads).
- Keep DevTools Network and Console open with "Preserve log" ticked so evidence survives reloads.
- Change one variable at a time: network speed, account, browser, data, time of day, a second tab.
- For an automated test: `npx playwright test tests/menu.spec.ts --repeat-each=20` runs it 20 times and shows how many attempts fail.

**Likely causes**
1. Timing: something loads in a different order on different runs.
2. Randomness in the product: A/B tests, random content, different server instances behind a load balancer.
3. Shared state: data changed by another user, a background job or a previous test.

**Fix**
- Quick unblock: report the rate, conditions tried and evidence from at least one failing attempt (video, HAR, console log).
- Real fix: once the condition is found (for example "only when the second server handles the request"), report that condition as the root of the bug, with steps that reproduce it reliably.

**Prevent**
- Request IDs and server identifiers in responses or logs so a single failure can be traced.
- Never "fix" an intermittent automated test by adding retries without investigating. Playwright reports such tests as `flaky` for a reason.

---

## 7. The UI shows a generic error and you cannot tell front end from back end

**Symptom**
The page says "Something went wrong". The developer asks, "Is that our API or the UI?"

**First checks**
- DevTools → Network, filter by Fetch/XHR, repeat the action. Find the request that ran at that moment and read its status code and response body.
- DevTools → Console: look for red errors at the same moment. A JavaScript exception with a 200 response means the front end failed on good data.
- Copy the failing request (right-click → Copy → Copy as cURL) and run it in a terminal. If it fails there too, it is server-side.
- Check whether the response is 200 with an error inside the JSON body, which some APIs do.

**Likely causes**
1. The API returned 4xx/5xx and the UI shows a generic message.
2. The API returned unexpected data (null, new field format) and the UI crashed while rendering it.
3. A third-party script failed (analytics, payment widget) and broke the page.

**Fix**
- Quick unblock: attach the request URL, status, response body and console error to the bug. That alone usually tells the developer which team owns it.
- Real fix: ask for specific error messages and a request ID shown to users, so support and testers can trace errors.

**Prevent**
- An automated watchdog that fails UI tests on unexpected console errors and 4xx/5xx responses ([Lab 3](labs.md#lab-3-catch-failed-requests-with-a-network-watchdog)).
- Contract tests between UI and API so data shape changes are caught before release.

---

## 8. Your bug report keeps bouncing back with "need more info"

**Symptom**
Developers often reply "which user?", "what data?", "I don't see the problem" to your reports.

**First checks**
- Re-read your last five bounced reports. For each, note which field the developer asked about. A pattern (often account, data or expected result) shows what your template is missing.
- Ask a teammate to follow one of your reports exactly as written, without asking you anything. Where they get stuck is the gap.
- Check whether each report has a separate expected and actual result, and minimal numbered steps.

**Likely causes**
1. Steps assume knowledge the reader does not have (which account, which item, what was in the cart).
2. Expected result missing, so the developer cannot see why it is wrong.
3. Several problems in one report.

**Fix**
- Quick unblock: answer the question, then update the report itself (not just the comment thread) so the next reader has everything.
- Real fix: use the anatomy from [concepts section 4](concepts.md#4-bug-reports-that-get-fixed): title, environment, preconditions, numbered steps, expected, actual, frequency, evidence, isolation notes.

**Prevent**
- A team bug template with required fields.
- Attach a Playwright trace or short video when reproduction is complex; `npx playwright show-trace trace.zip` lets the developer replay every step, network call and console message.

---

## 9. Exploratory sessions produce nothing useful

**Symptom**
The team tried exploratory testing. Testers clicked around for an hour, found a typo, and nobody could say what was covered.

**First checks**
- Read the charters. Do they have a target, resources and a goal ("explore X with Y to discover Z")? "Explore the app" is not a charter.
- Check whether sessions were time-boxed and uninterrupted, or squeezed between meetings.
- Check whether anybody debriefed: was there a conversation about what was found and what is still unknown?

**Likely causes**
1. Charters too broad or with no risk focus.
2. No notes, so coverage cannot be shown.
3. No heuristics or oracles, so testers only followed the happy path.

**Fix**
- Quick unblock: rewrite charters around specific risks (new code, bug clusters, customer complaints) and use a tour or SFDPOT as the session's lens.
- Real fix: adopt lightweight SBTM: a charter, a 60–90 minute time box, a session sheet and a 10-minute debrief.

**Prevent**
- Keep a charter backlog fed by risk analysis and production incidents.
- Track sessions and their findings so the value of exploration is visible.

---

## 10. Triage is overwhelmed and everything is "Critical"

**Symptom**
The backlog has 80 open bugs, 50 of them marked Critical. Triage meetings run over and nothing gets decided.

**First checks**
- Export open bugs from the tracker with severity, priority, component and age. Count by severity: an even spread or a top-heavy one shows whether the scale is being used consistently.
- Pick five "Critical" bugs and ask: is there data loss, security exposure, or a core flow blocked with no workaround? If not, the rating is inflated.
- Check whether severity (impact) and priority (urgency) are separate fields, or one field doing both jobs.

**Likely causes**
1. No shared definition of each severity level.
2. Severity used as a way to get attention.
3. Old bugs never closed or re-rated.

**Fix**
- Quick unblock: run a one-off clean-up: close duplicates and bugs in removed features, re-rate with the product owner using a written scale.
- Real fix: publish a severity scale with an example per level, separate severity from priority, and give triage a time limit per bug.

**Prevent**
- Review the backlog regularly (for example each sprint) and auto-flag bugs older than an agreed age for a decision.
- Report severity distribution trends, not just counts.

---

## 11. Dates, numbers or text are wrong only for some users

**Symptom**
Users in Germany see the order total as `1,234.50` instead of `1.234,50`. Users in Japan see an order date one day off.

**First checks**
- Emulate the locale and time zone instead of changing your machine: Playwright's `locale` and `timezoneId` options, or DevTools → More tools → Sensors (location and time zone override).
- In the DevTools Console, check what the browser reports: `navigator.language` and `Intl.DateTimeFormat().resolvedOptions().timeZone`.
- `TZ=Asia/Tokyo date` in a macOS/Linux terminal shows the current local time in that zone, to compare with what the UI displays.
- Check whether the server sends dates as UTC with an offset (`2026-01-31T20:00:00Z`) or as local strings with no zone.

**Likely causes**
1. Formatting done with hard-coded patterns instead of locale-aware APIs.
2. Dates stored or sent without a time zone, then interpreted in the browser's zone.
3. Locale, language and time zone treated as one setting.

**Fix**
- Quick unblock: report with the exact locale, time zone, input value and displayed value.
- Real fix: store and send times in UTC with an explicit offset, format on display with the user's locale, and add tests for at least one comma-decimal locale and one far-off time zone ([Lab 8](labs.md#lab-8-locale-time-zone-and-unicode-input)).

**Prevent**
- Unicode, long-text and locale cases in the shared test data set.
- Pseudo-localisation of the UI in a test environment.

---

## 12. The test environment is down or unstable

**Symptom**
Half the morning is lost because staging returns 502 errors, or features behave differently from yesterday without a deploy note.

**First checks**
- `curl -s -o /dev/null -w '%{http_code} %{time_total}s\n' https://staging.example.com/` shows the status code and response time; repeat a few times to see if it is consistent.
- `curl -s https://staging.example.com/health` (if the app exposes one) shows which dependencies are down.
- Check the deploy channel or pipeline history: did someone deploy or reset data in the last hour?
- Check whether a dependency (database, third-party sandbox) is down rather than the app.

**Likely causes**
1. A deploy in progress or a broken build deployed without a smoke gate.
2. A shared environment used for experiments by several teams.
3. A third-party sandbox outage.

**Fix**
- Quick unblock: switch to work that does not need the environment (test design, reviewing stories, writing automation against a local build), and report the outage in the team channel with the curl output.
- Real fix: add an automated smoke test after each deploy that blocks further use if it fails, and publish environment status.

**Prevent**
- Ephemeral per-branch environments, so one broken deploy does not block everyone.
- Entry criteria for testing: build deployed and smoke passing before testers start.

---

Back to [concepts](concepts.md) · Next: [interview-qa.md](interview-qa.md)
