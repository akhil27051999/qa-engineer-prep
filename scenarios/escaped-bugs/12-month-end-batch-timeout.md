# 12 Load-related timeout only on the month-end batch

> A monthly invoice batch that had been getting slower for months finally hit its timeout after the busiest month of the year, and slowed down checkout for everyone while it ran. Covers performance testing with production-like data volume, N+1 queries, batch jobs and trend monitoring. Targets `[4-5]` most.

## The bug report

ShopLite has a business plan: companies order all month and get one invoice at month end. A job called `invoice-batch` runs at **22:00 UTC on the last day of each month**. It shares the main database with `checkout-api`. The job has a **2-hour timeout**.

- **2026-11-30 22:00 UTC**: the November batch starts. November included the Black Friday weekend, so business order lines were about 2.6 times October's.
- **22:10–00:00 UTC**: customers report slow checkout. `checkout-api` p95 latency (the time 95% of requests finish within) rises from about 300 ms to about 9 s. About 7% of requests return `504 Gateway Timeout`.
- **2026-12-01 00:00 UTC**: `invoice-batch` hits its 2-hour timeout and is killed. **5,300 of 8,400** invoices were generated; **3,100** were not.
- **2026-12-01 morning**: business customers ask where their invoices are. Several have finance teams that close their books on the 1st.

The batch's run time history, which nobody was watching: August 31 min, September 38 min, October 52 min.

## Before you open the answers: how would testing have caught this?

1. Why does this only happen once a month, and why this month?
2. What data volume did the test environment have compared with production?
3. How would you spot code whose database work grows with every order line?
4. Why did a background job hurt checkout customers?
5. What signal was already there before November?

<details><summary>Investigation</summary>

1. **Look at the database during the run.** Database CPU at 100% from 22:05. The top query by total time is a small `SELECT` on `order_line_discounts` that runs very fast but is called millions of times.
2. **Count the queries.** For one large business account, the batch runs 1 query for the account, 1 per order, and 1 per order line to fetch discounts. An account with 40,000 lines means about 40,000 queries. This pattern is called an **N+1 query problem**: one query for a list, then one more query for each item.
3. **Find when it started.** The per-line discount query came from an October change: "show discount breakdown per line on invoices". It was tested in staging and was fast.
4. **Check indexes.** `order_line_discounts` has no index on `order_line_id`, so each of those queries scans more of the table as it grows. Work grows faster than the data.
5. **Why checkout suffered.** The batch and checkout share the database. With CPU at 100%, every query waits, including checkout's.
6. **Why it was not seen earlier.** October's run took 52 minutes, under the 2-hour timeout, at night, with lower load. Nothing alerted on a run getting slower.

</details>

<details><summary>Root cause</summary>

- **An N+1 query pattern plus a missing index**, introduced in October, made the batch's database work grow with the number of order lines, and each query got slower as the table grew.
- **Volume peaked in November.** Black Friday pushed business order lines to about 2.6 times October, which pushed the batch past its timeout.
- **The batch ran on the shared primary database** with no limit on how hard it could push it, so a back-office job degraded customer checkout.
- **The batch could not resume.** When killed, it had no record of which invoices were done, so the re-run had to work out what was missing by hand.

The fix: fetch all lines and discounts for an account in one query with a join, add the index on `order_line_discounts(order_line_id)`, run the batch against a read replica with limited concurrency, and checkpoint each finished invoice so a restart continues where it stopped.

</details>

<details><summary>Why tests missed it</summary>

- **Staging data was tiny.** 50 business accounts with about 10 orders each. The October change ran in seconds there. Problems that grow with volume are invisible at that size.
- **Functional tests checked the invoice content, not the cost of producing it.** The discount breakdown was correct.
- **No performance test for batch jobs.** Load tests covered customer-facing APIs only.
- **The batch only runs once a month,** so the October change met production volume only once (31 October) before the November run.
- **Run time was logged but not monitored.** The slowdown trend (31, 38, 52 minutes) was in the logs, with no dashboard or alert.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. Query-count test: work must not grow with each line.** Cheap, runs in CI, catches N+1 regardless of data size. Uses the scenario app's test database helper, which counts queries.

```ts
import { test, expect } from '@playwright/test';
import { buildInvoice } from '../src/invoice-batch';
import { testDb, seedBusinessAccount } from './support/db'; // scenario app's test helpers

for (const orderLines of [10, 1_000]) {
  test(`invoice for ${orderLines} order lines uses a fixed number of queries`, async () => {
    const accountId = await seedBusinessAccount({ month: '2026-11', orderLines });
    testDb.resetQueryCount();
    await buildInvoice(testDb, accountId, '2026-11');
    expect(testDb.queryCount()).toBeLessThanOrEqual(5);
  });
}
```

With the N+1 code, the 1,000-line case runs over 1,000 queries and fails. After the fix, both cases use the same small number.

**2. Performance rehearsal with production-like volume.** In a dedicated performance environment (never production, never a public site), generate data larger than the biggest month so far, then run the real batch and record duration and database CPU. PostgreSQL example:

