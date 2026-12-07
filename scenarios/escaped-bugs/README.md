# Escaped bugs

> Twelve bugs that reached production, written as practice cases: find how testing could have caught each one, then write the postmortem. Targets all levels, with the most weight on `[2-4]` and `[4-5]`.

## What an escaped bug is

An **escaped bug** (also called an escaped defect) is a bug that got past every check you had and was found in production, usually by a user, a support ticket or an alert. It is not a mark against one person. It is evidence that the test strategy has a gap: a missing test, a test at the wrong level, a test environment that does not look like production, or a process step that was skipped.

Interviewers love these because they show how you think after something goes wrong:

- Can you work out what really happened, not just what users saw?
- Can you say *why* the existing tests did not catch it, without blaming anyone?
- Can you name the test that would have caught it, at the cheapest level that works?
- Can you turn it into action items that stop the whole class of bug, not just this one?

## How interviewers use these

You will hear prompts like:

- "Tell me about a bug that escaped to production. What did you change afterwards?"
- "Here is a bug report from production. Walk me through how you would investigate it."
- "Your team double-charged customers last week. How would testing have caught it?"
- "Write the action items for this incident."

For the first one, use a real story from your own work if you have one (see [`../../behavioral/`](../../behavioral/)). These scenarios give you the vocabulary and the shape of a good answer, so your real story comes out structured.

## How to practise

1. Open one scenario. Read only **The bug report** section.
2. Start a **10-minute timer**.
3. Answer out loud, as if the interviewer is listening:
   - What would you check first, and why?
   - What is your best guess at the root cause?
   - Why did the existing tests not catch it?
   - Which test would have caught it, and at which level (unit, API, UI, contract, load)?
   - What are your top three action items?
4. Use the questions under **Before you open the answers** as prompts if you get stuck.
5. Only then open the collapsed sections and compare. Note what you missed, not what you got right.
6. Once a week, write a full postmortem for one scenario using [TEMPLATE.md](TEMPLATE.md) without looking at the answer, then compare.

## The scenarios

| # | Scenario | What went wrong (one line) | Main level |
|---|---|---|---|
| 01 | [Double charge on retry](01-double-charge-on-retry.md) | A client retry after a timeout charged cards twice because the payment call had no idempotency key | `[2-4]` |
| 02 | [Timezone bug in the daily report](02-timezone-bug-daily-report.md) | A daily sales report used the server's UTC day, so orders landed on the wrong day and totals broke around DST | `[2-4]` |
| 03 | [Checkout broken on Safari only](03-safari-only-checkout-failure.md) | A date-parsing difference made the "Place order" button do nothing on Safari | `[0-2]` |
| 04 | [Cache served another user's data](04-cache-serves-another-users-data.md) | A CDN cached a personalised account API response and served it to other users | `[4-5]` |
| 05 | [Rounding error in currency](05-currency-rounding-error.md) | Floating-point maths and per-line rounding made invoice totals one cent off the payment | `[2-4]` |
| 06 | [Feature flag left on for all users](06-feature-flag-left-on-for-everyone.md) | Staging flag settings were copied to production and switched a half-built feature on for every user | `[2-4]` |
| 07 | [Migration dropped a column an old app used](07-migration-dropped-column-old-app.md) | A database migration removed a column that older mobile app versions still read | `[4-5]` |
| 08 | [Quarantined flaky test hid a real bug](08-quarantined-flaky-test-hid-real-bug.md) | A test was skipped as "flaky" for weeks; the failure was a real intermittent bug | `[2-4]` |
| 09 | [Email links pointing to staging](09-email-links-point-to-staging.md) | Password-reset emails linked to the staging site because of a config fallback | `[0-2]` |
| 10 | [Screen-reader regression](10-screen-reader-accessibility-regression.md) | A redesigned button lost its accessible name and screen-reader users could not check out | `[0-2]` |
| 11 | [Race condition on inventory](11-inventory-race-condition.md) | Two buyers bought the last item at the same time; stock went negative | `[4-5]` |
| 12 | [Month-end batch timeout](12-month-end-batch-timeout.md) | Invoice generation timed out only on the last day of the month, when data volume peaked | `[4-5]` |

## Files in this folder

- [TEMPLATE.md](TEMPLATE.md): blameless postmortem template. Every scenario's postmortem follows it.
- The 12 scenario files above. Each has the same sections: bug report, prompt questions, then collapsed investigation, root cause, why tests missed it, the test that would have caught it, a full postmortem and what interviewers listen for.

Back to the [scenarios overview](../README.md).

## Common threads across all twelve

Once you have done a few, you will notice the same causes repeat:

- **The test environment did not look like production**: different browser, timezone, data volume, cache layer or config.
- **Tests checked the happy path once**: no retry, no concurrency, no second user, no old client version.
- **The signal existed but was ignored**: a quarantined test, a warning in logs, an alert nobody owned.
- **The cheapest catching test was at a lower level than people expected**: a unit test for rounding, an API test for cache headers, a contract test for the old app.

Say these patterns out loud in an interview. They show you think about classes of bugs, not single bugs.
