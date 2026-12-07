# The QA/SDET interview loop

> Each round in a typical QA or SDET loop, what it tests, how to prepare with links into this repo, and what to ask the interviewers. All levels; the framework design round is mainly `[4-5]`.

## The typical loop

Loops vary a lot. Ask the recruiter what each round covers and how long it is; most will tell you. This is a common shape for an automation-focused role:

```
Recruiter screen  ->  Technical screen  ->  Onsite / virtual loop                     ->  Offer
   30 min              45-60 min            (one day or spread over a week)
                       often test design    - Test design: "how would you test X"
                       or light coding      - Automation / live coding
                                            - API round
                                            - Coding / DSA-lite
                                            - Framework design (mostly senior)
                                            - Behavioral
                                            - Hiring manager
```

Some companies use a **take-home assignment** instead of live automation (for example "automate these three flows on a practice site and send a repo"). Service companies often start with an **online test** of multiple-choice questions on testing concepts and tools. See [company type differences](../00-roadmap/expectations.md#how-the-loop-changes-by-company-type).

## Round by round

### 1. Recruiter screen `[0-2]` `[2-4]` `[4-5]`

**What it tests:** basic fit, communication, salary and timing expectations, whether your experience matches the level.

**How to prepare:**
- A 60–90 second "tell me about yourself" tailored to the role ([common-questions.md Q1](../behavioral/common-questions.md)).
- Why this company and why this role (Q3).
- Your notice period and availability.
- A plan for the salary question ([negotiation.md](negotiation.md)). You can ask for their range first.

**Ask the recruiter:** how many rounds, what each covers, which language and tools the live rounds use, whether there is a take-home, and the timeline.

### 2. Test design round: "How would you test X?" `[0-2]` `[2-4]` `[4-5]`

**What it tests:** structured thinking, risk awareness, coverage beyond the happy path, communication. X can be a physical object (a pen, a lift, a vending machine), a UI (a login page, a search box), a feature (checkout, file upload) or a system (a URL shortener, a payment API).

**A structure that works:**

1. **Clarify** (1–2 minutes): who uses it, what platforms, what matters most, what is out of scope.
2. **Name the areas:** functional, negative and edge cases, UI and usability, accessibility, security, performance, compatibility, data, integration, recovery.
3. **Go deep on the riskiest** two or three areas, with specific cases and test design techniques (boundaries, state transitions).
4. **Say how you would test it:** what you would automate, at which level (unit, API, UI), what stays manual.
5. **Prioritise:** "If I had one hour, I would test these first, because..."

**How to prepare:**
- [scenarios/](../scenarios/): do them out loud, timed.
- [01-testing-fundamentals/concepts.md](../01-testing-fundamentals/concepts.md) for techniques by name.
- [02-manual-exploratory/cheatsheet.md](../02-manual-exploratory/cheatsheet.md) for heuristics.
- [12-test-strategy-leadership](../12-test-strategy-leadership/) for the senior version: strategy, not a list.

**Common mistakes:** jumping straight into a list of cases with no questions; listing 40 cases with no priority; forgetting non-functional areas; never mentioning automation in an SDET loop.

### 3. Automation / live coding round `[0-2]` `[2-4]`

**What it tests:** can you write working, maintainable UI or API tests in front of someone, and debug when they fail.

**Typical tasks:** automate login and add-to-cart on a practice site; fix a broken or flaky test; refactor a messy test into page objects; add an assertion that a list is sorted.

**How to prepare:**
- [04-web-ui-automation/labs.md](../04-web-ui-automation/labs.md) until you can do them without notes.
- [04-web-ui-automation/cheatsheet.md](../04-web-ui-automation/cheatsheet.md): locators, assertions, waits.
- [examples/playwright-ts/](../examples/playwright-ts/): be able to set up a project from scratch in under 5 minutes.
- Practise in a plain editor without autocomplete at least once; some interview tools have limited support.

**During the round:** talk while you type. Say why you choose a locator. Run the test early and often. If it fails, read the error out loud and debug calmly; how you debug is scored more than whether it passed first time.

**Common mistakes:** fixed sleeps, CSS paths copied from dev tools, no assertions, one giant test, silence.

### 4. API round `[0-2]` `[2-4]`

**What it tests:** HTTP knowledge, API test design, automating API checks.

**Typical tasks:** list test cases for an endpoint; write tests for a CRUD API with auth; explain status codes; spot what is wrong in a response; design negative tests.

**How to prepare:**
- [05-api-testing/concepts.md](../05-api-testing/concepts.md) and [cheatsheet.md](../05-api-testing/cheatsheet.md).
- [05-api-testing/labs.md](../05-api-testing/labs.md) on restful-booker until fluent.
- Know how to set up test data through the API and why it makes UI tests faster and more reliable.

**Common mistakes:** only testing 200 responses; ignoring auth and authorisation; not checking the response body or schema; forgetting idempotency and concurrency.

### 5. Coding / DSA-lite round `[0-2]` `[2-4]` `[4-5]`

**What it tests:** basic programming fluency. For QA/SDET roles this is usually easier than a developer loop: strings, arrays, maps, simple parsing. Some SDET loops at larger product companies use the same coding bar as developers; ask the recruiter.

**Typical tasks:** reverse words in a sentence; find duplicates; count character frequency; check balanced brackets; parse a log file and count errors; validate an email format; merge two sorted lists.

**How to prepare:**
- [coding/](../coding/): solve each task, then solve it again a week later without looking.
- [03-programming-for-qa/](../03-programming-for-qa/) for language fluency.
- Always **write tests for your solution** out loud, even if not asked. This is a QA interview; showing edge cases (empty input, one element, duplicates, very large input) scores points.

**During the round:** restate the problem, ask about edge cases, say your approach before coding, write simple working code first, then improve. Mention time complexity in plain words if relevant ("this loops once over the list").

### 6. Framework design round `[4-5]` (sometimes `[2-4]`)

**What it tests:** whether you can design automation that many people use for years.

**Typical prompts:** "Design a test automation framework for our web and API products." "We have 2,000 flaky Selenium tests; what do you do?" "How would five teams share one framework?"

**What to cover:**

```
Goals and constraints  ->  Layers           ->  Running it          ->  Living with it
who uses it, what          tests / fixtures /    local, CI, parallel,    ownership, versioning,
apps, what languages,      page objects or       sharding, environments, flaky policy, reporting,
how fast it must be        API clients / data /  secrets, reports        onboarding, migration
                           config / utilities
```

**How to prepare:**
- [06-framework-design/concepts.md](../06-framework-design/concepts.md) and [interview-qa.md](../06-framework-design/interview-qa.md).
- Draw the framework from [examples/playwright-ts/](../examples/playwright-ts/) from memory, then explain each part and an alternative you rejected.
- [10-ci-cd-for-qa/](../10-ci-cd-for-qa/) for the pipeline part.

**Common mistakes:** starting with tool names instead of goals; designing only for yourself; no plan for test data or parallel runs; no plan for flaky tests or ownership.

### 7. Behavioral round `[0-2]` `[2-4]` `[4-5]`

**What it tests:** ownership, collaboration, judgment, learning. In senior loops it often carries the most weight.

**How to prepare:** the whole [behavioral/](../behavioral/) folder: [STAR](../behavioral/star-method.md), your [story bank](../behavioral/story-bank.md), [example answers](../behavioral/example-answers.md), [common questions](../behavioral/common-questions.md).

### 8. Hiring manager round `[0-2]` `[2-4]` `[4-5]`

**What it tests:** fit with the team's real problems, motivation, how you would work day to day, level calibration.

**How to prepare:**
- Research the product. Use it if you can. Note two or three things you would test first.
- Think about what this team probably struggles with, based on the job ad (for example "improve release confidence" usually means slow or flaky tests, or late testing).
- Prepare a "first 90 days" outline: learn the product and risks, understand the pipeline and pain points, deliver one quick win, then propose bigger changes.
- Prepare your questions (below). This round is as much you choosing them.

## Questions to ask

Ask two or three per interviewer, matched to their role. These questions also tell you a lot about how the team really treats quality.

**About quality and testing**
- What happens when the test suite goes red on the main branch?
- Who writes tests here: developers, QA, or both? Who decides?
- How are flaky tests handled?
- Who decides whether a release goes out, and what information do they use?
- How long does it take from merging a change to it being in production?
- What was the last bug that reached customers, and what changed afterwards?

**About the role**
- What would make someone successful in this role after six months?
- What is the biggest testing problem the team has right now?
- How is the QA/SDET role different here from a developer role? How do they work together?
- What does the career path look like for SDETs here?

**About the team**
- How many developers per QA or SDET?
- How do testers take part in planning and design?
- How is on-call or release support handled for QA, if at all?

**Avoid** asking about things easily found on the website, and save salary and benefits questions for the recruiter.

## After each round

- Write a debrief within an hour ([application-tracker.md](application-tracker.md#interview-debrief-log)).
- If you blanked on something, find it in this repo and practise it before the next round.
- A short thank-you message is optional and should be specific if you send one.
