# Scenarios

> Practice for the two open-ended prompts in almost every QA interview: "How would you test X?" and "Tell me about a bug that escaped." Covers all levels, `[0-2]` to `[4-5]`.

This folder has two parts:

- [`test-design/`](test-design/): 15 "how would you test X?" prompts, from a login page to a vending machine.
- [`escaped-bugs/`](escaped-bugs/): 12 production bugs to investigate, plus a blameless [postmortem template](escaped-bugs/TEMPLATE.md).

Every file hides its answers in collapsed `<details>` blocks so you can practise before you look.

## How to practise

1. **Pick one file and read only the prompt** (and, for test design, skim the clarifying questions; for escaped bugs, read the bug report).
2. **Start a 10-minute timer.** That's roughly how long you get in a real interview before the interviewer starts steering.
3. **Answer out loud**, as if someone is listening. Talking is a different skill from thinking. Record yourself on your phone if you can; you'll hear the gaps.
4. **Write down only the headings you covered** (risks, functional, negative, boundaries, and so on).
5. **Open the hidden sections** and compare. Note what you missed, not what you got right. Missed categories (often security, accessibility or data) are the habit to fix.
6. **Repeat the same prompt a week later** without looking. If your structure is now automatic, move on.

Two ways to use a file in a mock interview with a friend: they read the prompt and play a product owner who answers your clarifying questions, or they read the "what interviewers listen for" section and score you against it.

## The general approach to "how would you test X?"

Interviewers care more about **how you structure the answer** than about any single test idea. Use the same order every time, out loud, so they can follow you:

```
 1. Clarify           Who uses it? What must it do? What are the limits? What changed?
        │
 2. Risks             What would hurt most if it broke? (money, data, security, safety, reputation)
        │
 3. Functional        Happy paths for each user type and each main flow
        │
 4. Negative / edge   Invalid input, interruptions, concurrency, odd states
        │             Boundary values with real numbers (min-1, min, max, max+1)
        │
 5. Non-functional    Performance · Security · Accessibility · Usability · Compatibility
        │
 6. Data              What's stored, migrated, reported, reconciled
        │
 7. Automation        Which tests at unit, API and UI level, and why
        │
 8. Priorities        "If I had one day, I'd test these first, because ..."
```

**1. Clarify requirements and users.** Ask 3–6 questions before listing tests. Who are the users (customers, admins, support staff, other services)? What are the rules and limits? Is this new or a change to something that exists? Interviewers often leave the prompt vague on purpose to see whether you ask. If they say "assume whatever you like", say your assumptions out loud.

**2. Risks.** Name the two or three failures that would cost the most, and say you'll test those first. This one sentence moves an answer from junior to senior more than anything else.

**3. Functional.** The main flows for each kind of user. Keep it short; everyone gets this part.

**4. Negative and edge cases.** Invalid and missing input, wrong types, interruptions (network loss, refresh, back button, session timeout), two things happening at once, and states that "can't happen". Use **equivalence partitioning** (group inputs that should behave the same and test one from each group) and **boundary value analysis** (test at, just below and just above every limit). Always say the actual numbers: "max 10 files, so 9, 10 and 11", not "test the limit".

**5. Non-functional.**

| Area | Typical questions |
|---|---|
| Performance | How fast under normal and peak load? What happens when a dependency is slow? |
| Security | Can one user see or change another user's data? Is input escaped? Are limits enforced on the server? |
| Accessibility | Keyboard only? Screen reader? Labels, focus, contrast, time limits (WCAG) |
| Usability | Clear messages, sensible defaults, recoverable mistakes |
| Compatibility | Browsers, devices, OS versions, locales, older app versions |

**6. Data.** What gets stored, and does it match what the user saw? Timezones, money as integer minor units, migrations, reports, exports, deletes.

**7. Automation choice.** Say which tests you'd automate and at which level, using the **test pyramid** idea: many fast unit tests for logic, a solid layer of API tests for business rules and security, a thin layer of UI tests for the critical journeys, and manual exploratory testing for things that are hard to automate or change often. Explain *why* for each.

**8. What you'd test first.** Finish by prioritising. Time is always short; showing you know that is part of the answer.

### Habits that score well

- **Think out loud.** Silence for two minutes then a perfect list scores worse than a visible thought process.
- **Use real numbers** in boundary values.
- **Say "I'd ask"** when the requirement is ambiguous, then give your assumption.
- **Connect to automation** without being asked: "I'd put this at API level because ..."
- **Mention production**: monitoring, alerts, feature flags, rollback. Testing doesn't stop at release.
- **Stop and check in** after a few minutes: "Do you want me to go deeper on security, or move to automation?"

## The approach to "tell me about a bug that escaped"

Use the [escaped-bugs README](escaped-bugs/README.md) for the full method. In short: what users saw, how it was detected, how you found the root cause, **why testing missed it** (without blaming people), the test that would have caught it, and the action items that stop the whole class of bug.

## Index

### Test design: "How would you test X?"

