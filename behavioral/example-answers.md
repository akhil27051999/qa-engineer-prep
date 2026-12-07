# Example answers: weak vs strong

> Five behavioral questions, each with a weak answer, a strong answer and why the strong one wins. All companies, people and numbers are fictional. Levels `[0-2]` to `[4-5]`.

These are here to show the **pattern**, not to be memorised. An interviewer who hears a story that sounds rehearsed from the internet will dig until it breaks. Use your own stories in the same shape.

Fictional companies used below: **ShopLite** (online shop), **PayNimbus** (payments startup), **TripCart** (travel booking app).

---

## 1. `[0-2]` "Tell me about a bug you found that others missed."

### Weak answer

> "At ShopLite I found a lot of bugs. One time there was a bug in the checkout where the total was wrong. I reported it and the developers fixed it. Everyone was happy because it would have been a big problem for customers. I'm very detail-oriented, so I often find bugs others miss."

**Why it is weak:** no detail on *how* it was found, nothing on why others missed it, no impact, ends on a self-description instead of evidence. The interviewer learns nothing about how you think.

### Strong answer

> "**Situation:** At ShopLite I was the tester on a sprint that added discount codes to checkout. The developer's unit tests and our regression suite all passed.
>
> **Task:** I was asked to do the feature testing before release.
>
> **Action:** The spec said one code per order, so I looked at the edges of that rule. I applied a code, then opened the cart in a second tab and applied a different code there. Both tabs showed one code each, but when I paid from the first tab, the order had both discounts applied. I repeated it three times to be sure, then checked the network tab and saw the server accepted the second code without checking for an existing one. I filed the bug with a short screen recording, the two request bodies, and a one-line note on impact: any customer could stack every public code.
>
> **Result:** The developer reproduced it in minutes from the recording and fixed the server-side check before the release. I added an API test that applies two codes to the same cart and expects a 409 response, so it cannot come back silently.
>
> **Learning:** I now always test rules like 'only one' with two sessions at once, because the UI often enforces a rule the server does not."

**Why it is strong:** specific technique (two sessions), evidence (network tab, request bodies), clear impact, a lasting guard (API test) and a reusable lesson. About 90 seconds spoken.

---

## 2. `[2-4]` "Tell me about a flaky test suite you fixed."

### Weak answer

> "Our Selenium tests at TripCart were really flaky. I added retries and increased the waits, and after that they passed most of the time. I also told the developers to stop changing the IDs. Now the suite is much more stable."

**Why it is weak:** retries and longer waits hide problems; they do not fix them. Blaming developers for changing IDs suggests poor locator choices. No measurement before or after. A senior interviewer will mark this as a red flag.

### Strong answer

> "**Situation:** At TripCart our UI suite had around 250 tests and failed on most nightly runs. Developers had stopped looking at failures, so two real bugs slipped through in one month.
>
> **Task:** I owned the suite, and I set myself the goal that a red run should mean a real problem again.
>
> **Action:** First I measured instead of guessing. For two weeks I tagged every failure in a spreadsheet with its cause. Three groups covered nearly all of them. The biggest was tests sharing the same test user, so parallel runs changed each other's bookings. I gave each test its own user, created through the API in a fixture. The second was fixed sleeps before clicking; I replaced them with waits for a specific element state. The third was real: a date-picker that sometimes rendered late, which turned out to be a product bug that also hit real users on slow phones. For anything I could not fix that week, I moved the test to a quarantine tag with an owner and a date, so the main run stayed trustworthy.
>
> **Result:** Within about a month, the nightly run was green most nights, and when it went red it was nearly always a real bug. Developers started fixing failures the same morning. We also kept the quarantine list under ten tests with a weekly review.
>
> **Learning:** Measure before fixing, and treat flakiness as information. One of the 'flaky' tests was the only thing catching a real user problem."

**Why it is strong:** measurement first, root causes named, a real bug found through the flakiness, a policy to keep it fixed, and honest approximate numbers rather than invented percentages.

---

## 3. `[2-4]` "Tell me about a time you pushed back on a release."

### Weak answer

> "At PayNimbus the product manager wanted to release even though I had found bugs. I said no and refused to sign off. We argued, but in the end they delayed the release by a week. It was the right call because quality is my responsibility."

**Why it is weak:** QA as gatekeeper, conflict without evidence, no options offered, and "quality is my responsibility" suggests nobody else owns it. Interviewers worry this person will slow every release.

### Strong answer

