# Manual and exploratory testing: interview questions

> 37 questions on test cases, exploratory testing, bug reports, severity and priority, triage, regression, UAT, cross-browser, usability, i18n, intermittent bugs and DevTools. Even mix of `[0-2]`, `[2-4]` and `[4-5]`, with many "how would you test X?" scenarios.

Answer out loud before you open each block. Background for every answer is in [concepts.md](concepts.md).

---

## Test cases and documentation

### Q1 `[0-2]` What makes a good test case?
<details><summary>Answer</summary>

A good test case has a clear title that says what it checks, a link to the requirement or story, preconditions, specific test data, numbered steps and an expected result that can be observed. It tests one thing, so when it fails you know what broke. It is independent, so it does not need another case to run first. And it is written at the level of intent, like "submit the login form", not "click the blue button at the top right", so it survives small UI changes. Finally, someone new to the product should be able to run it and get the same result as me.

**Follow-up they'll ask:** "What is the most common mistake?" A vague expected result, like "it works" or "the page loads". If you cannot say what you will observe, the case cannot fail, so it cannot find a bug.
</details>

### Q2 `[0-2]` What is the difference between a test scenario, a test case and a checklist?
<details><summary>Answer</summary>

A test scenario is a high-level thing to test, like "a user checks out with a coupon". A test case is a detailed, scripted version of a scenario with specific data, steps and expected results, like "log in as standard_user, add the backpack, apply SAVE15, expect a total of X". A checklist is a list of items to cover, such as "wrong password, locked user, empty fields", where the tester chooses the exact steps and data. One scenario usually produces several test cases. Checklists are faster to write and keep up to date; test cases are more repeatable and easier to hand over or automate.

**Follow-up they'll ask:** "Which do you prefer?" It depends on the context: test cases for regulated areas, calculations and anything about to be automated, checklists for experienced teams and fast-changing UIs.
</details>

### Q3 `[2-4]` When would you write detailed test cases instead of a checklist?
<details><summary>Answer</summary>

I write detailed cases when precision or evidence matters. Examples: complex calculations like tax or discounts, where the exact numbers are the test; regulated areas where an auditor needs to see what was run and the result; handover to new testers or another team; and cases I am about to automate, because the case becomes the script's design. For everything else I prefer checklists and exploratory charters, because they are cheaper to maintain and the natural variation in how people run them finds new bugs. Detailed cases also wear out: the same steps every time find fewer new bugs.

**Follow-up they'll ask:** "How detailed is too detailed?" When a label change breaks twenty cases. Write steps by intent and keep exact UI text only where the text itself is being tested.
</details>

### Q4 `[4-5]` How do you stop a manual regression suite from going stale?
<details><summary>Answer</summary>

I treat it like code that needs maintenance. First, every story's Definition of Done includes updating or retiring the test cases it affects. Second, every case links to a requirement, so when a story changes I can find the cases to review. Third, I run a regular review, for example each quarter, and delete cases that have not found a bug or protected a known risk for a long time, or that duplicate automated checks. Fourth, I move stable, repeated cases into automation, so the manual suite shrinks to what really needs a human: judgment, visuals, exploration. I track the number of cases marked "not applicable" during runs, because that number is an early sign of rot.

**Follow-up they'll ask:** "Who decides what to delete?" The test lead proposes, with data on last failure and coverage overlap, and the product owner agrees for anything that maps to a business risk.
</details>

---

## Exploratory testing and heuristics

### Q5 `[0-2]` What is exploratory testing? Is it the same as ad hoc testing?
<details><summary>Answer</summary>

Exploratory testing is learning about the product, designing tests and running them at the same time, where each result guides the next test. It is not the same as ad hoc testing. Ad hoc testing has no defined mission and usually no notes. Exploratory testing done well has a charter, which is a mission like "explore the cart with two users to discover how state is shared", a time box, notes on what was tested and found, and a debrief afterwards. That structure is what lets a lead see what was covered. It is especially useful for new features, risky changes and areas with no clear requirements.

