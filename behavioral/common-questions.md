# Common behavioral and motivation questions

> 36 questions asked in QA and SDET loops, with how to answer each, what to avoid, and which story from your [story bank](story-bank.md) fits. All levels; tags show where each is most common.

Answer out loud before opening each block. Story questions ("tell me about a time...") use [STAR](star-method.md). Opinion questions ("how do you...") use a short structure: **your view, why, an example from your work.**

## Motivation and career

### Q1 `[0-2]` Tell me about yourself.
<details><summary>How to answer</summary>

Present, past, future, in about 90 seconds. **Present:** your current role and the one thing you are strongest at ("I'm a QA engineer on a payments team; most of my work is API and UI automation in Playwright"). **Past:** one or two steps that led here, each with one achievement. **Future:** why this role is the next step. Do not recite your resume line by line. End with something that invites a follow-up you are ready for.

**Avoid:** your life story, hobbies (unless asked), "I'm passionate about quality" with nothing behind it.
</details>

### Q2 `[0-2]` Why QA and not development?
<details><summary>How to answer</summary>

Make it a choice, not a fallback. Say what you enjoy about testing specifically: finding how things break, thinking like a user, seeing the whole system rather than one module, building tools that make a team faster. Give a moment where you realised it ("the first time a test I wrote caught a bug before release, I..."). If you are an SDET, say you *are* doing development, the product is test infrastructure. If you once wanted a dev role, it is fine to say so, as long as you explain what changed your mind.

**Avoid:** "I couldn't get a dev job", "testing is easier", or anything that suggests you will leave for a dev role in six months.

**Follow-up they'll ask:** "Would you move to development if offered?" Honest answer: "I'd want to stay close to quality. An SDET role gives me the engineering work I enjoy plus the testing mindset."
</details>

### Q3 `[0-2]` Why do you want to work here?
<details><summary>How to answer</summary>

Three parts: the product (something specific you used or read), the engineering or quality practice (from their job ad, engineering blog or talks), and the role (why it fits what you want to grow in). One sentence each. Show you did research.

**Avoid:** generic praise, salary, "I've always wanted to work for a big company".
</details>

### Q4 `[0-2]` Why are you leaving your current job?
<details><summary>How to answer</summary>

Forward-looking: what you want more of, not what you hate. "I've built a good automation base for one product; I want to work on test infrastructure at a larger scale." Keep it short and never criticise your current employer.
</details>

### Q5 `[2-4]` Where do you see yourself in a few years?
<details><summary>How to answer</summary>

Pick a direction that fits the role: deeper technical (senior SDET, test architect) or wider (QA lead, quality coach). Tie it to what you will do here. It is fine to say you are still deciding between the two, as long as both fit.
</details>

### Q6 `[0-2]` What do you like most and least about testing?
<details><summary>How to answer</summary>

Most: something specific and real (the moment a hard bug finally reproduces). Least: something real that you handle well ("re-running a flaky suite, which is why I care about fixing flaky tests at the root"). Turn the "least" into evidence of a strength without making it a fake weakness.
</details>

## QA judgment and opinions

### Q7 `[0-2]` How do you know when to stop testing?
<details><summary>How to answer</summary>

You never test everything, so you stop when the remaining risk is acceptable to the people deciding. Name **exit criteria** agreed up front: planned high-risk areas covered, no open blocker or critical bugs, the bug-find rate has dropped, key automated suites green, and the team understands what was not tested. Time and budget are real constraints too, so you make the untested risk visible rather than pretending it is zero. Example: "On our last release we stopped when the money paths were covered and the only open bugs were cosmetic; I listed two low-risk areas we had not covered in the release note."

**Avoid:** "When there are no more bugs" (never true) or "when the deadline comes" with nothing else.
</details>

### Q8 `[0-2]` A developer says "it's not a bug, it's working as designed." What do you do?
<details><summary>How to answer</summary>

First check whether they are right: read the requirement or design again, and ask what behaviour they expected. If the spec really does say that, the question becomes "is the design right for users?" which is a conversation for the PM, not a fight with the developer. Bring evidence: user impact, how a similar feature behaves, support tickets. If the spec is unclear, get the PM to decide and record the decision on the ticket. Either way, the outcome is a decision someone owns, not a bug bouncing between people.

**Follow-up they'll ask:** "And if the PM agrees with the developer?" Then you accept it, note the decision, and move on. You might add it to known issues if users will notice.
</details>

### Q9 `[0-2]` A developer says "it works on my machine."
<details><summary>How to answer</summary>

Treat it as a clue, not an insult. List what differs between the two setups: data, browser, environment config, feature flags, account role, build version, network. Narrow it down with them, ideally sitting together or on a call with screen share. Give a repro that is as small as possible, with a video and logs. Often the bug is real but only appears with specific data, which is itself useful to find.
</details>

