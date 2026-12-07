# 02 Timezone bug in the daily sales report

> A daily report job moved to servers that run in UTC, and evening orders started landing on the wrong day. Covers timezone and DST boundary testing, hidden environment dependencies and data checks. Targets `[2-4]` most.

## The bug report

ShopLite sells only in the United States and its business day is defined in US Eastern time (`America/New_York`). Every night a job called `daily-sales-report` totals the previous day's orders and emails finance.

- **2026-04-08**: the platform team moves several background jobs, including `daily-sales-report`, from old virtual machines to a new container platform. No code changes in the report job.
- **2026-04-14**: a finance analyst compares the report with the payment provider's settlement file and files a ticket:
  > "The report for Monday 13 April says $38,410.20. Settlement says $52,962.85. Tuesday's report is too high. This has been off every day since about last Wednesday."
- Spot checks show the missing money is always the same orders: those placed between **20:00 and 23:59 Eastern** appear in the *next* day's report. The weekly total is almost right; daily totals are wrong.
- Finance had already used the wrong daily numbers in one marketing review.

## Before you open the answers: how would testing have caught this?

1. What changed on 2026-04-08 if the code did not change?
2. Which timezone is the code really using when it decides "what day is this order"? How would you find out?
3. Which exact timestamps would you put in test data to prove the day boundary is right?
4. What extra boundary appears twice a year, and what are the 2026 dates?
5. How do you make a test fail when it runs on a machine with a different timezone?

<details><summary>Investigation</summary>

1. **Pick one order that moved.** An order created at `2026-04-14T01:15:00Z` was in Tuesday's report. In Eastern Daylight Time (UTC−4) that is **Monday 13 April, 21:15**. So the report is putting it in the UTC day.
2. **Check the shift size.** All moved orders are between 20:00 and 23:59 local, which is exactly the four hours where the UTC date is one ahead of the Eastern date during daylight saving time.
3. **Compare environments.** On the old VMs, `date` printed `EDT`. In the new container, `date` prints `UTC`. The container image has no timezone set, and `TZ` is not in the job's environment.
4. **Read the code.** The job grouped orders with `getFullYear()`, `getMonth()` and `getDate()` on JavaScript `Date` objects. Those methods use the **process's local timezone**. On the old servers that happened to be Eastern; in containers it is UTC.

</details>

<details><summary>Root cause</summary>

The report's business rule ("a day is an Eastern-time calendar day") was never written in the code. It was an accident of the server's timezone setting. Moving to UTC containers silently changed the rule.

```ts
// The buggy helper: depends on whatever timezone the process runs in.
function businessDate(createdAt: Date): string {
  const y = createdAt.getFullYear();
  const m = String(createdAt.getMonth() + 1).padStart(2, '0');
  const d = String(createdAt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
```

The fix names the zone explicitly, using an IANA zone name (not a fixed offset like `-05:00`, which would break at every daylight saving change):

```ts
export function businessDate(createdAt: Date, zone = 'America/New_York'): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(createdAt);
}
```

</details>

<details><summary>Why tests missed it</summary>

- **The test data was all midday.** Fixtures used orders at `T12:00:00Z`, which is the same calendar date in UTC and in Eastern time. No test sat near a day boundary.
- **Tests ran in the same hidden timezone as the old servers.** Developer laptops were set to Eastern time. CI runners were UTC, but with midday fixtures it made no difference.
- **No reconciliation check.** Nothing compared the report against an independent source (the payment settlement file).
- **The infra migration was treated as "no code change, no test".** No one re-ran the report against a known day and compared.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. Boundary unit tests with exact instants.** Runs with the Playwright test runner (`npx playwright test`) as a plain unit test; no browser needed.

```ts
import { test, expect } from '@playwright/test';
import { businessDate } from '../src/business-date';

const cases: Array<[string, string, string]> = [
  // [UTC instant, expected Eastern business date, why]
  ['2026-04-14T03:59:59Z', '2026-04-13', 'EDT 23:59:59, last second of Monday'],
  ['2026-04-14T04:00:00Z', '2026-04-14', 'EDT 00:00:00, first second of Tuesday'],
  ['2026-01-15T04:59:59Z', '2026-01-14', 'EST is UTC-5 in winter'],
  ['2026-03-08T06:59:59Z', '2026-03-08', 'DST starts 2026-03-08 at 02:00 EST'],
  ['2026-03-09T03:59:59Z', '2026-03-08', 'Last second of the 23-hour day'],
  ['2026-11-02T04:59:59Z', '2026-11-01', 'Last second of the 25-hour day (DST ended 2026-11-01)'],
];

for (const [instant, expected, why] of cases) {
  test(`${instant} is business date ${expected} (${why})`, () => {
    expect(businessDate(new Date(instant))).toBe(expected);
  });
}
```