**Follow-up they'll ask:** "Does exploratory testing replace test cases?" No, it complements them. Scripted checks confirm what we expect; exploration finds what we did not expect.
</details>

### Q6 `[2-4]` Explain session-based test management.
<details><summary>Answer</summary>

Session-based test management, from Jonathan and James Bach, is a way to make exploratory testing plannable and measurable. Work is split into sessions: uninterrupted, time-boxed periods, typically 60 to 120 minutes, each with one charter. During the session the tester keeps a session sheet: the charter, notes on what was tested, bugs found, issues or questions, data used, and roughly how time was split between testing, bug investigation and setup. After the session there is a short debrief with a lead, often using the PROOF checklist: past, results, obstacles, outlook and feelings. Leads then see coverage by charter and can decide where the next sessions should go.

**Follow-up they'll ask:** "What do you do if a session finds a big bug in the first ten minutes?" Report it, then decide in the debrief whether to continue the charter or create a new one around the bug, rather than silently drifting off the mission.
</details>

### Q7 `[2-4]` Write an exploratory charter for the saucedemo checkout and tell me what you would try.
<details><summary>Answer</summary>

Charter: "Explore checkout step one and two with different user accounts and unusual inputs to discover data entry, validation and state problems." In the session I would try each test account, because saucedemo has accounts with deliberately different behaviour. I would enter empty, very long, Unicode and whitespace-only names and postcodes. I would use Back and Forward between steps and reload mid-flow to see if data is kept. I would open the cart in two tabs and change it in one. And I would keep DevTools open to watch the console and local storage. For example, with problem_user, typing a last name actually writes into the first name field, and with standard_user the cart is still in local storage after logout and shows up for the next user. I would report both with the account as a key part of the steps.

**Follow-up they'll ask:** "How long would you spend?" One 60 to 90 minute session first. The debrief decides whether the area needs another charter.
</details>

### Q8 `[2-4]` What heuristics do you use when exploring?
<details><summary>Answer</summary>

Two mnemonics I use a lot. SFDPOT, from James Bach's Heuristic Test Strategy Model, reminds me to look at structure, function, data, platform, operations and time, with interfaces added in newer versions. For a cart that means: what is it built from, what does it do, what data goes in, which browsers, how real users behave, and what changes over time, like session expiry. FEW HICCUPPS, from Michael Bolton, is a list of oracles: a product is suspect if it is inconsistent with familiar problems, explainability, the world, its history, the company's image, comparable products, claims, users' desires, the product itself, its purpose, or statutes and standards. I also use tours, like following one piece of data through the whole system. They are prompts, not rules.

**Follow-up they'll ask:** "Give me a bug you found with an oracle." A cart badge showing 1 while the cart page was empty: inconsistent within the product itself, even though no spec mentioned it.
</details>

### Q9 `[4-5]` How would you introduce exploratory testing to a team that only runs scripted tests, and how would you show its value?
<details><summary>Answer</summary>

I would start small and make it visible. Pick one risky area, like a new pricing feature, write two or three charters with clear missions, and run time-boxed sessions with session sheets. Debrief each one in ten minutes with the developer or product owner present, so they see the findings first-hand. Then compare: which bugs did the sessions find that the scripted suite could not have, and how severe were they? I would track a few simple numbers, such as sessions run, bugs per session and severity, and especially any bugs that would have escaped. Once the team trusts it, I would add a charter backlog fed by risk and incidents, and pair juniors with experienced explorers. I would not position it as replacing scripted testing, because that creates resistance; it fills a gap scripts cannot.

**Follow-up they'll ask:** "What if management asks for test cases as evidence?" The session sheets and charters are the evidence: what was explored, by whom, for how long, and what was found.
</details>

### Q10 `[0-2]` How would you test a login page?
<details><summary>Answer</summary>

