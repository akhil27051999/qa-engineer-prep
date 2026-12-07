# Postmortem template (blameless)

> A fill-in template for writing up an escaped bug or incident without blaming people. Useful at every level; writing one well is a `[4-5]` signal.

Copy everything below the line into a new file and fill it in. Delete the hint text in *italics* as you go.

## Blameless writing rules

- **Describe systems, not people.** "The deploy pipeline allowed a migration without a compatibility check", not "the backend dev forgot".
- **Use roles, not names.** "On-call engineer", "QA engineer", "release manager".
- **Assume good intent.** People made reasonable choices with the information they had. Ask what made the wrong choice look right at the time.
- **Facts first, then interpretation.** Timeline entries are things that happened, with times. Opinions go in "What went poorly".
- **Every action item has an owner role and a priority.** An action with no owner is a wish.
- **Fix the class, not the instance.** At least one action item should stop the same *kind* of bug, not only this one.

---

# Postmortem: *short title, for example "Customers charged twice on payment retry"*

**Date of incident:** *YYYY-MM-DD*  
**Status:** *Draft / In review / Final*  
**Severity:** *SEV1 (major outage or money/data loss) / SEV2 (major feature broken for some users) / SEV3 (minor, workaround exists)*  
**Author role:** *for example QA engineer*

## Summary

*Two to four sentences. What broke, for whom, for how long, and what fixed it. A busy reader should be able to stop here.*

## User impact

*Who was affected and how. Use numbers: how many users, orders, requests, how much money, which platforms. Say what users saw. Say if any data was lost or exposed.*

## Detection

*How did we find out? Alert, support ticket, user post, internal tester? How long after the bug went live? Should an automated check have found it sooner?*

## Timeline

*All times in UTC. Include when the bug was introduced, deployed, detected, mitigated and fixed.*

| Time (UTC) | Event |
|---|---|
| *YYYY-MM-DD HH:MM* | *Change merged* |
| *YYYY-MM-DD HH:MM* | *Change deployed to production* |
| *YYYY-MM-DD HH:MM* | *First user report / alert* |
| *YYYY-MM-DD HH:MM* | *Incident declared* |
| *YYYY-MM-DD HH:MM* | *Mitigation applied (rollback, flag off)* |
| *YYYY-MM-DD HH:MM* | *Permanent fix deployed* |

## Root cause

*The technical cause, explained so a new team member understands it. Go past the first "why": ask "why" until you reach something you can change in a system or process.*

## Why testing missed it

*Be specific. Which tests existed? Why did they pass? Was the gap in test design (case never written), test level (written at the wrong layer), environment (test env differed from prod), data (not realistic) or process (test skipped, ignored, quarantined)?*

## What went well

- *Things that limited the damage: fast rollback, a good alert, a clear runbook.*

## What went poorly

- *Things that made it worse or slower: no alert, confusing logs, no owner.*

## Where we got lucky

- *Optional. Things that could have made it much worse but did not.*

## Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | *Add an API test that ...* | Test gap | *QA engineer* | P1 |
| 2 | *Require ... in the pull request checklist* | Process | *Engineering manager* | P2 |
| 3 | *Add a lint rule / CI check / alert for ...* | Tooling | *Platform engineer* | P2 |

*Type is one of: **test gap** (a test that should exist), **process** (a step people follow), **tooling** (automation, monitoring, CI checks). Priority: **P1** do this sprint, **P2** this quarter, **P3** nice to have.*

## Lessons for the wider team

*One or two sentences other teams can reuse.*