```sql
-- Performance environment only: 2 million synthetic order lines for November 2026.
INSERT INTO order_lines (order_id, sku, qty, unit_minor, created_at)
SELECT (random() * 199999)::int + 1,
       'SKU-' || (random() * 4999)::int,
       1 + (random() * 4)::int,
       100 + (random() * 9900)::int,
       timestamptz '2026-11-01 00:00:00+00' + random() * interval '30 days'
FROM generate_series(1, 2000000);
```

Pass criteria are agreed in advance, for example "finishes in under half the timeout at 1.5 times the largest month so far". The team picks the numbers; the point is that they are written down before the test runs.

**3. Query plan check for new queries.** For each new query on a large table, run `EXPLAIN` in the performance environment and check it uses an index instead of a sequential scan.

**4. Combined-load test.** Run the batch while a load test drives normal checkout traffic, and assert checkout p95 stays within its target. That is the test for "back-office job hurts customers".

**5. Trend alert.** Alert when the batch run time passes 50% of its timeout, or grows by more than an agreed amount month over month.

</details>

<details><summary>Postmortem</summary>

### Postmortem: Month-end invoice batch timed out and slowed checkout

**Date of incident:** 2026-11-30 to 2026-12-02  
**Status:** Final  
**Severity:** SEV2 (degraded checkout for all users; late invoices for business customers)  
**Author role:** QA lead, billing and performance

#### Summary

An October change added a per-line discount query to the monthly invoice batch, creating an N+1 query pattern on an unindexed table. November's peak volume pushed the batch past its 2-hour timeout, leaving 3,100 invoices ungenerated, and its database load slowed checkout for 1 hour 50 minutes. The query was rewritten, the index added, the batch moved to a read replica with checkpoints, and batch performance tests added.

#### User impact

- Checkout p95 latency rose from about 300 ms to about 9 s between 22:10 and 00:00 UTC; about 7% of requests returned 504.
- 3,100 of 8,400 business customers received their November invoice a day late.
- No wrong invoices; no data loss.

#### Detection

Customer-facing latency alert fired at 22:14 UTC. The batch timeout itself was noticed only the next morning when customers asked about invoices.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-10-14 | Per-line discount breakdown released; tested in staging with small data |
| 2026-10-31 22:00 | October batch runs in 52 minutes (up from 38) |
| 2026-11-30 22:00 | November batch starts |
| 2026-11-30 22:14 | Checkout latency alert; on-call sees database CPU at 100% |
| 2026-11-30 22:40 | Batch identified as the load source; on-call lets it run to finish invoices |
| 2026-12-01 00:00 | Batch killed by its 2-hour timeout; checkout recovers |
| 2026-12-01 09:30 | Business customers ask about missing invoices |
| 2026-12-01 18:00 | Query fix and index deployed |
| 2026-12-02 06:00 | Remaining 3,100 invoices generated (run took 11 minutes) |

#### Root cause

An N+1 query pattern on an unindexed table made batch work grow with order lines. Peak volume pushed it past the timeout, and running on the shared primary database let it slow checkout.

#### Why testing missed it

- Staging data was far smaller than production.
- No performance test covered batch jobs or batch + checkout together.
- No query-count or query-plan check for new code.
- Batch run time was logged but not trended or alerted.

#### What went well

- The latency alert fired within 14 minutes.
- Once fixed, the full re-run took 11 minutes.

#### What went poorly

- The decision to let the batch keep running extended checkout impact; there was no documented way to pause it safely.
- The batch could not resume, so missing invoices had to be identified by hand.
- The slowdown trend was visible for three months without anyone looking.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | Query-count tests for invoice generation at 10 and 1,000 lines | Test gap | SDET | P1 |
| 2 | Monthly performance rehearsal of the batch with data above the largest month, a week before month end | Test gap | Performance engineer | P1 |
| 3 | Combined test: batch running during normal checkout load, assert checkout p95 target | Test gap | Performance engineer | P2 |
| 4 | Batch on read replica, with concurrency limit and per-invoice checkpoints | Tooling | Backend engineer | P1 |
| 5 | Alert when batch run time passes 50% of its timeout | Tooling | SRE | P1 |
| 6 | Runbook: how to pause and resume the batch safely during an incident | Process | Billing team lead | P2 |
| 7 | Code review checklist: new queries on large tables include an `EXPLAIN` from the performance environment | Process | Backend lead | P2 |

#### Lessons for the wider team

Test with the data volume you will have at your busiest, not the volume you have in staging. Watch trends, not only failures.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You ask how much data staging has compared with production, and notice the job only runs once a month so it is rarely exercised. You suggest testing with large data.
- `[2-4]`: You explain N+1 queries and missing indexes, write a query-count test, and design a performance test with production-like volume and pass criteria agreed in advance.
- `[4-5]`: You connect the batch to customer impact through shared resources, push for isolation (replica, throttling), resumable batches and trend-based alerts, and schedule rehearsals before known peaks. You don't invent target numbers; you say who agrees them and write them down.

</details>