I would start with the rules: what are valid usernames, password rules, lockout policy, and where it redirects after login. Functional: valid login for each role, wrong password, unknown user, empty fields, locked account, and that the error message does not reveal whether the username exists. Input handling: leading and trailing spaces, case sensitivity, very long input, Unicode, pasted values. Session: logout really ends the session, Back after logout does not show protected pages, and the session expires as specified. Security basics: HTTPS, password masked and not in the URL or logs, lockout after repeated failures. Usability and accessibility: Enter submits, tab order is logical, labels are read by a screen reader. And cross-browser: password manager autofill works in the main browsers.

**Follow-up they'll ask:** "What would you automate first?" Valid login, invalid password and locked user at UI level, plus the lockout rule at API level, because they run on every build and protect the front door.
</details>

### Q11 `[2-4]` You get a new feature with no requirements and two hours to test it. What do you do?
<details><summary>Answer</summary>

I spend the first fifteen minutes learning: read the pull request and commit messages, ask the developer for a quick demo, and look for any design or ticket. Then I write down my assumptions about how it should behave as a short list and send it to the developer and product owner to confirm. While waiting, I explore with a risk focus: what touches money, data or security, and the main user journey. I use oracles that do not need a spec: consistency with the rest of the product, with comparable features and with what a reasonable user expects. I report findings as observations and questions, not as "fails requirement". At the end I send a short summary: what I covered, what I found, what I did not get to, and the risks I see. The assumption list often becomes the requirement.

**Follow-up they'll ask:** "What if nobody answers your questions in time?" I test against my written assumptions and state them clearly in the summary, so the release decision knows what was assumed.
</details>

---

## Bug reports and triage

### Q12 `[0-2]` What goes into a good bug report?
<details><summary>Answer</summary>

A clear title that says what is wrong and where, like "Checkout: Last Name input writes into First Name field". The environment: URL, build, browser and version, OS, device and the user account or role. Preconditions, such as being logged in with one item in the cart. Short numbered steps with exact data. Expected result and actual result, written separately. How often it happens, like 5 out of 5 or 3 out of 10. Evidence: a screenshot or short video, console errors, the failing network request, or a trace. And isolation notes, like "does not happen for standard_user". One problem per report, and minimal steps, so the developer can reproduce it quickly.

**Follow-up they'll ask:** "What is the most important part?" The steps plus expected and actual. If the developer can reproduce it and see why it is wrong, everything else is supporting detail.
</details>

### Q13 `[0-2]` What is the difference between severity and priority? Give an example of each combination.
<details><summary>Answer</summary>

Severity is how much impact the bug has on the system or user. Priority is how urgently it should be fixed, which depends on business context. High severity and high priority: card payments fail at checkout for everyone. High severity, low priority: the app crashes when exporting a report format that one internal user needs, and that export is being removed next month. Low severity, high priority: the company name is misspelled on the home page on launch day. Low severity, low priority: a typo on a rarely visited help page. Testers usually set severity and suggest priority; the product owner or triage decides priority.

**Follow-up they'll ask:** "Why not let the tester set priority?" Priority depends on release plans, customers and contracts that the tester may not see. The tester's job is to make the impact clear so priority is set well.
</details>

### Q14 `[2-4]` A developer says they cannot reproduce your bug. What do you do?
<details><summary>Answer</summary>

First I make sure we are comparing the same thing: same build, same environment, same account and data. Very often the difference is the account or data, like a bug that only happens for one user type. I would sit with the developer for five minutes, or record a short video, and reproduce it in front of them. If I can only reproduce it sometimes, I would measure how often, like 3 out of 20, and capture evidence on a failing attempt: the network request, console errors, timestamps and a request ID they can find in the logs. I would also try to narrow the condition: slow network, a specific browser, a specific item. Then I update the report itself with whatever made it reproducible.