| # | File | Topic | Main levels |
|---|---|---|---|
| 01 | [Login page with MFA](test-design/01-login-with-mfa.md) | TOTP codes, lockout, remember device, enumeration | `[0-2]` `[2-4]` |
| 02 | [E-commerce checkout and payment](test-design/02-checkout-and-payment.md) | Totals, declines, double charge, payment provider stubs | `[2-4]` |
| 03 | [File upload](test-design/03-file-upload.md) | Byte-exact size limits, content type, malicious files, access control | `[0-2]` `[2-4]` |
| 04 | [Search with filters and pagination](test-design/04-search-filters-pagination.md) | Page boundaries, duplicates across pages, seeded catalogue | `[0-2]` `[2-4]` |
| 05 | [Password reset flow](test-design/05-password-reset.md) | Token rules, Host header, enumeration, mail catcher | `[0-2]` `[2-4]` |
| 06 | [REST API for creating orders](test-design/06-orders-rest-api.md) | Validation, auth matrix, idempotency, contracts | `[2-4]` |
| 07 | [Shopping cart with coupons and price rules](test-design/07-cart-coupons-price-rules.md) | Decision tables, rounding, rule order, coupon abuse | `[0-2]` `[2-4]` |
| 08 | [Chat / messaging](test-design/08-chat-messaging.md) | Real time, offline queue, ordering, two browser contexts | `[2-4]` `[4-5]` |
| 09 | [Mobile banking money transfer](test-design/09-mobile-banking-transfer.md) | Limits, interruptions, locale decimals, Appium vs API | `[2-4]` `[4-5]` |
| 10 | [Notification / email system](test-design/10-notification-email-system.md) | Triggers, duplicates, preferences, quiet hours, email links | `[2-4]` |
| 11 | [Booking calendar across timezones](test-design/11-booking-calendar-timezones.md) | DST 2026 dates, missing and repeated hours, `timezoneId` | `[2-4]` |
| 12 | [Recommendation / AI chatbot](test-design/12-ai-chatbot-recommendations.md) | Evaluation sets, property checks, prompt injection | `[2-4]` `[4-5]` |
| 13 | [Feature-flagged pricing page rollout](test-design/13-feature-flagged-pricing-page.md) | Sticky bucketing, kill switch, both variants in CI | `[2-4]` `[4-5]` |
| 14 | [Data export to CSV](test-design/14-csv-export.md) | Quoting, formula injection, encoding, large exports | `[0-2]` `[2-4]` |
| 15 | [Vending machine (and elevator)](test-design/15-vending-machine.md) | Puzzle prompt: users, states, safety, structure | `[0-2]` |

Each test-design file has: the prompt as an interviewer says it, clarifying questions, then hidden sections for the risk map, grouped test ideas, automation levels, 5–8 written test cases, a Playwright TypeScript snippet and what interviewers listen for at each level.

### Escaped bugs: "How would testing have caught this?"

| # | File | What went wrong | Main level |
|---|---|---|---|
| — | [README](escaped-bugs/README.md) | How to practise escaped-bug questions | all |
| — | [TEMPLATE](escaped-bugs/TEMPLATE.md) | Blameless postmortem template | all |
| 01 | [Double charge on retry](escaped-bugs/01-double-charge-on-retry.md) | Client retry after timeout, no idempotency key | `[2-4]` |
| 02 | [Timezone bug in daily report](escaped-bugs/02-timezone-bug-daily-report.md) | UTC day vs local day, DST | `[2-4]` |
| 03 | [Checkout broken on Safari only](escaped-bugs/03-safari-only-checkout-failure.md) | Browser-specific date parsing | `[0-2]` |
| 04 | [Cache served another user's data](escaped-bugs/04-cache-serves-another-users-data.md) | Personalised response cached by a CDN | `[4-5]` |
| 05 | [Rounding error in currency](escaped-bugs/05-currency-rounding-error.md) | Floating point and per-line rounding | `[2-4]` |
| 06 | [Feature flag left on for all users](escaped-bugs/06-feature-flag-left-on-for-everyone.md) | Staging flag config reached production | `[2-4]` |
| 07 | [Migration dropped a column an old app used](escaped-bugs/07-migration-dropped-column-old-app.md) | Old mobile versions still read the column | `[4-5]` |
| 08 | [Quarantined flaky test hid a real bug](escaped-bugs/08-quarantined-flaky-test-hid-real-bug.md) | "Flaky" was a real intermittent bug | `[2-4]` |
| 09 | [Email links pointing to staging](escaped-bugs/09-email-links-point-to-staging.md) | Config fallback in email templates | `[0-2]` |
| 10 | [Screen-reader accessibility regression](escaped-bugs/10-screen-reader-accessibility-regression.md) | Button lost its accessible name | `[0-2]` |
| 11 | [Race condition on inventory update](escaped-bugs/11-inventory-race-condition.md) | Two buyers, last item, stock below zero | `[4-5]` |
| 12 | [Month-end batch timeout](escaped-bugs/12-month-end-batch-timeout.md) | Only fails at month-end data volume | `[4-5]` |

## Suggested order

- **Preparing for `[0-2]` roles:** test-design 15, 01, 03, 04, 07, 14, then escaped bugs 03, 09, 10.
- **Preparing for `[2-4]` roles:** test-design 02, 05, 06, 08, 10, 11, then escaped bugs 01, 02, 05, 06, 08.
- **Preparing for `[4-5]` roles:** test-design 09, 12, 13, then escaped bugs 04, 07, 11, 12, and write one full postmortem from [the template](escaped-bugs/TEMPLATE.md) without looking at the answer.

A note on the code: the Playwright snippets target made-up apps (ShopLite and friends), so they show the shape of a real test rather than something you can run against a public site. To run Playwright for real, use the practice targets listed in [CONTRIBUTING.md](../CONTRIBUTING.md#practice-targets) and the labs in the domain folders.