**2. Run the suite under more than one timezone in CI.** If the code depends on the machine timezone, one of these runs fails:

```bash
TZ=UTC npx playwright test tests/business-date.spec.ts
TZ=America/New_York npx playwright test tests/business-date.spec.ts
TZ=Asia/Kolkata npx playwright test tests/business-date.spec.ts
```

The buggy `getDate()` version passes under `America/New_York` and fails under `UTC` and `Asia/Kolkata`, which is exactly the signal you want.

**3. A daily reconciliation data check.** Compare report totals with the settlement file and alert if they differ by more than a set tolerance (the team picks the tolerance; refunds and timing make an exact match unlikely).

**4. For UI date displays,** Playwright can set `timezoneId` per test and freeze time with `page.clock` (available from Playwright v1.45), so you can check what a user in another zone sees.

</details>

<details><summary>Postmortem</summary>

### Postmortem: Daily sales report assigned evening orders to the next day

**Date of incident:** 2026-04-08 to 2026-04-14  
**Status:** Final  
**Severity:** SEV2 (wrong financial reporting, no customer impact)  
**Author role:** QA engineer, data platform

#### Summary

After `daily-sales-report` moved to UTC containers, it grouped orders by UTC date instead of Eastern date. Orders placed 20:00–23:59 Eastern were reported on the following day for six days. The job was fixed to use `America/New_York` explicitly and the six reports were re-run.

#### User impact

- No customer impact.
- Finance received six wrong daily reports (2026-04-08 to 2026-04-13). The worst day was under-reported by $14,552.65.
- One internal marketing review used wrong daily numbers and was redone.

#### Detection

A finance analyst found it by hand, six days after the migration, while comparing with the settlement file. No automated reconciliation existed.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-04-08 15:00 | `daily-sales-report` moved to the container platform |
| 2026-04-09 00:30 | First report generated in UTC; evening orders shifted |
| 2026-04-14 13:10 | Finance analyst files ticket about mismatch with settlement |
| 2026-04-14 15:40 | QA engineer reproduces with one order at 01:15Z; container timezone found to be UTC |
| 2026-04-14 16:00 | Mitigation: `TZ=America/New_York` set on the job; report re-run for 2026-04-13 |
| 2026-04-16 11:00 | Permanent fix: explicit zone in code; boundary tests and TZ matrix added; six reports re-issued |

#### Root cause

The code used `Date` local-time methods, so "which day" depended on the server's timezone. The old servers were set to Eastern time by chance; the new containers default to UTC. The business rule was never expressed in code.

#### Why testing missed it

- Fixtures used midday timestamps that fall on the same date in every relevant zone.
- Tests never ran under more than one timezone.
- The migration had no before/after comparison of output.
- No reconciliation against an independent source.

#### What went well

- The settlement file gave an independent source of truth, so the gap was provable.
- The fix and the re-run were quick once the cause was known.

#### What went poorly

- Six days to detection.
- The migration checklist did not include "jobs that depend on local time".

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | Add boundary tests at local midnight and both 2026 DST changes (Mar 8, Nov 1) for every date-grouping function | Test gap | QA engineer | P1 |
| 2 | Run date-related tests under `TZ=UTC` and one non-US zone in CI | Tooling | SDET | P1 |
| 3 | Daily automated reconciliation: report total vs settlement, alert on difference above agreed tolerance | Tooling | Data engineer | P1 |
| 4 | Lint rule flagging `getDate()`/`getHours()` in backend code | Tooling | Platform engineer | P2 |
| 5 | Migration checklist: compare job output on old and new platform for one known day before switching | Process | Platform lead | P2 |

#### Lessons for the wider team

If a rule depends on a timezone, name the zone in code and test at the boundaries. Never rely on the server's timezone.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You ask "which timezone defines a day?" and suggest test orders at 23:59 and 00:00 local, not only midday. You know daylight saving changes the offset.
- `[2-4]`: You spot the hidden dependency on the server timezone, write exact boundary instants including the 23-hour and 25-hour days, and run the tests under several `TZ` values. You add a reconciliation check against an independent source.
- `[4-5]`: You treat "infra change with no code change" as a risk that needs output comparison, push for a team-wide rule (store UTC, convert at the edge with an IANA zone), and add lint and monitoring so the next date bug is caught by tooling, not by finance.

</details>