**Follow-up they'll ask:** "When do you close a bug as cannot reproduce?" When neither of us can reproduce it after a real attempt and there is no evidence to investigate. I note what was tried, so if it comes back we start from there.
</details>

### Q15 `[2-4]` The developer marks your bug "works as designed" and you disagree. What do you do?
<details><summary>Answer</summary>

I do not argue in the ticket comments. First I check whether the behaviour really is in the requirement or a design decision I did not know about. If it is not documented, I add a short comment with the impact and the oracle I am using, for example: "saucedemo keeps the cart after logout and shows it to the next user on the same browser; this is inconsistent with comparable shops and a privacy risk on shared devices." Then I ask the product owner to decide, because they own what "designed" means. If they accept the behaviour, I make sure the decision is written into the requirement so the question does not come back. Either outcome is fine as long as the risk is understood.

**Follow-up they'll ask:** "What if you still think it is wrong after the decision?" I accept it, and if production data later shows the impact, I bring that evidence back. Re-arguing without new information damages trust.
</details>

### Q16 `[4-5]` You join a team with 200 open bugs and triage meetings that never finish. How do you fix this?
<details><summary>Answer</summary>

I would start with a one-off clean-up, then fix the process so it does not happen again. The clean-up: export the bugs, close duplicates and anything in removed features, and ask reporters to re-confirm bugs older than a set age, closing those nobody can reproduce. Then I would write a severity scale with one example per level, and separate severity from priority if the tracker merges them. For the process: a short, regular triage with a fixed agenda, the tester pre-filling severity and impact, a time limit per bug, and a clear set of outcomes, fix now, schedule, defer or won't fix. I would track open bug count by severity and age as a trend, and review whether deferred bugs later became incidents.

**Follow-up they'll ask:** "Isn't closing old bugs hiding problems?" No, a bug nobody can reproduce or that is in removed code is not useful information. Real bugs that matter come back, and the clean list makes them visible.
</details>

### Q17 `[0-2]` What is the difference between a bug and a change request?
<details><summary>Answer</summary>

A bug is when the product does not behave as it was agreed or as it reasonably should, for example the total ignores a valid coupon. A change request is when the product behaves as agreed, but someone now wants different behaviour, for example a user in UAT asks for coupons to stack, when the requirement said they should not. The difference matters because bugs are usually fixed within the current scope, while change requests need prioritising and estimating like new work. In UAT especially, I separate them when logging so the team does not treat new requirements as defects.

**Follow-up they'll ask:** "What if the requirement was wrong?" Then it is still a change, but an important one, and the fact that we found it late is worth discussing in the retro.
</details>

### Q18 `[4-5]` A bug you rated "minor" caused a production incident. What do you do?
<details><summary>Answer</summary>

First, help resolve the incident: share everything I know about the bug, the steps and the conditions. Then, in the review, I would be open about my rating and look at why the impact was misjudged: did I not know how the feature was used, did I not follow up on the worst realistic consequence, or was the severity scale unclear? Usually the lesson is a process one, not a personal one. Possible changes: add usage data to triage, update the severity scale with this example, and make "what is the worst realistic consequence?" a standard question. I would also add a regression test for the bug and check other deferred bugs in the same area with fresh eyes.

**Follow-up they'll ask:** "Would you be worried about blame?" A healthy team runs blameless reviews. My job is to make sure the learning sticks, and owning the rating makes that easier.
</details>

---

## Regression and UAT

### Q19 `[2-4]` You have limited time before a release. How do you choose which regression tests to run?
<details><summary>Answer</summary>

I start from what changed: the release notes, the merged pull requests and the files touched. Then I find what depends on that code, such as other features using the same component or data. I always run a smoke set of the core journeys, like login, search, cart and checkout, because their failure is unacceptable. I add tests for the changed areas and their dependants, and for areas with recent bug clusters. I rank the rest by risk and run as much as time allows, and automation runs the broad suite in parallel. Finally I tell the release owner what was not covered, so the gap is a known risk rather than a surprise.

