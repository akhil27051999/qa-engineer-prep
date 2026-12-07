# Manual and exploratory testing: concepts

> How skilled manual testing works: test cases vs checklists, exploratory testing with charters and heuristics, bug reports and triage, regression selection, UAT, cross-browser, usability, i18n, intermittent bugs and DevTools. Targets `[0-2]` and `[2-4]`, with the `[4-5]` angle in every section.

Automation engineers are still judged on this. Every automated check started as a manual observation, and the bugs that hurt most are usually found by a person who asked "what if?". Examples use the practice sites from the repo guide: [saucedemo](https://www.saucedemo.com), [the-internet](https://the-internet.herokuapp.com) and [TodoMVC](https://demo.playwright.dev/todomvc). Findings quoted here were observed on those sites when this was written; practice sites can change.

---

## 1. Test cases vs checklists

**The idea.** A **test case** is a scripted check with fixed inputs and expected results. A **checklist** is a list of things to cover, leaving the exact steps and data to the tester.

A good test case has:

| Field | Example (ShopLite login) |
|---|---|
| ID and title | TC-LOGIN-007 Locked user sees a clear error |
| Traceability | Story SHOP-142, acceptance criterion 3 |
| Preconditions | Account `locked_user` exists and is locked |
| Test data | Username `locked_user`, correct password |
| Steps | 1. Open login page 2. Enter username and password 3. Click Login |
| Expected result | Stays on login page; error "Sorry, this user has been locked out."; no session cookie set |
| Priority | High |

Good test cases are **atomic** (one purpose), **independent** (do not rely on another case running first), have an **observable expected result** for each important step, and are written at the level of *intent* where possible ("submit the form") rather than pixels ("click the blue button at the top right").

A checklist for the same area might read:

```
Login checklist
[ ] Valid user, each role
[ ] Wrong password, unknown user, empty fields
[ ] Locked user
[ ] Leading/trailing spaces, case sensitivity of username
[ ] Enter key submits; tab order is logical
[ ] Error messages do not reveal whether the username exists
[ ] Back button after logout does not show protected pages
```

| | Detailed test cases | Checklists |
|---|---|---|
| Best for | Regulated work, complex calculations, handover to new testers, cases about to be automated | Experienced testers, fast-changing UI, broad regression |
| Cost | High to write and maintain | Low |
| Variation | Same path every time (tests wear out) | Natural variation finds new bugs |
| Risk | Go stale quickly | Depends on tester skill; less repeatable |

**Test case management tools** (generic): store cases and suites, link them to requirements and bugs, plan test runs per release, record pass/fail with evidence, and report progress. Many integrate with the issue tracker and import automated results (often as JUnit XML), so manual and automated runs appear in one report.

**Why it matters on a real team.** Most teams use both: detailed cases where precision or audit matters, checklists and charters elsewhere. The best automation candidates are stable, repeatable, high-value test cases.

**Common misconceptions.**
- "More test cases means better testing." Count says nothing about risk coverage.
- "Exploratory testers do not document." They document differently: charters, notes, bugs, coverage outlines.
- "Every manual case should be automated." Automate checks that are stable, repeated and valuable. Some cases (visual judgment, one-off migrations) are cheaper manual.

**What a senior answer adds.** A senior designs a *portfolio*: automated checks for stable rules, a lean checklist for regression, charters for new and risky areas, and a review rhythm that deletes cases that no longer find bugs or protect a risk.

---

## 2. Exploratory testing and session-based test management

**The idea.** Exploratory testing is simultaneous learning, test design and test execution. Each test you run shapes the next one. It is not "testing without a plan": the plan is a mission and a time box, not a script.

**Session-based test management (SBTM)**, created by Jonathan and James Bach, makes exploration accountable:

```
  Charter  --->  Time-boxed session  --->  Session sheet  --->  Debrief
 (mission)       (uninterrupted,           (notes, bugs,        (short talk with
                  roughly 60-120 min)       issues, data,        a lead or peer)
                                            time split)
```

**Charter template** (popularised by Elisabeth Hendrickson's *Explore It!*):

> Explore **⟨target⟩** with **⟨resources⟩** to discover **⟨information⟩**.

Examples:
- Explore the **saucedemo cart and logout** with **two different user accounts in one browser** to discover **how cart state is stored and whether it leaks between users**.
- Explore **checkout form fields** with **the problem_user account and long, Unicode and empty inputs** to discover **data entry and validation problems**.

**Session sheet** contents: charter, tester, start time and duration, test notes, bugs (with IDs), issues (questions and blockers), data and tools used, and the rough split of time between test design and execution, bug investigation and reporting, and session setup.

**Debrief** (a short conversation after each session). A common checklist is **PROOF**: Past (what happened), Results (what was found), Obstacles (what got in the way), Outlook (what still needs doing), Feelings (how confident the tester feels about the area).

**Tours** are ready-made ways to explore, from James Whittaker's *Exploratory Software Testing*. Examples:

| Tour | What you do |
|---|---|
| Guidebook | Follow the help docs or marketing claims exactly and see if they are true |
| Money | Exercise the features customers pay for or sales demos |
| Landmark | Jump between key features in different orders |
| FedEx | Follow one piece of data through the whole system (create, edit, export, delete) |
| Garbage collector | Visit every screen briefly, looking for obvious problems |
| Back alley | Visit the least-used features |
| Saboteur | Remove resources: go offline, fill the disk, deny permissions |

**Why it matters on a real team.** Scripts find the bugs you predicted. Exploration finds the ones you did not. New features, risky changes and bug clusters all deserve a few charters, and session notes give leads evidence of what was covered.

**Common misconceptions.**
- "Exploratory testing is ad hoc testing." Ad hoc has no mission, notes or debrief. SBTM has all three.
- "Only manual testers explore." Automation engineers explore an API with a REST client, or a UI with DevTools open, before deciding what to automate.
- "You cannot measure it." You can count sessions, charters completed, bugs per session and areas not yet explored.

**What a senior answer adds.** A senior plans charters from risk (new code, bug history, customer complaints), keeps a coverage map of what has been explored, uses debriefs to coach juniors, and turns repeated findings into automated checks so the next session can go somewhere new.

---

## 3. Heuristics and oracles: SFDPOT and FEW HICCUPPS

**The idea.** A **heuristic** is a fallible rule of thumb that helps you think of tests. An **oracle** is a way to recognise a problem. Exploratory testers carry both as mnemonics.

**SFDPOT** ("San Francisco Depot"), product elements from James Bach's Heuristic Test Strategy Model. Current versions add **I** for Interfaces (SFDIPOT).

| Letter | Ask about | ShopLite example |
|---|---|---|
| Structure | What the product is made of | Front end, cart API, payment SDK, local storage |
| Function | What it does | Add to cart, sort, checkout, logout |
| Data | What it processes | Product IDs, quantities, names with accents, empty cart |
| Interfaces | How it connects | REST API, third-party payment page, import/export |
| Platform | What it depends on | Browsers, OS, screen sizes, network |
| Operations | How it is used | First-time user, power user, two tabs open, slow network |
| Time | Anything time-related | Session expiry, time zones, daylight saving, order cut-off times |

**FEW HICCUPPS**, Michael Bolton's consistency oracles. A product is probably wrong if it is inconsistent with:

| Letter | Consistent with … | Example |
|---|---|---|
| F – Familiarity | (inconsistent with) familiar problems | Classic bug patterns: double submit, off-by-one |
| E – Explainability | something we can explain | Cart badge says 1 but cart page is empty |
| W – World | what we know about the world | A delivery date on 30 February |
| H – History | earlier versions | Sorting worked last release |
| I – Image | the brand and reputation | Rude error message, broken product images |
| C – Comparable products | similar products | Every other shop clears the cart on logout |
| C – Claims | what important people say | The spec, help text, a sales promise |
| U – Users' desires | what reasonable users want | Not losing a typed address on error |
| P – Product | other parts of the same product | Two date formats on two pages |
| P – Purpose | intended uses | A "quick checkout" with eight steps |
| S – Statutes and standards | laws and standards | Accessibility rules, consumer law on prices |

**Why it matters on a real team.** When a developer says "where does it say that is a bug?", an oracle is your answer: "It is inconsistent with the product: the badge and the cart page disagree." Heuristics also stop you testing only the obvious happy path.

**Common misconceptions.**
- "Heuristics are rules." They are prompts. They can be wrong and must be applied with judgment.
- "Without a spec there is no oracle." The spec is only one of eleven.

**What a senior answer adds.** A senior uses the mnemonics to write test strategies and charters, and teaches the team to name the oracle in every bug report ("inconsistent with history: worked in 2.3"), which shortens arguments.

---

## 4. Bug reports that get fixed

**The idea.** A bug report is a sales document: its job is to get the right people to understand, reproduce and prioritise a problem quickly.

**Anatomy:**

| Part | Good example | Common mistake |
|---|---|---|
| Title | "Checkout: typing in Last Name overwrites First Name (problem_user)" | "Checkout broken" |
| Environment | URL, build/version, browser and version, OS, device, account/role, feature flags | Missing account or browser |
| Preconditions | Logged in as `problem_user`, one item in cart | Assumed knowledge |
| Steps to reproduce | Numbered, minimal, with exact data | "Fill the form" |
| Expected result | First Name = "Ana", Last Name = "Diaz" (oracle: product convention / user desire) | Missing |
| Actual result | First Name = "Diaz", Last Name empty | "Doesn't work" |
| Frequency | 5/5 attempts; or 3/10 for intermittent | Not stated |
| Severity / priority | Suggested, with a one-line reason | Everything "Critical" |
| Evidence | Screenshot or short video, console errors, HAR or network screenshot, Playwright trace, logs with timestamps | Wall of unrelated logs |
| Isolation notes | "Does not happen for standard_user. Happens in Chromium and Firefox." | None |

Worked example (observed on saucedemo):

```
Title:    Checkout step one: Last Name input writes into First Name field (problem_user)
Env:      https://www.saucedemo.com, Chromium (Playwright 1.65 build), macOS; user problem_user
Pre:      Logged in as problem_user; Sauce Labs Backpack in cart
Steps:    1. Open cart, click Checkout
          2. Type "Ana" into First Name
          3. Type "Diaz" into Last Name
Expected: First Name "Ana", Last Name "Diaz"
Actual:   First Name "Diaz", Last Name empty. Cannot continue to step two with correct data.
Freq:     5/5
Isolation: standard_user is not affected (same steps, same browser)
Severity: High – blocks checkout for affected users. Priority: suggest P2, depends on how many users this profile represents.
Evidence: video (12 s), Playwright trace attached
```

**Why it matters on a real team.** Unclear reports bounce: "cannot reproduce", "need more info", "works as designed". Each bounce costs a day. Clear reports get fixed first because they are cheap to act on.

**Common misconceptions.**
- "More detail is always better." Minimal steps are better. Remove every step that is not needed to reproduce.
- "The screenshot speaks for itself." Annotate it, and still write expected and actual.
- "One report per screen." One report per problem. Two problems in one ticket means one gets lost.

**What a senior answer adds.** A senior isolates before reporting (which users, browsers, data, builds), finds the first bad build if possible, attaches machine evidence (trace, HAR, request ID) so developers can jump to logs, and coaches the team with a shared bug template.

---

## 5. Severity vs priority

**The idea.**
- **Severity:** how much impact the defect has on the system or user. Usually set by the tester.
- **Priority:** how urgently it should be fixed. Usually set by the product owner or in triage, based on business context.

They are related but independent:

| | Low priority | High priority |
|---|---|---|
| **High severity** | App crashes when exporting a report format used by one internal user, and the export is being retired next month | Checkout fails for all card payments |
| **Low severity** | Typo in a rarely visited help page | Company name misspelled on the home page on launch day; wrong price label in a campaign banner |

Common severity scale (names vary by team):

| Severity | Meaning |
|---|---|
| Critical / blocker | Crash, data loss, security hole, core flow unusable, no workaround |
| Major / high | Important feature broken, workaround is painful |
| Minor / medium | Feature works with a reasonable workaround, or a non-core feature is broken |
| Trivial / low | Cosmetic, typo, minor layout |

**Why it matters on a real team.** If everything is critical, nothing is. Separating impact from urgency lets the team fix the right bug first, for example a cosmetic but embarrassing issue before a severe one in a dead feature.

**Common misconceptions.**
- "Severity and priority always match." The table above shows four combinations that all happen.
- "Testers set priority." Testers suggest it. The business owns it, because it depends on release plans, customers and contracts the tester may not know.

**What a senior answer adds.** A senior defines the scale with examples per level in a team document, so two testers rate the same bug the same way. They also bring data to triage: how many users are affected (from analytics or logs), revenue at risk, and whether a workaround exists.

---

## 6. Triage and bug advocacy

**The idea.** **Triage** is the regular meeting or process where new bugs are confirmed, rated, and assigned or declined. **Bug advocacy** (a term from Cem Kaner's work) is the skill of presenting a bug so that the right decision is made about it.

Typical triage outcomes: fix now, fix in a later sprint, defer to backlog, won't fix (accepted risk), duplicate, not a bug (works as designed), need more information.

Advocacy techniques:
- **Follow up the impact:** "Cart badge shows 1, cart is empty" is a small bug. "A customer cannot remove a phantom item and abandons checkout" is a business problem. Find the worst realistic consequence.
- **Vary the conditions:** does it also happen on mobile, for other users, with other items? A wider bug gets a higher priority.
- **Name the oracle:** "inconsistent with the product's own cart page", "inconsistent with history: worked in build 241".
- **Separate facts from opinion:** facts in the steps and actual result; your opinion clearly marked in notes.
- **Accept the decision gracefully:** once the risk is understood and recorded, a "won't fix" is a valid business call.

**Why it matters on a real team.** Many serious production incidents were reported earlier as "minor" bugs that nobody advocated for. Equally, a tester who fights every rejection loses credibility.

**Common misconceptions.**
- "Advocacy means arguing until it gets fixed." It means making sure the decision-maker understands the real risk.
- "A rejected bug is a wasted bug." It records a known risk and often clarifies a requirement.

**What a senior answer adds.** A senior tracks rejected and deferred bugs that later came back as incidents, and uses that history to improve triage. They also make triage fast: a clear agenda, pre-filled suggestions, and a time limit per bug.

---

## 7. Regression selection

**The idea.** Regression testing asks "did the change break anything that used to work?" Running every test every time is often too slow for manual testing and sometimes for automation, so you choose.

Selection inputs:

```
     What changed?                  What depends on it?           What matters most?
  (diff, PR, release notes)   +   (callers, shared data,     +   (risk: money, data, security,
                                   shared components)             core journeys, bug history)
                    \                     |                         /
                     ----->   selected regression set   <-----------
                              + smoke of core journeys always
```

Practical rules:
- Always run a smoke set of core journeys (login, search, cart, checkout).
- Add tests for the changed areas **and** their dependants (a shared address model affects checkout, invoices and account pages).
- Add areas with recent bug clusters.
- Run the full regression on a schedule (for example nightly or before a major release) to catch what selection missed.

**Why it matters on a real team.** Good selection is the difference between a two-hour and a two-day release cycle, without increasing escaped bugs.

**Common misconceptions.**
- "Regression is a phase at the end." In continuous delivery it runs continuously; selection decides which tests run at which stage.
- "Only the changed feature needs regression." Side effects in shared code are the point of regression testing.

**What a senior answer adds.** A senior tags tests by feature and component, maps shared modules to features, considers test impact analysis tools for large suites, and reviews escaped regressions to improve the selection rules.

---

## 8. User acceptance testing (UAT)

**The idea.** UAT checks that the system lets real users do their real work in a realistic setting. It is validation (right product), not verification (matches spec). ISTQB's acceptance testing also includes operational acceptance (backup, restore, monitoring, failover), contractual and regulatory acceptance, and alpha (at the developer's site) and beta (at the user's site) testing.

What a tester does around UAT:
- Prepare an environment that looks like production, with realistic but safe (anonymised or synthetic) data.
- Write scenarios in business language ("Process a return for an order paid by gift card"), not click-by-click scripts.
- Support users during sessions, record their findings as proper bug reports, and separate real defects from change requests and training needs.
- Track sign-off: who accepted what, with which known issues.

**Why it matters on a real team.** UAT is the last chance to find that the product meets the spec but not the need. It is also where expectations are managed: users seeing the product for the first time often raise change requests disguised as bugs.

**Common misconceptions.**
- "UAT is the testers re-running their system tests." Then it is not UAT. Users must drive it with their own scenarios.
- "UAT finds lots of functional bugs." If it does, earlier testing failed. UAT should mostly find fit-for-purpose and workflow issues.

**What a senior answer adds.** A senior pushes validation earlier (prototype reviews, sprint demos with real users) so UAT holds no surprises, and defines clear acceptance criteria and a sign-off process before UAT starts.

---

## 9. Cross-browser and device testing basics

**The idea.** The same web page runs on different **rendering engines** (Chromium/Blink, Gecko in Firefox, WebKit in Safari), on different operating systems, screen sizes, input methods (mouse, touch, keyboard) and network conditions.

What usually differs between browsers and devices:
- Layout and CSS support (flex and grid edge cases, fonts, scrollbars)
- Form controls (date pickers, autofill, number inputs)
- JavaScript APIs and their exact behaviour
- Touch vs hover (menus that need hover are unusable on touch)
- Viewport and zoom (pages without a viewport meta tag render zoomed out on phones)
- Cookie and storage policies (third-party cookies, storage limits)

Choosing what to cover:
1. Use your product's own analytics for real browser, OS and device share.
2. Cover each engine at least once.
3. Add the top real devices for mobile layouts.
4. Use pairwise if the matrix grows (see [01 concepts 8.6](../01-testing-fundamentals/concepts.md#86-pairwise-combinatorial-testing)).

Tools: DevTools device mode for quick layout checks; Playwright projects to run the same tests on Chromium, Firefox and WebKit and with device emulation; cloud device labs or real devices for the final check. **Emulation is not a real device**: it imitates viewport, user agent and touch, but not real performance, real Safari on iOS or real hardware quirks.

**Why it matters on a real team.** A large share of "works on my machine" bugs are platform bugs. Catching them needs a deliberate matrix, not whatever browser the tester happens to use.

**Common misconceptions.**
- "Chrome and Edge are different engines." Modern Edge uses Chromium.
- "Playwright WebKit equals Safari." It is a WebKit build that is close to Safari's engine, but not the shipped Safari app; still check important flows on real Safari.

**What a senior answer adds.** A senior sets a written browser support policy (which versions, which tier of support), drives the matrix from analytics, runs cross-engine smoke in CI and keeps real-device checks for the riskiest flows.

---

## 10. Usability testing basics

**The idea.** Usability is how easily specific users can achieve specific goals: effectiveness, efficiency and satisfaction. **Usability testing** watches representative users try realistic tasks while thinking aloud, and records where they struggle.

A small usability session:
1. Pick 3–5 tasks ("Buy a backpack and pay with a gift card").
2. Recruit representative users (not the team).
3. Ask them to think aloud; do not help or explain the UI.
4. Record task success, time, errors, and quotes.
5. Fix the worst problems, then test again.

Jakob Nielsen's article "Why You Only Need to Test with 5 Users" argues that small, repeated rounds find most problems more cheaply than one large study.

Testers can also do a **heuristic evaluation** using Nielsen's ten usability heuristics, for example "visibility of system status" (is there a spinner?), "error prevention" (is the delete confirmed?), "help users recognise, diagnose and recover from errors" (does the message say what to do?).

**Why it matters on a real team.** Many "bugs" users report are usability problems. A tester who spots them in sprint saves rework after release.

**Common misconceptions.**
- "Usability is about looks." It is about whether users can complete tasks.
- "Usability is the designer's job only." Testers see the product more than anyone and should raise usability issues with evidence.
- "Accessibility and usability are the same." They overlap, but accessibility is about people with disabilities being able to use the product at all. See [11-security-accessibility](../11-security-accessibility/).

**What a senior answer adds.** A senior separates usability findings from functional bugs in reporting, brings evidence (task failure, user quotes, support ticket counts) rather than personal taste, and partners with design to put small usability rounds into the release cycle.

---

## 11. Localization and internationalization testing

**The idea.**
- **Internationalisation (i18n):** designing the product so it *can* be adapted to any language and region: Unicode everywhere, no hard-coded strings, locale-aware formatting of dates, numbers and currency, layouts that survive longer text and right-to-left scripts.
- **Localisation (l10n):** adapting it for a specific locale: translations, formats, currency, images, legal text, cultural fit.

What to test:

| Area | Example checks |
|---|---|
| Character handling | Names like "Zoë Ñúñez", "東京", "مرحبا", emoji; stored and displayed correctly after save and reload |
| Text expansion | German or Finnish strings are often much longer than English; buttons and labels must not clip |
| Right-to-left | Arabic or Hebrew mirrors layout; numbers and Latin words inside RTL text stay readable |
| Formats | `1,234.5` vs `1.234,5`; `01/02/2026` meaning 1 February or January 2; 24-hour clock |
| Time zones | Order placed 23:30 local time shows the right date; daylight-saving changes |
| Currency | Symbol position, decimals (some currencies have none), rounding, conversion |
| Sorting and search | Alphabetical order differs by language; accent-insensitive search |
| Content | Untranslated strings, concatenated sentences with wrong grammar, images with embedded text |

**Pseudo-localisation** replaces UI text with longer, accented versions (for example "[Ŝĥîþþîñĝ ƒéé ~~~~]") before real translations exist. It finds hard-coded strings and clipping early.

**Why it matters on a real team.** I18n bugs are cheap to prevent and expensive to fix after many languages ship. Date and time zone bugs also affect single-language products with users in more than one zone.

**Common misconceptions.**
- "If it works in English, translation is just text." Formats, layout, sorting and plural rules all change.
- "Browser locale equals user location." Locale, language and time zone are separate settings and must be tested separately.

**What a senior answer adds.** A senior adds pseudo-localisation and Unicode test data to automated runs, tests locale and time zone with browser emulation (Playwright's `locale` and `timezoneId`), and asks for i18n rules in the Definition of Done.

---

## 12. Testing without requirements

**The idea.** When no specification exists, you still have oracles (FEW HICCUPPS), the product itself, and people. The goal is to turn implicit expectations into explicit ones, fast.

Approach:
1. **Learn the product:** a short exploratory "survey" session to map features, inputs and outputs.
2. **Find other sources:** the pull request and commit messages, API docs, design files, support tickets, a similar feature, a competitor.
3. **Ask:** a 15-minute conversation with the developer and the product owner beats a day of guessing.
4. **Write down your assumptions** as a short list of expected behaviours and get them confirmed. That list becomes the requirement and the test basis.
5. **Prioritise by risk:** money, data, security and core journeys first.
6. **Report in terms of observations and questions**, not "fails requirement X".

**Why it matters on a real team.** Startups, internal tools and urgent fixes often have no written spec. Testers who can still produce useful information quickly are valuable.

**Common misconceptions.**
- "No requirements, no bugs." Inconsistency with any oracle is a potential bug.
- "I should wait until requirements are written." Waiting throws away time. Write the assumptions yourself.

**What a senior answer adds.** A senior uses the situation to improve the process: the assumption list becomes a living spec, and the team agrees on a minimum description for future work.

---

## 13. Reproducing intermittent bugs

**The idea.** An intermittent bug happens only sometimes. It is not random; some condition you have not controlled yet differs between the good and bad runs. Your job is to find the condition.

Variables to control and vary:

| Category | Examples |
|---|---|
| Timing | Slow network, slow device, clicking before the page finishes loading, double clicks |
| State | Logged in or not, existing cart, cached data, local storage, cookies, feature flags |
| Data | Specific product, special characters, empty fields, large values |
| Environment | Browser and version, extensions, OS, screen size, time zone, which server instance handled the request |
| Concurrency | Two tabs, two users editing the same record, background jobs |
| Time | Time of day, session expiry, scheduled jobs, daylight-saving changes |
| Randomness | A/B experiments, randomised content, load balancing |

Techniques:
- **Repeat and count:** run the steps N times and record the rate ("3 of 20"). A rate turns "sometimes" into a measurable fact.
- **Change one variable at a time** and see if the rate moves.
- **Capture everything on each attempt:** video, console, network (HAR), timestamps and request IDs, so a single failure is enough to investigate.
- **Automate the repetition:** a short script that loops and logs the condition is often the fastest path ([Lab 6](labs.md#lab-6-pin-down-an-intermittent-behaviour)).

Example: the-internet's [disappearing elements](https://the-internet.herokuapp.com/disappearing_elements) page shows a "Gallery" menu item on only some loads. Loading it 20 times and counting showed it on roughly half of the loads; that rate, not "sometimes", is what goes in the report.

**Why it matters on a real team.** Intermittent bugs are often race conditions or data problems that also cause production incidents. Reports with a rate and captured evidence get investigated; reports that say "happens sometimes" get closed as "cannot reproduce".

**Common misconceptions.**
- "If I cannot reproduce it, it is not a bug." It is a bug with unknown conditions.
- "Retrying until it passes fixes it." In automation, retries hide intermittent failures. Playwright marks a test that passes on retry as **flaky** precisely so you notice.

**What a senior answer adds.** A senior asks for observability (request IDs in the UI or logs, error tracking) so a single occurrence can be investigated, and treats flaky automated tests as possible product bugs until proven otherwise.

---

## 14. Browser DevTools for testers

**The idea.** DevTools (F12, or Cmd+Option+I on macOS) show what the browser actually did. For a tester they turn "the page looks wrong" into evidence: which request failed, which script errored, what was stored.

| Panel | What a tester uses it for | Example finding |
|---|---|---|
| **Network** | Status codes, request and response bodies, timing, failed requests, HAR export for bug reports | the-internet `/broken_images`: two images return 404 |
| Network → throttling | Simulate slow or offline networks | Does the spinner show? Does a double click submit twice? |
| Network → request blocking | Make one request fail on purpose | What does the UI show when the recommendations API is down? |
| **Console** | JavaScript errors and warnings; run quick JavaScript | saucedemo with a corrupted cart value: uncaught "is not valid JSON" error and a blank page |
| **Application → Storage** | Cookies, local storage, session storage; edit or delete values | saucedemo keeps the cart in local storage key `cart-contents` and the user in cookie `session-username` |
| **Elements** | Inspect DOM and CSS, check hidden elements, test layout changes, find stable attributes for automation (`data-test`) | A button is disabled by CSS only, not by the `disabled` attribute |
| **Device mode** | Emulate screen sizes, touch, device pixel ratio | Layout at 375 px wide |
| **Sensors / emulation** | Override location, time zone, locale | Time zone bugs without changing the machine clock |
| **Lighthouse / performance** | Quick performance and accessibility audits | Large images slowing first load |

Drills worth practising (all in [labs](labs.md)):
- Delete the session cookie and reload: does the app redirect to login with a clear message?
- Edit stored values to impossible ones: does the app recover or crash?
- Go offline mid-flow: what happens to unsaved work?
- Throttle the network and click Submit twice.
- Export a HAR file and attach it to a bug report (remove secrets first: HAR files can contain cookies and tokens).

**Why it matters on a real team.** Evidence from DevTools tells the developer whether a bug is front end or back end in seconds. It also shows grey-box information that shapes better automated tests: which request to wait for, which attribute to select by.

**Common misconceptions.**
- "DevTools is for developers." It is the tester's microscope.
- "If the UI shows an error, the API returned an error." Often the API returned 200 with an error body, or the UI failed on a good response. The Network panel tells you which.

**What a senior answer adds.** A senior builds the same observations into automation: a watchdog that fails tests on unexpected console errors or 4xx/5xx responses, network throttling and offline modes in a few resilience tests, and HAR or trace capture on failure in CI.

---

Next: [troubleshooting.md](troubleshooting.md) · [interview-qa.md](interview-qa.md) · [labs.md](labs.md)
