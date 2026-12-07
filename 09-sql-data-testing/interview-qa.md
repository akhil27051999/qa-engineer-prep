# SQL and data testing: interview questions

> 36 questions with spoken-style answers: SQL you will be asked to write, data validation, test data, transactions, database and ETL testing, NoSQL. Even mix: 12 at `[0-2]`, 12 at `[2-4]`, 12 at `[4-5]`.

Queries refer to the ShopLite schema in [labs.md](labs.md#lab-1-build-the-shoplite-database). Practise writing them by hand before checking the answer.

---

## Core SQL

### Q1 `[0-2]` What is the difference between INNER JOIN and LEFT JOIN?
<details><summary>Answer</summary>

An INNER JOIN returns only rows that match on both sides. A LEFT JOIN returns every row from the left table, and fills the right table's columns with NULL where there's no match.

On ShopLite, customers inner-joined to orders gives 5 rows, and Dana, who has no orders, is missing. A LEFT JOIN gives 6 rows, with Dana's order columns NULL.

As a tester I use LEFT JOIN to find missing data: add `WHERE o.id IS NULL` and you get customers with no orders.

**Follow-up they'll ask:** What happens if you add `WHERE o.status = 'paid'` to the LEFT JOIN? The NULL rows fail that condition, so it behaves like an inner join. Put the condition in the `ON` clause if you want to keep unmatched rows.
</details>

### Q2 `[0-2]` Write a query to find customers who have never placed an order.
<details><summary>Answer</summary>

```sql
SELECT c.email
FROM customers c
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);
```

Or with a LEFT JOIN: `LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL`. Both return `dana@example.com` on the seed. I prefer `NOT EXISTS` because it states the intent and is safe with NULLs.

**Follow-up they'll ask:** Why not `WHERE id NOT IN (SELECT customer_id FROM orders)`? It works only if `customer_id` can never be NULL. If the subquery returns a single NULL, `NOT IN` returns no rows at all.
</details>

### Q3 `[0-2]` What is the difference between WHERE and HAVING?
<details><summary>Answer</summary>

WHERE filters individual rows before grouping. HAVING filters groups after `GROUP BY`, so it can use aggregates like `COUNT(*)`.

For example, "customers with more than one paid order":

```sql
SELECT customer_id, COUNT(*)
FROM orders
WHERE status = 'paid'
GROUP BY customer_id
HAVING COUNT(*) > 1;
```

The WHERE keeps only paid orders, then HAVING keeps customers with more than one. On the seed that's customer 1 with 2.

**Follow-up they'll ask:** How do you find duplicate emails? `SELECT email, COUNT(*) FROM customers GROUP BY email HAVING COUNT(*) > 1`. It's the standard duplicate check.
</details>

### Q4 `[0-2]` How does NULL behave in SQL comparisons?
<details><summary>Answer</summary>

NULL means unknown. Any comparison with it, even `NULL = NULL`, gives unknown, and WHERE keeps only rows where the condition is true. So `WHERE country = NULL` returns nothing. You must write `IS NULL`.

The tricky one: `WHERE country <> 'US'` also drops rows where country is NULL. On the seed it returns 2 customers, not 3.

Other effects:

- `COUNT(column)` skips NULLs, while `COUNT(*)` counts all rows.
- Arithmetic and concatenation with NULL give NULL.
- `COALESCE` replaces NULL with a default.

**Follow-up they'll ask:** Is an empty string NULL? Not in most databases. Oracle is the exception. A column can hold both `''` and NULL, and a check using only `IS NULL` misses the empty strings.
</details>

### Q5 `[0-2]` What is the difference between COUNT(*), COUNT(column) and COUNT(DISTINCT column)?
<details><summary>Answer</summary>

- `COUNT(*)` counts rows.
- `COUNT(column)` counts rows where that column isn't NULL.
- `COUNT(DISTINCT column)` counts distinct non-NULL values.

On ShopLite customers that gives 5, 4 and 3: five customers, four with a country, three different countries.

In a LEFT JOIN this matters a lot. Counting orders per customer with `COUNT(*)` gives Dana 1. `COUNT(o.id)` correctly gives her 0.

**Follow-up they'll ask:** Which do you use to check a key is unique? Compare `COUNT(*)` with `COUNT(DISTINCT key)`. If they differ, there are duplicates.
</details>

### Q6 `[2-4]` Write a query for the total revenue per customer, highest first.
<details><summary>Answer</summary>

```sql
SELECT c.full_name, SUM(oi.qty * oi.unit_price_cents) AS revenue_cents
FROM customers c
JOIN orders o       ON o.customer_id = c.id AND o.status = 'paid'
JOIN order_items oi ON oi.order_id = o.id
GROUP BY c.id, c.full_name
ORDER BY revenue_cents DESC;
```

I filter to paid orders, because cancelled and pending orders aren't revenue, and I group by the id rather than just the name, because names can repeat. Money is kept in integer cents to avoid floating-point rounding.

**Follow-up they'll ask:** How would you include customers with zero revenue? Use LEFT JOINs and `COALESCE(SUM(...), 0)`, and move the status filter into the `ON` clause.
</details>

### Q7 `[2-4]` A query's total is higher than expected after you added a join. What happened?
<details><summary>Answer</summary>

The join changed the grain: one row per order became several. The usual cause is joining a parent to two child tables, like order items and payments. An order with one item and two payments becomes two rows, so the item total doubles. On the ShopLite seed the correct total is 5700, and with payments joined in it becomes 6900.

To diagnose, I compare `COUNT(*)` with `COUNT(DISTINCT o.id)` and group by the key with `HAVING COUNT(*) > 1`.

To fix it, I aggregate each child table separately in a CTE and join one row per order.

**Follow-up they'll ask:** Why not just add DISTINCT? DISTINCT hides the symptom and can also merge genuinely different rows that happen to have equal values. In the lab, `SUM(DISTINCT ...)` gives 4500, which is wrong in a different way.
</details>

### Q8 `[2-4]` What are window functions? Give a testing use.
<details><summary>Answer</summary>

Window functions compute across a set of related rows without collapsing them into one row, using `OVER (PARTITION BY ... ORDER BY ...)`.

Testing uses:

- `ROW_NUMBER()` partitioned by customer and ordered by date desc gives each customer's latest order (`rn = 1`), and `rn > 1` finds duplicates to clean.
- `SUM() OVER (ORDER BY date)` gives running totals for balance checks.
- `LAG()` compares a row to the previous one, for example a status going backwards or gaps in a sequence.

**Follow-up they'll ask:** ROW_NUMBER vs RANK? With ties, ROW_NUMBER still gives unique numbers in an arbitrary order unless you add a tie-breaker. RANK gives tied rows the same rank, so "latest per customer" can return two rows.
</details>

### Q9 `[4-5]` How do you find and remove duplicate rows but keep one?
<details><summary>Answer</summary>

First find them:

```sql
SELECT email, COUNT(*) FROM customers GROUP BY email HAVING COUNT(*) > 1;
```

To keep one, I number the rows per key and delete everything after the first:

```sql
DELETE FROM customers WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY email ORDER BY created_at, id) AS rn
    FROM customers) d
  WHERE rn > 1);
```

I'd run the SELECT first, agree with the team which copy wins (oldest, newest, most complete), make sure child rows are re-pointed or not orphaned, and do it inside a transaction. Then I'd add a unique constraint so it can't happen again.

**Follow-up they'll ask:** As a tester, would you run this in a shared environment? Only test data I own. Otherwise I report the duplicates with the query and let the data owner decide.
</details>

## Validating data after actions

### Q10 `[0-2]` After placing an order through the UI, what would you check in the database?
<details><summary>Answer</summary>

- Exactly one new order row, for the right customer, with the right status.
- One row per line item, with the right quantity, and the unit price copied from the catalogue at order time.
- The total, if stored, equals the sum of the items.
- Timestamps in UTC.
- Any side effects the spec promises, like a stock decrement or an audit row.
- Nothing else changed: counts before and after.

I find the rows by the order id the UI or API returned, not by "the latest order", which could belong to another test.

**Follow-up they'll ask:** What if the order fails? Then I check that nothing was written: no order and no orphan line items. That proves the transaction works.
</details>

### Q11 `[2-4]` The API returned 400, so the test passed. Why might you still check the database?
<details><summary>Answer</summary>

Because a failed request can still leave partial data behind. If the code inserts the order, commits, and only then validates the items, the API returns 400 but an empty order stays in the database. Reports and later logic then trip over it.

So for rejected writes I check that row counts didn't change and that there are no orphans, using a LEFT JOIN from children to parent where the parent is NULL. In the lab, adding one early commit makes exactly this test fail while the API test still passes.

**Follow-up they'll ask:** How do you keep DB checks from making tests brittle? Put the queries in one helper module, check only what the API can't show, and use a read-only DB user.
</details>

### Q12 `[4-5]` When should a test suite query the database directly, and when not?
<details><summary>Answer</summary>

Query directly when the database is the only place the truth is visible:

- Partial writes and orphans.
- Audit or outbox rows.
- Soft-deleted records.
- Derived columns no API returns.
- Migrations and ETL, where the data is the product.

Don't when a read API exposes the same thing. Going through the API tests what users and other services see, and doesn't break when a column is renamed.

Practical rules: use a read-only test account, keep queries in one module owned with the developers, and never query production from tests. In a microservice setup, only the owning service's tests should read its database. Other teams go through its API or contracts.

**Follow-up they'll ask:** What is the risk of too many DB assertions? Tests lock in the schema, so refactors break tests without breaking behaviour, and the team starts to see the suite as friction.
</details>

## Test data management

### Q13 `[0-2]` How do you make sure your tests don't collide on data?
<details><summary>Answer</summary>

Each test creates its own data with unique values, like an email with a run id: `qa+<run-id>-1@example.test`. Assertions use the ids the test created, never table-wide counts. Each test deletes what it created in teardown.

Shared seed data is read-only. If a test needs to change something, it creates its own copy. For parallel runs, uniqueness also covers the worker or pipeline.

**Follow-up they'll ask:** What if a test crashes before cleanup? Teardown in a fixture still runs on failure. Anything left over is caught by a nightly sweep that deletes prefixed test data older than a day.
</details>

### Q14 `[2-4]` What is data masking and what makes it good?
<details><summary>Answer</summary>

Masking replaces personal data in a copy of production, like names, emails, phones and addresses, so the data can be used for testing without exposing real people.

Good masking is:

- Complete: no real values left, which you verify with queries for real patterns.
- Irreversible: use a secret salt if values are hashed, because an unsalted hash of a known email is easy to reverse.
- Deterministic where needed, so the same customer masks the same way across tables and joins still work.
- Format-preserving: emails still look like emails.
- Referentially intact: ids are unchanged.

Free-text fields like notes and addresses are the usual leaks.

**Follow-up they'll ask:** Synthetic data or masked production? Synthetic for most functional tests: it's safe and you control it. Masked production for realistic edge cases and volume, with privacy sign-off.
</details>

### Q15 `[4-5]` Design a test data strategy for a team with five test environments.
<details><summary>Answer</summary>

**Reference data** (countries, plans, product catalogue) is a versioned seed in the repo, applied by the pipeline to every environment, so environments can't drift.

**Transactional data** (orders, users) is created per test through factories, using the API where possible, with unique markers and cleanup.

**Realistic data** for exploratory, performance and migration testing comes from a masked production snapshot refreshed on a schedule, owned by one team, with privacy approval.

For isolation, use a fresh containerised database per pipeline where startup time allows, and only shared environments for integration.

Governance: no manual edits without a ticket, retention rules, and a monthly check for leaked real data.

I'd measure flake rate due to data and time spent fixing environments, before and after.

**Follow-up they'll ask:** What's the hardest part? Ownership. Without a named owner, shared environments slowly fill with junk and hand edits.
</details>

### Q16 `[4-5]` A shared QA database keeps getting "polluted" and tests fail randomly. How do you fix it long-term?
<details><summary>Answer</summary>

Short term: identify the polluters with prefixes and timestamps, clean up, and fix the tests that assert on global state.

Long term:

1. Make tests independent of existing data: factories plus assertions scoped to their own ids.
2. Give pipelines their own database (Testcontainers or a per-branch database), so CI never shares with people.
3. Keep the shared environment for exploratory work only, with a reset schedule and a seed that's reapplied on reset.
4. Add a sweep job, plus a dashboard of test-data volume, so drift is visible.
5. Agree rules: who may write, and how to request data changes.

**Follow-up they'll ask:** How do you convince the team? Show the numbers: how many failures last month traced to data, and the hours spent re-running. Then pilot on one suite.
</details>

## Transactions and database testing

### Q17 `[0-2]` What is a transaction, and what does ACID mean?
<details><summary>Answer</summary>

A transaction groups statements so they all succeed or none do.

- Atomicity: all or nothing.
- Consistency: constraints still hold afterwards.
- Isolation: concurrent transactions don't see each other's unfinished work, to a configured degree.
- Durability: once committed, the data survives a crash.

As a tester I check atomicity directly: make a multi-step operation fail halfway and confirm nothing was saved.

**Follow-up they'll ask:** How do you make it fail halfway? Send a valid first item and an invalid second one, use a fault-injection hook, or stop a dependency mid-request.
</details>

### Q18 `[0-2]` What database constraints do you know and how would you test them?
<details><summary>Answer</summary>

- `PRIMARY KEY`: unique and not null.
- `UNIQUE`.
- `NOT NULL`.
- `FOREIGN KEY`: a child row must point to an existing parent, and you can't delete a parent with children unless cascades are defined.
- `CHECK`: a rule like `price >= 0`.

I test them by trying writes that must fail and checking the error: a duplicate email, a missing name, a negative price, an order for a customer that doesn't exist, and deleting a customer with orders.

**Follow-up they'll ask:** Any database-specific gotchas? SQLite enforces foreign keys only when `PRAGMA foreign_keys = ON` is set on that connection. With it off, orphans are accepted silently.
</details>

### Q19 `[2-4]` Explain isolation levels with an example a tester would care about.
<details><summary>Answer</summary>

Isolation levels decide what a transaction sees of other transactions' commits while it runs.

- In READ COMMITTED, the PostgreSQL default, each statement sees the latest committed data. If I read stock twice in one transaction and someone else buys in between, my second read changes.
- In REPEATABLE READ I get a stable snapshot. If I then try to update a row someone else changed, PostgreSQL raises a serialization error instead of overwriting their change.
- SERIALIZABLE makes concurrent transactions behave as if run one at a time, at the cost of more retries.

A tester cares because of races: two customers buying the last item, or two retries of a payment.

**Follow-up they'll ask:** What does the app need to do at REPEATABLE READ or SERIALIZABLE? Catch serialization failures and retry the transaction. If it turns them into 500s, that's a bug to test for.
</details>

### Q20 `[2-4]` How would you test a database migration?
<details><summary>Answer</summary>

I run it on a copy of realistic data, a masked production-sized snapshot, not an empty database. Then I check:

- Row counts unchanged.
- New columns exist with the right type and default, and there are no unexpected NULLs.
- Backfill logic matches an independent query of the intended rule.
- Old columns untouched.
- Constraints and indexes created.

I also run the previous app version's tests against the new schema if deploys are zero-downtime, test the rollback if one is promised, and time the migration, because some operations lock large tables.

**Follow-up they'll ask:** What migration pattern reduces risk? Expand and contract: add new structures, backfill, switch the code, then remove the old ones in a later release.
</details>

### Q21 `[2-4]` How do you test a stored procedure?
<details><summary>Answer</summary>

Like a function with the database as input and output. I set up known rows, call the procedure with parameters, and check the returned result and the rows it changed. Each test runs in a transaction I roll back, or on a fresh schema.

Cases:

- Normal inputs.
- Boundaries.
- NULL parameters.
- Empty input sets.
- Inputs that should raise errors, with the error code checked.
- Concurrency, if it updates shared rows.

I keep these tests in the same repo as the procedure, so they run when it changes.

**Follow-up they'll ask:** What tooling? A test runner with a database container works in any language. Some databases have their own frameworks, like pgTAP for PostgreSQL or tSQLt for SQL Server.
</details>

### Q22 `[4-5]` Two users buy the last item at the same time and both succeed. How do you investigate and prevent this?
<details><summary>Answer</summary>

First reproduce it deliberately: fire N parallel purchases for one remaining item, repeated many times. Races are probabilistic.

Then read the code path. The usual bug is check-then-act: read the stock, check it's above 0 in code, then insert the order and write the new stock, with no lock. Both transactions read 1 and both succeed.

Fixes, in order of preference:

1. An atomic conditional update, `UPDATE stock SET qty = qty - 1 WHERE sku = ? AND qty > 0`, then check that one row was affected.
2. Or `SELECT ... FOR UPDATE` to lock the row.
3. Or a stricter isolation level with retries.

Always add `CHECK (qty >= 0)` as a backstop.

The regression test is the parallel test asserting exactly one success and stock at 0.

**Follow-up they'll ask:** Why keep the CHECK constraint if the code is fixed? Other code paths, scripts and future changes bypass today's fix. The constraint protects the invariant regardless.
</details>

## ETL and data pipelines

### Q23 `[0-2]` What is ETL and what would you check first when testing it?
<details><summary>Answer</summary>

ETL means extract data from sources, transform it (clean, join, aggregate), and load it into a target such as a warehouse table.

The first checks:

- Row counts between source and target, with the same filters.
- Sums of key measures like revenue.
- Keys missing from the target or extra in it.
- Duplicate keys in the target.
- NULLs in required columns.

**Follow-up they'll ask:** Is matching row count enough? No. One dropped row and one duplicated row give the same count. Keys and sums catch that.
</details>

### Q24 `[2-4]` Walk me through reconciling a source and a target table.
<details><summary>Answer</summary>

I build a source query with the same business rules as the target, for example non-cancelled orders with revenue per order. Then I compare:

- Row counts.
- Sums of each measure.
- `source EXCEPT target` and `target EXCEPT source` on the key.
- `GROUP BY key HAVING COUNT(*) > 1` on the target.
- NULL counts in required columns.
- The target's column names and types against the expected schema.

In the lab, a buggy transform gives `4 vs 6` rows, revenue `7200 vs 6900`, missing order 105, and duplicates for three orders. Each check points to a different bug: a missing GROUP BY, a fan-out join, and a filter dropping unknown countries.

**Follow-up they'll ask:** How does this run in production? As automated checks after each load (SQL assertions, dbt tests or Great Expectations) that fail the pipeline and alert, not as a manual report.
</details>

### Q25 `[4-5]` What is schema drift and how do you detect it?
<details><summary>Answer</summary>

Schema drift is when the structure of source or target data changes without the pipeline being updated: a new column, a dropped column, a renamed field, or a type change like integer cents becoming a float.

It's dangerous because many changes don't fail loudly. The pipeline keeps running and produces wrong or partial data.

Detection: compare the actual columns and types, from `information_schema` or `PRAGMA table_info`, against an expected list on every run. Validate incoming files against a schema. Alert on new or missing columns.

**Follow-up they'll ask:** Should every new column fail the pipeline? Not always. Additive columns can be allowed with a warning. Removed columns and type changes should block.
</details>

### Q26 `[4-5]` How would you build a data quality strategy for a reporting pipeline?
<details><summary>Answer</summary>

I'd define checks at each stage.

- **Ingestion:** schema, freshness, volume within an expected range.
- **Transformation:** uniqueness of keys, not-null, accepted values, referential integrity, and reconciliation against source.
- **Output:** business rules, such as revenue never negative and totals matching the finance system within tolerance.

Checks live in code next to the pipeline, run on every load, and block or quarantine bad data rather than just logging.

For testing changes to the pipeline: unit-test transforms with small dirty fixtures (NULLs, duplicates, late rows, time zone boundaries), then run on a production-sized sample and diff the output against the current version.

Ownership: each table has an owner, and alerts go to them. I'd track incidents caught before reaching dashboards versus after.

**Follow-up they'll ask:** How do you avoid alert fatigue? Severity levels. Block on invariants. Warn on statistical anomalies, and tune them from history.
</details>

### Q27 `[4-5]` A dashboard showed revenue 20% too high for a week. How do you run the investigation?
<details><summary>Answer</summary>

Contain first: flag the dashboard as under investigation.

Then narrow down:

1. Compare the dashboard's number with an independent query on the source, by day, to find when it started.
2. Check what changed that day: pipeline code, an upstream schema change, a new data source, or a re-run.
3. Check the grain: duplicates by key in the fact table usually explain "too high". Fan-out from a new join, or a load that appended instead of merged.
4. Reconcile keys and sums against the source for the affected days to confirm.

Fix the data, backfill the affected partitions, and add the missing check as a blocking test: a uniqueness test on the key, and reconciliation against source. Then do a blameless review.

**Follow-up they'll ask:** What would you have wanted in place beforehand? Key uniqueness and source reconciliation on every load. Either would have blocked it on day one.
</details>

## Time, environments and NoSQL

### Q28 `[0-2]` How should timestamps be stored, and what can go wrong?
<details><summary>Answer</summary>

Store instants in UTC with an explicit zone: `timestamptz` in PostgreSQL, or ISO-8601 text ending in `Z`. Convert to local time only for display.

What goes wrong:

- A column with no zone, where every reader guesses.
- Reports that assign a row to the wrong day. An order at 00:30 UTC on 1 March is 28 February in New York.
- `BETWEEN` with an inclusive end date dropping everything after midnight on the last day.
- Daylight-saving days with 23 or 25 hours.

**Follow-up they'll ask:** How do you test it? Seed boundary rows (23:30 and 00:30 around month ends), run with a different time zone, and use half-open ranges in checks.
</details>

### Q29 `[2-4]` The same test passes in staging and fails in QA because data differs. What do you do?
<details><summary>Answer</summary>

Find out what differs:

- Compare migration versions in both environments.
- Compare the specific rows the test uses: export and diff.
- Compare freshness and size.
- Check feature flags or config that filter data.

Usual causes: a migration not applied, seed data edited by hand or loaded at different times, or a test that relies on data it didn't create.

Quick fix: re-seed. Real fix: make the test create its own data, and have the pipeline apply the same versioned seed and migrations everywhere.

**Follow-up they'll ask:** How do you stop it recurring? A pre-suite check that prints the migration and seed versions per environment and fails if they don't match what the build expects.
</details>

### Q30 `[0-2]` How is querying MongoDB different from SQL, for a tester?
<details><summary>Answer</summary>

MongoDB stores JSON-like documents in collections, and documents can have different fields. Related data is often embedded, like order items inside the order, instead of being in separate tables.

Queries are objects:

- `db.orders.find({ status: "paid" })`
- `{ qty: { $gt: 1 } }` for greater than.
- `countDocuments` for counts.
- Aggregation pipelines with `$match`, `$group`, `$unwind` and `$lookup` for grouping and joins.

For testing, the big differences: there's no enforced schema unless collection validation is on, so I check for missing fields and wrong types. And "null" and "missing" are different: `{ field: null }` matches both.

**Follow-up they'll ask:** How would you count orders per customer? `db.orders.aggregate([{ $group: { _id: "$customerId", n: { $sum: 1 } } }])`.
</details>

### Q31 `[4-5]` What data risks come with denormalised or NoSQL data?
<details><summary>Answer</summary>

Copies drift. If the customer name is copied into every order document, an update to the customer must update every copy, or the order history shows old names.

Documents written by older code versions may lack new fields, so readers must handle missing fields.

Without schema validation, bad types get stored: a price saved as a string.

Reads from secondaries can be stale.

Tests:

- Update the source and check the copies propagate.
- Read old-shape documents with the new code.
- Validate stored documents against the expected shape.
- Run read-after-write with the configured read preference.

**Follow-up they'll ask:** How do you find documents with the wrong type? `$type` queries, for example `{ price: { $type: "string" } }`, or a JSON Schema validator on the collection.
</details>

### Q32 `[4-5]` How do you test data consistency across microservices that each own a database?
<details><summary>Answer</summary>

There's no single database to join, so I test it in a few ways.

- **Through events and APIs:** after an action in service A, poll service B's API until it reflects the change, within the documented consistency window.
- **Outbox pattern:** check that the event is written in the same transaction as the data, so no event is lost when a publish fails.
- **Idempotency:** consumers must handle duplicate and out-of-order events.
- **Reconciliation:** a scheduled job compares key sets between services, for example every paid order has a shipment, and alerts on differences.

Contract tests cover the event shapes.

The failure modes to inject: service B down during the event, duplicate delivery, and replay after recovery.

**Follow-up they'll ask:** What metric would you watch? The reconciliation mismatch count, and time-to-consistency, from action to visible in the other service.
</details>

## Scenarios

### Q33 `[2-4]` You suspect the "orders this month" number in the app is wrong. How do you check it?
<details><summary>Answer</summary>

I write my own independent query:

```sql
SELECT COUNT(*) FROM orders
WHERE created_at >= '2026-02-01' AND created_at < '2026-03-01'
  AND status <> 'cancelled';
```

Then I compare it with the app. If they differ, I look at the differences:

- Which statuses the app counts.
- Which time zone defines "this month".
- Whether test orders are excluded.
- Whether the app's query has a join that duplicates rows.

I list the order ids that differ with a set difference, so the bug report contains specific examples, not just two numbers.

**Follow-up they'll ask:** Why `< '2026-03-01'` instead of `<= '2026-02-28'`? Timestamps on the 28th after midnight are later than `'2026-02-28'`, so the inclusive version drops a whole day.
</details>

### Q34 `[2-4]` A test that checks a database row passes locally but fails in CI. What could it be?
<details><summary>Answer</summary>

In order of likelihood:

1. Data collision with parallel tests or other pipelines sharing the database.
2. Time zone: CI runs in UTC, my laptop doesn't.
3. Timing: the write is asynchronous, and CI is slower or faster.
4. A different database: CI on a container with a different version, collation or seed.
5. A transaction issue, where the check runs in a connection that can't see the commit yet.

I'd run locally with `TZ=UTC` and parallel workers, print the DB host and migration version in CI, log the rows found, and replace any immediate read with a bounded poll if the write is asynchronous.

**Follow-up they'll ask:** How do you avoid version mismatches? Run the same database image locally and in CI, ideally via Testcontainers or a compose file in the repo.
</details>

### Q35 `[4-5]` How do you decide what goes into the test pyramid at the data layer?
<details><summary>Answer</summary>

- **At the bottom:** many fast checks close to the code. Constraint tests, migration tests on a container, unit tests of transforms with small dirty fixtures, and query helpers tested against a seeded database.
- **In the middle:** API tests that create data and verify it, sometimes with a direct DB check for what the API can't show, plus contract tests for events.
- **At the top:** a few end-to-end checks that a business number in the UI matches an independent source query.
- **Continuously in production-like environments:** reconciliation and data quality checks on real volumes.

The guide is cost of failure and speed of feedback. Invariants that protect money and personal data get checks at more than one layer.

**Follow-up they'll ask:** What would you not test at the data layer? Business rules that the API already enforces and exposes. Test those once, through the API.
</details>

### Q36 `[4-5]` How would you introduce database and data testing to a team that has none?
<details><summary>Answer</summary>

Start where the pain is. Find the last few data incidents and write the checks that would have caught them, usually uniqueness, NULLs in required fields, orphans, and reconciliation of one key report.

Make it cheap:

- A database container in CI.
- A versioned seed.
- A small helper library for DB checks.
- An example test developers can copy.

Add constraints to the schema where checks show the rule is always true, so the database enforces it from then on.

Then build habits: migrations get a test stage on realistic data, and new pipelines ship with data-quality checks.

I'd report caught-before-release incidents monthly to show value, and hand ownership to the teams rather than keeping it in QA.

**Follow-up they'll ask:** What if developers push back on constraints? Show the query results proving the rule holds today and the incident it would have prevented. Then add the constraint in a low-risk table first.
</details>