**Follow-up they'll ask:** "How do you find what depends on the change?" Ask the developer, search the code for callers of the changed function, and keep a simple map of shared components to features.
</details>

### Q20 `[0-2]` What is UAT and who does it?
<details><summary>Answer</summary>

UAT, user acceptance testing, checks that the system lets real users do their real work in a realistic setting. It is done by business users, customers or their representatives, not by the testers who did system testing. Testers usually support it: they prepare a production-like environment with safe data, help write scenarios in business language, help users log findings, and separate real bugs from change requests. UAT ends with a sign-off: the business accepts the product, possibly with known issues. ISTQB also counts operational acceptance, like backup and restore, and contractual or regulatory acceptance as acceptance testing.

**Follow-up they'll ask:** "What data should UAT use?" Realistic but safe: anonymised production data or well-designed synthetic data, never raw customer personal data in a test environment.
</details>

### Q21 `[4-5]` UAT keeps finding lots of functional bugs. What does that tell you, and what would you change?
<details><summary>Answer</summary>

It tells me earlier testing is not catching what it should, because UAT is meant to find fit-for-purpose problems, not basic functional bugs. I would analyse the bugs: which test level should have caught each one, and why it did not. Common causes are vague acceptance criteria, system testing on unrealistic data, testers not knowing the business workflow, or features arriving too late to test properly. Changes I would make: involve business users earlier, in refinement and sprint demos; write acceptance criteria as concrete examples; use realistic data in system testing; and add the escaped scenarios to the regression suite. I would track UAT bug counts per release to confirm the change worked.

**Follow-up they'll ask:** "What if the bugs are really change requests?" Then the problem is in requirements and expectations, and the fix is earlier validation with users, like prototype reviews, rather than more testing.
</details>

---

## Cross-browser, usability and internationalisation

### Q22 `[0-2]` How do you decide which browsers and devices to test on?
<details><summary>Answer</summary>

I start from data: the product's analytics show which browsers, operating systems and devices real users have. I make sure each rendering engine is covered at least once: Chromium for Chrome and Edge, Gecko for Firefox and WebKit for Safari. For mobile I pick the top real devices and screen sizes from analytics. If there is a written support policy, I follow that. The most important flows, like checkout, get tested on the full list; less important pages get a smaller set. If the combinations grow too large, I use pairwise selection.

**Follow-up they'll ask:** "Are Chrome and Edge different?" Modern Edge is built on Chromium, so they behave very similarly, though settings and extensions can still differ.
</details>

### Q23 `[2-4]` Is device emulation enough for testing mobile web?
<details><summary>Answer</summary>

No, but it is a good first step. Emulation in DevTools or Playwright imitates the viewport size, device pixel ratio, user agent and touch events, so it catches most layout and responsive problems cheaply. It does not reproduce real device performance, real mobile Safari behaviour on iOS, the on-screen keyboard covering fields, real network conditions or hardware quirks. For example, emulation will show you that a page with no viewport meta tag is laid out at desktop width, but not how slowly a heavy page scrolls on an older phone. So I use emulation in daily work and automation, and real devices or a cloud device lab for the most important flows before release.

**Follow-up they'll ask:** "Is Playwright's WebKit the same as Safari?" It is a WebKit build close to Safari's engine, not the Safari app itself, so it is a good proxy but not a full replacement for real Safari.
</details>

### Q24 `[0-2]` What is usability testing? How is it different from functional testing?
<details><summary>Answer</summary>

Functional testing checks whether the product does what it should: the coupon applies the right discount. Usability testing checks whether real users can achieve their goals easily: can a first-time user find where to enter the coupon, and do they understand the error if it is invalid? A typical usability test gives a few representative users realistic tasks, asks them to think aloud, and records where they hesitate, make mistakes or give up. Testers can also do a quick heuristic evaluation using Nielsen's ten usability heuristics, like visibility of system status and clear error messages. A feature can pass every functional test and still fail usability.