> "**Situation:** At PayNimbus we were releasing a new refund flow on a Thursday. On Wednesday afternoon I found that refunding a partially refunded payment a second time could refund more than the original amount, if two requests arrived close together.
>
> **Task:** It was not my decision whether to ship, but it was my job to make sure the people deciding understood the risk.
>
> **Action:** I wrote a short note for the PM and the engineering lead: what happens, how I reproduced it with two parallel API calls, and the impact: money leaving the company, only for support agents using the new flow, a few dozen refunds a day. I offered three options: delay the release a day for a server-side lock; ship with the new flow behind a feature flag turned off; or ship and limit refunds to one per payment per minute as a stop-gap. I also said what I had not tested yet, so the decision was made with the full picture.
>
> **Result:** The PM chose to ship with the flag off. The lock was added the next day, I verified it with the same parallel test, and the flag was turned on Friday. The release date held, and we added the parallel refund test to the API suite.
>
> **Learning:** Pushing back works better as 'here are your options' than 'no'. Since then I always bring at least two ways to ship safely."

**Why it is strong:** clear risk in business terms, evidence, options, respect for who decides, a result where the release still went out, and a guard added.

---

## 4. `[2-4]` "Tell me about a time you disagreed with a product manager about severity."

### Weak answer

> "I raised a bug as critical and the PM said it was low. I knew it was critical, so I escalated it to my manager and the director. Eventually they agreed with me and it was fixed."

**Why it is weak:** escalation as the first move, no evidence shown, no sign of listening to the PM's view. "Eventually they agreed with me" sounds like winning, not solving.

### Strong answer

> "**Situation:** At ShopLite I found that the order confirmation email showed the wrong delivery date for customers in one time zone; it could be a day early. The PM rated it low because the date on the website was correct.
>
> **Task:** I thought it was more serious, but I needed to check that belief before arguing for it.
>
> **Action:** I asked support how often customers contacted them about delivery dates. They said 'where is my order' was one of their most common ticket types. I looked at our order data and found the affected time zone was a meaningful share of orders. I took that to the PM with a simple framing: 'This is low severity technically, but it may be driving support tickets.' I also said I could be wrong about the link to tickets. The PM agreed it was worth a quick check, support tagged related tickets for a week, and the pattern was there.
>
> **Result:** The PM moved it into the next sprint rather than the backlog. It was not treated as an emergency, which was fair. After the fix, support saw fewer of those tickets.
>
> **Learning:** Severity arguments are won with user and business impact, not with the word 'critical'. And I was half wrong: the technical severity really was low. Priority was the part that needed to change."

**Why it is strong:** brings data, admits uncertainty, separates severity from priority correctly, respects the PM, and accepts a middle outcome.

---

## 5. `[4-5]` "Tell me about a time you got developers to take more ownership of testing."

### Weak answer

> "At TripCart, developers didn't write tests, so I made a rule that every pull request needed tests or QA would reject it. Some developers complained, but I held firm and test coverage went up."

**Why it is weak:** a rule enforced by QA without buy-in, conflict framed as strength, and coverage as the only measure (easy to game with shallow tests).

### Strong answer

> "**Situation:** At TripCart I joined as the first senior SDET for three product teams. Developers wrote some unit tests but almost no API or integration tests, so every release waited on QA running the end-to-end suite, and QA was the bottleneck.
>
> **Task:** My goal was not more tests written by QA. It was developers catching their own integration bugs before merge.
>
> **Action:** I started by asking developers why they did not write API tests. The answers were practical: no examples, slow setup, and nobody knew where tests should live. So I fixed those first. I added fixtures that created a test user and booking in one line, wrote five example tests next to the service code, and got the local run under a minute. Then I paired with one developer from each team for an hour on a real ticket. I asked the team leads to add 'API test for new endpoints' to their definition of done; they agreed because the cost had dropped. I deliberately stopped writing those tests myself, so the habit would not depend on me.
>
> **Result:** Over the next quarter most new endpoints arrived with API tests in the same pull request, and a couple of integration bugs were caught by developers before review. The end-to-end suite stayed for critical flows only, and release waits got shorter.
>
> **Learning:** Developers usually do not resist testing; they resist friction. Remove the friction, then agree the rule with the people who own the work."

**Why it is strong:** starts by understanding the resistance, lowers cost before asking for behaviour change, uses team leads rather than QA authority, steps back on purpose, and measures behaviour, not just coverage.

---

## Patterns to copy

| Weak answers tend to... | Strong answers... |
|---|---|
| Describe the team | Describe what *I* did |
| End on the action | End on a result and a lesson |
| Use opinions ("it was critical") | Use evidence (repro, data, impact) |
| Treat QA as a gate | Treat QA as the source of information and options |
| Claim precise numbers with no source | Give honest, approximate numbers you can explain |
| Add retries, waits or rules | Find causes and remove friction |
| Have a perfect ending | Admit what was partly wrong or partly worked |

Next: [common-questions.md](common-questions.md).