### Q10 `[2-4]` What do you do when you have far more to test than time allows?
<details><summary>How to answer</summary>

Prioritise by risk: what changed, what touches money or data, what most users use, where bugs were found before. Test those first, deeply. Use automation for wide shallow coverage. Tell the decision-maker early what will not be tested, so the risk is a shared choice. Use a story ([S7](story-bank.md#s7-0-2-prioritising-under-a-deadline)).
</details>

### Q11 `[2-4]` How do you decide what to automate?
<details><summary>How to answer</summary>

Automate tests that run often, are stable, check important behaviour, and are tedious or error-prone to do by hand. Push each check to the lowest level that can catch it (unit, then API, then UI). Do not automate one-off checks, features still changing every sprint, or things that need human judgment (look and feel, exploratory). Add that you revisit the decision as the feature stabilises. Story: [S22](story-bank.md#s22-2-4-a-time-you-chose-not-to-automate).
</details>

### Q12 `[2-4]` Who owns quality on a team?
<details><summary>How to answer</summary>

The whole team. Developers own the quality of their code and its tests; product owns the clarity of requirements and release decisions; QA brings testing expertise, tooling, risk analysis and an independent view. If QA is the only owner, quality becomes a phase at the end and QA becomes a bottleneck. Give an example of how you have helped spread ownership.
</details>

### Q13 `[2-4]` What makes a good bug report?
<details><summary>How to answer</summary>

A clear title that says what is wrong and where, minimal steps to reproduce, expected vs actual, environment and build, evidence (screenshot, video, logs, request and response), severity with a one-line reason, and frequency if it is intermittent. One bug per report. Written so a developer who has never seen the feature can reproduce it without asking you anything.
</details>

### Q14 `[2-4]` How do you handle a flaky test?
<details><summary>How to answer</summary>

Do not just add a retry. Reproduce it (run it many times, in CI-like conditions), read the trace, and classify the cause: test problem (timing, shared data, order dependence), environment problem, or real product race condition. Fix the cause. While fixing, quarantine it with an owner and a deadline so it does not erode trust in the suite. Track flaky rate so it stays visible. Story: [S4](story-bank.md#s4-2-4-a-flaky-suite-you-fixed). Technical detail: [04 troubleshooting](../04-web-ui-automation/troubleshooting.md).
</details>

### Q15 `[4-5]` How do you measure quality?
<details><summary>How to answer</summary>

No single number. Use a small set that drives the right behaviour: escaped defects by severity, time from bug found to fixed, flaky test rate, time to feedback from the pipeline, and how often releases are rolled back. For each, say how it could be gamed (counting tests rewards trivial tests; counting bugs found rewards splitting bugs). Show you pair numbers with judgment. See [12 concepts](../12-test-strategy-leadership/concepts.md).
</details>

### Q16 `[4-5]` How would you set up QA in a team that has none?
<details><summary>How to answer</summary>

Listen first: what breaks, what customers complain about, how releases go. Then quick wins: a smoke suite on the most critical flows in CI, a bug triage habit, a definition of done that includes tests. Then build: a framework the developers can contribute to, risk-based test planning for big features, quality reporting. Say what you would *not* do: start with a huge manual test-case library or try to automate everything at once.
</details>

## Story questions ("Tell me about a time...")

### Q17 `[0-2]` Tell me about a bug you found that others missed.
<details><summary>How to answer</summary>

Story [S1](story-bank.md#s1-0-2-a-bug-you-found-that-others-missed). Focus on how you thought: the heuristic or question that led you there. See the strong example in [example-answers.md](example-answers.md).
</details>

### Q18 `[2-4]` Tell me about a bug that escaped to production.
<details><summary>How to answer</summary>

Story [S2](story-bank.md#s2-2-4-a-production-escape-you-owned). Own your part in the first 30 seconds, then spend most of the time on root cause and the lasting fix. No blame.
</details>

### Q19 `[2-4]` Tell me about a time you pushed back on a release.
<details><summary>How to answer</summary>

Story [S3](story-bank.md#s3-2-4-pushing-back-on-a-release). Show evidence and options, and that someone else made the final call.
</details>

### Q20 `[2-4]` Tell me about a conflict with a developer.
<details><summary>How to answer</summary>

Story [S8](story-bank.md#s8-2-4-working-with-a-difficult-developer). Describe behaviour neutrally, show what you changed in your own approach first, and end with a working relationship.
</details>

### Q21 `[2-4]` Tell me about a time you disagreed with your manager or PM.
<details><summary>How to answer</summary>

Story [S11](story-bank.md#s11-2-4-disagreeing-with-a-pm-about-severity) or similar. Disagree with evidence, commit once the decision is made, and say if you turned out to be partly wrong.
</details>

### Q22 `[0-2]` Tell me about a mistake you made.
<details><summary>How to answer</summary>

Story [S13](story-bank.md#s13-0-2-a-mistake-you-made). A real mistake, told quickly; most of the time on what you did next and what you changed.
</details>

### Q23 `[0-2]` Tell me about a time you had to learn something quickly.
<details><summary>How to answer</summary>

Story [S12](story-bank.md#s12-0-2-learning-something-new-fast). Show your learning method, not just that you learned.
</details>

### Q24 `[2-4]` Tell me about something you automated that saved the team time.
<details><summary>How to answer</summary>

Story [S6](story-bank.md#s6-2-4-automating-a-manual-regression-suite) or [S20](story-bank.md#s20-2-4-speeding-up-feedback-from-tests). Explain how you chose what to automate first and how you know it saved time.
</details>

### Q25 `[2-4]` Tell me about a time you improved a process.
<details><summary>How to answer</summary>

Story [S9](story-bank.md#s9-2-4-improving-a-process). Show you checked the problem was real before fixing it, and how you got others to adopt the change.
</details>

### Q26 `[0-2]` Tell me about a time you got critical feedback.
<details><summary>How to answer</summary>

Story [S15](story-bank.md#s15-0-2-receiving-tough-feedback). Show what you changed, not just that you accepted it.
</details>

### Q27 `[0-2]` Tell me about a time requirements were unclear.
<details><summary>How to answer</summary>

Story [S18](story-bank.md#s18-0-2-testing-with-unclear-or-missing-requirements). Show the questions you asked and how you kept testing while waiting.
</details>

### Q28 `[2-4]` Tell me about a time you worked under heavy pressure.
<details><summary>How to answer</summary>

Story [S23](story-bank.md#s23-2-4-a-production-incident-under-pressure) or [S7](story-bank.md#s7-0-2-prioritising-under-a-deadline). Show calm, prioritising and clear communication, not long hours.
</details>

### Q29 `[4-5]` Tell me about a time you mentored someone.
<details><summary>How to answer</summary>

Story [S10](story-bank.md#s10-4-5-mentoring-someone). Show what *they* can now do, not how much you helped.
</details>

### Q30 `[4-5]` Tell me about a time you influenced people who did not report to you.
<details><summary>How to answer</summary>

Story [S5](story-bank.md#s5-4-5-convincing-developers-to-write-tests) or [S21](story-bank.md#s21-4-5-a-quality-change-across-several-teams). Show you understood their reasons, lowered their cost, and let them own the change.
</details>

### Q31 `[4-5]` Tell me about a technical decision you made that turned out wrong.
<details><summary>How to answer</summary>

Story [S16](story-bank.md#s16-4-5-choosing-a-tool-or-framework) told honestly, or any decision you reversed. Show how you noticed, how quickly you changed course, and what you now check before similar decisions.
</details>

## Self-awareness and working style

### Q32 `[0-2]` What is your biggest weakness?
<details><summary>How to answer</summary>

A real, work-relevant weakness that is not central to the role, plus what you are doing about it with evidence. Example: "I used to write very long bug reports. Developers skimmed them. I now lead with a one-line summary and a video, and put detail below."

**Avoid:** "I'm a perfectionist", "I work too hard", or a weakness that disqualifies you ("I don't like coding" for an SDET role).
</details>

### Q33 `[0-2]` What is your greatest strength as a tester?
<details><summary>How to answer</summary>

One strength, one story that proves it. "I'm good at isolating hard bugs. For example..." A strength without a story is just a claim.
</details>

### Q34 `[0-2]` How do you keep your skills up to date?
<details><summary>How to answer</summary>

Name concrete habits: the tool docs and release notes you read, a side project or framework repo you maintain, a community or meetup, a recent thing you learned and used at work. Specific beats long.
</details>

### Q35 `[2-4]` How do you work with remote or distributed teams?
<details><summary>How to answer</summary>

Write things down (bug reports and decisions readable without a meeting), overlap hours for live debugging, short async status updates, and video for reproductions. Example of a bug resolved across time zones because the report was complete.
</details>

### Q36 `[0-2]` Do you have any questions for us?
<details><summary>How to answer</summary>

Always yes. Ask about how quality works there, not about perks. See the question list in [../job-hunt/interview-loop.md](../job-hunt/interview-loop.md). Good examples: "What happens when the test suite goes red?", "Who decides whether a release goes out?", "What would make someone successful in this role in the first six months?"
</details>

---

## Quick self-check

Before an interview, you should be able to:

- [ ] Answer Q1, Q2 and Q3 in under 90 seconds each, tailored to the company.
- [ ] Map every story question (Q17–Q31) to a story in your [coverage map](story-bank.md#coverage-map).
- [ ] Give Q7, Q8 and Q14 as structured answers with one example each.
- [ ] Have three questions ready for Q36 for each interviewer.