**Follow-up they'll ask:** "How many users do you need?" Nielsen's well-known argument is that small rounds of about five users find most problems, and repeated small rounds beat one big study.
</details>

### Q25 `[2-4]` What is the difference between i18n and l10n? How would you test a shop launching in Germany and Japan?
<details><summary>Answer</summary>

Internationalisation, i18n, is designing the product so it can support any locale: Unicode, no hard-coded text, locale-aware formats and flexible layouts. Localisation, l10n, is adapting it for one locale: translation, formats, currency and legal text. For Germany I would check translations in context, long German words clipping buttons, number format with a comma decimal like 1.234,50, euro formatting and EU-specific legal text. For Japan I would check Japanese characters in names and addresses through save and reload, the address format, date formats, the yen having no decimal places, and fonts. For both I would test time zones, like an order placed near midnight, and sorting and search with local characters. I would use browser locale and time zone emulation for quick checks, and native speakers to review translations.

**Follow-up they'll ask:** "What is pseudo-localisation?" Replacing UI text with longer, accented fake text before translations exist, to find hard-coded strings and layout clipping early.
</details>

### Q26 `[4-5]` How would you build internationalisation testing into an automation framework?
<details><summary>Answer</summary>

I would make locale a first-class test parameter. In Playwright that means projects or fixtures that set `locale` and `timezoneId`, so the same tests run in, for example, en-US with New York time and de-DE with Tokyo time. I would add a shared test data set of hard strings: accented names, Japanese and Arabic text, emoji, very long words, and use it in every form test. Assertions on formatted values should use expected values per locale, not just "contains a number". I would add a pseudo-localised build to a test environment and run visual or overflow checks on key pages. And I would keep translations themselves out of automation, except checking that no keys are missing, because translation quality needs native reviewers.

**Follow-up they'll ask:** "How do you avoid doubling run time?" Run the full suite in the main locale and a targeted i18n suite, covering formatting, forms and key pages, in the other locales.
</details>

---

## Intermittent bugs and DevTools

### Q27 `[2-4]` How do you reproduce an intermittent bug?
<details><summary>Answer</summary>

I assume it is not random: some condition differs between good and bad runs, and my job is to find it. First I measure: repeat the steps, say 20 times, and record the rate, because "3 out of 20" is much more useful than "sometimes". I keep DevTools open with preserve log on, so I capture network and console evidence on a failing attempt. Then I change one variable at a time: network speed, browser, account, data, a second tab, time of day, and see if the rate moves. If repeating by hand is slow, I write a short Playwright loop or use `--repeat-each`. For example, on the-internet's disappearing elements page, a loop showed the Gallery link on roughly half of the loads. Once I find the condition, the bug report describes that condition, which makes it reproducible.

**Follow-up they'll ask:** "What if it only happens in production?" Ask for logs and request IDs around the failure times, and look for a pattern in the users, servers or times involved.
</details>

### Q28 `[0-2]` Which DevTools panels do you use as a tester, and for what?
<details><summary>Answer</summary>

The Network panel most: to see each request's status code, response body and timing, to find failed requests like a 404 image, to throttle the network or go offline, and to export a HAR file for bug reports. The Console, for JavaScript errors that explain a broken page. The Application panel, to inspect and edit cookies and local storage, for example saucedemo stores the cart in a local storage key called `cart-contents`. Elements, to inspect the page structure and find stable attributes for automation, like `data-test`. Device mode, for quick mobile layout checks. And Sensors, to override location and time zone.

**Follow-up they'll ask:** "Anything to be careful about with HAR files?" Yes, they can contain cookies, tokens and personal data, so I remove sensitive values before attaching them to a ticket.
</details>

### Q29 `[2-4]` A page shows "Something went wrong". How do you tell whether it is a front-end or back-end problem?
<details><summary>Answer</summary>

I open DevTools, go to the Network panel filtered to Fetch/XHR, and repeat the action. If a request returns a 4xx or 5xx, or a 200 with an error in the body, the server is involved, and I copy the request as cURL and run it from a terminal to confirm without the UI. If all requests succeed but the Console shows a JavaScript error at that moment, the front end failed on a good response, for example because a field was null or had a new format. If a third-party script failed, it could be neither of our teams. I attach the request, the response and the console error to the bug, which usually tells the developer which team owns it right away.

**Follow-up they'll ask:** "Give an example of a front-end failure on good data." On saucedemo, if the cart value in local storage is not valid JSON, the page goes blank with a JSON parse error in the console, without any failing request.
</details>

### Q30 `[0-2]` How do you simulate a slow network, and why would you?
<details><summary>Answer</summary>

In Chrome DevTools, the Network panel has a throttling menu with presets like slow 3G, plus an offline option and custom profiles. In automation, Playwright can go offline with `context.setOffline(true)`, and in Chromium a CDP session can emulate slower network conditions. I do this because many bugs only appear when things are slow: no loading indicator, buttons that can be double-clicked and submit twice, timeouts with no friendly message, or content jumping as it loads. It is also important for users on mobile networks. One thing to check is whether a delay is really network-related: on the-internet's dynamic loading page, the Network panel shows no request for the content after clicking Start, so the five-second wait is a timer in the page, and throttling does not change it.

**Follow-up they'll ask:** "What do you check when offline?" Whether the user loses unsaved work, whether the error is clear, and whether the app recovers when the connection returns.
</details>

### Q31 `[4-5]` What manual DevTools habits would you build into an automation framework?
<details><summary>Answer</summary>

Several. First, a watchdog: listen for console errors, page errors and 4xx or 5xx responses during every UI test, and fail or at least report them, with an allowlist for known noise like analytics. That catches problems no assertion was written for. Second, capture evidence on failure: Playwright traces, screenshots and videos, which are the automated version of the HAR and video I would attach manually. Third, resilience tests: a few tests that block or delay specific requests with route handling, or go offline, to check error states. Fourth, storage and cookie setup through the API or storage state, instead of clicking through login every time. And fifth, locale and time zone emulation as parameters. These make the framework see what a skilled manual tester sees.

**Follow-up they'll ask:** "Won't a console-error watchdog make tests flaky?" Only if it is noisy. Start in report-only mode, build the allowlist, then switch to failing once the signal is clean.
</details>

### Q32 `[2-4]` What would you test around cookies and local storage? Use saucedemo as an example.
<details><summary>Answer</summary>

First I look at what is stored: on saucedemo, the cookie `session-username` holds the logged-in user and expires after a short time, and local storage `cart-contents` holds the cart as a list of product IDs. Then I test the edges. Delete the session cookie and reload: the app should send me to login, and saucedemo shows "You can only access '/inventory.html' when you are logged in." Log out and in as another user: the cart is still there, because it is stored per browser, which is a privacy question for shared devices. Edit the stored value: two IDs show two items, a duplicate ID shows the same product twice, an unknown ID makes the badge say 1 while the cart page is empty, and a value that is not JSON blanks the page with a parse error. Each of those is a finding to report or a question for the product owner.

**Follow-up they'll ask:** "Why does tampering matter if normal users would not do it?" Stored data can also be corrupted by old app versions, extensions or bugs, and the app should fail safely, not go blank.
</details>

---

## Scenarios and judgment

### Q33 `[0-2]` How would you test a "forgot password" feature?
<details><summary>Answer</summary>

Main flow: request a reset for a registered email, receive the email, click the link, set a new password that meets the rules, and log in with it; the old password should stop working. Negative cases: an unregistered email should show the same neutral message as a registered one, so attackers cannot discover accounts. The link should expire after the stated time, work only once, and stop working if a newer link was requested. Rules for the new password apply, including boundaries on length. Security: the token is long and random, the page uses HTTPS, the token is not leaked to third-party scripts, and requests are rate-limited. Usability: clear messages, and the email arrives in a reasonable time. Plus cross-browser and mobile, since many people open reset emails on their phones.

**Follow-up they'll ask:** "How do you test emails in automation?" Use a test mailbox service or a test-only API in the test environment to read the email, never a real personal inbox.
</details>

### Q34 `[4-5]` You join a team with no QA process. They release weekly and customers keep finding bugs. What do you do in your first 30 days?
<details><summary>Answer</summary>

First two weeks: listen and measure. I would read the last few months of customer-reported bugs and incidents, group them by area and cause, and talk to developers, product and support about where the pain is. That gives me a risk map and a baseline number, like customer-found bugs per release. Then I would pick quick wins on the biggest risks: a smoke checklist or small automated smoke suite for the core journeys run before each release, a bug template, and a short weekly triage. I would join refinement to ask testing questions early, which is cheap and prevents bugs. By day 30 I would present a short test strategy: what to automate first, where exploratory sessions go, and the metrics we will track. I would avoid introducing heavy process all at once, because the team needs to see value first.

**Follow-up they'll ask:** "Which metric matters most?" Customer-found bugs by severity per release, because it measures what the business feels.
</details>

### Q35 `[4-5]` A product manager asks, "Why do we still need manual testing if we have automation?"
<details><summary>Answer</summary>

I would say automation and manual testing answer different questions. Automation is excellent at checking things we already know to check, quickly and repeatedly, and it should cover our regression. But it only finds the problems someone thought of when writing the test. Skilled manual testing, especially exploration, finds the problems nobody predicted: confusing flows, odd data combinations, layout issues on a real phone, behaviour that is technically correct but wrong for users. Many of our worst escaped bugs are usually that kind. I would back this up with data, such as which recent bugs were found by exploration and how severe they were. The question is not manual versus automated, but where a human's judgment gives the most value, and we should automate everything else.

**Follow-up they'll ask:** "So how much manual testing do we need?" Enough to cover new and risky changes with focused exploration; repeated checks should move into automation.
</details>

### Q36 `[4-5]` You find a serious bug one hour before a release. What do you do?
<details><summary>Answer</summary>

I would immediately tell the release owner and the developer, not wait to write a perfect report. In that message I give the facts: what fails, how to reproduce it, who is affected and how often, and whether there is a workaround. While they assess it, I narrow the impact: does it affect all users or one browser, is it new in this release or already in production? Then the decision is a business one, and I give options: delay the release, release with the feature turned off by a flag, or release with a known issue and a fast follow-up fix. I would never hide it or downgrade it to avoid conflict. Afterwards I would ask in the retro why it was found so late, for example a late merge or missing tests.

**Follow-up they'll ask:** "What if they release anyway?" That is their call once the risk is clear. I make sure the decision is recorded, monitoring is watched after release, and the fix is planned.
</details>

### Q37 `[4-5]` How do you judge the quality of manual and exploratory testing on your team?
<details><summary>Answer</summary>

Not by counting test cases executed, which says nothing about value. I look at outcomes: bugs that escaped to production in areas we tested, and their severity, and the share of bugs found before release. I look at the quality of the artefacts: are bug reports reproducible on the first read, are charters focused on real risks, do session notes show what was covered? I look at triage outcomes: how many bugs are rejected as not a bug or cannot reproduce, which shows report quality. And I review debriefs, where I can hear whether testers are using heuristics and oracles or just following the happy path. Then I use that for coaching, not ranking people.

**Follow-up they'll ask:** "What is a warning sign?" Many bugs found late in UAT or production that a focused charter would have found earlier, or reports that keep bouncing for more information.
</details>

---

Back to [concepts](concepts.md) · Practice: [labs.md](labs.md)
