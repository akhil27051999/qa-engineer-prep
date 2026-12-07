# SQL and data testing: concepts

> SQL a tester actually uses, validating data after UI/API actions, test data management, transactions, database and migration testing, ETL checks and NoSQL basics. Targets `[0-2]` and `[2-4]` most, with `[4-5]` data-strategy points in every section.

All examples use one small schema, **ShopLite**. The full schema and seed are in [labs.md](labs.md#lab-1-build-the-shoplite-database). Every query result shown here comes from running it on that seed in SQLite.

```
customers (id, email UNIQUE, full_name, country NULL, created_at)
    │ 1
    │
    │ n
orders (id, customer_id → customers, status, created_at, coupon_code NULL)
    │ 1                                    │ 1
    │ n                                    │ n
order_items (order_id, product_id, qty,   payments (id, order_id, amount_cents, paid_at)
             unit_price_cents)
    │ n
    │ 1
products (id, sku UNIQUE, name, price_cents, category NULL)
```

Seed facts you will see again: 5 customers (Dana has no orders, Eli has no country), 4 products (the desk lamp was never sold), 5 orders (one cancelled, one pending), and order 102 was paid in **two** payments.

---

## 1. SQL for testers

### The idea

A tester uses SQL to answer one question: **is the data what the feature promised?** You need a small set of tools very well, not every feature.

```sql
SELECT   o.id, c.full_name, o.status          -- 5. pick columns
FROM     orders o                              -- 1. start from a table
JOIN     customers c ON c.id = o.customer_id   -- 2. combine tables
WHERE    o.status <> 'cancelled'               -- 3. filter rows
GROUP BY ...  HAVING ...                       -- 4. group and filter groups
ORDER BY o.id                                  -- 6. sort
LIMIT    10;                                   -- 7. cut
```

The numbers show the **logical order** the database evaluates a query in. It explains common errors: you cannot use a column alias from `SELECT` inside `WHERE` (in standard SQL), because `WHERE` runs first.

### JOINs

```
INNER JOIN: only matching pairs          LEFT JOIN: every left row, matched or not

customers      orders                     customers      orders
 Asha  ──────── 101                        Asha  ──────── 101
 Asha  ──────── 102                        Asha  ──────── 102
 Ben   ──────── 103                        Ben   ──────── 103
 Chen  ──────── 104                        Chen  ──────── 104
 Dana            (none)  -> dropped        Dana  ──────── NULL   -> kept, order columns NULL
 Eli   ──────── 105                        Eli   ──────── 105

 5 rows                                    6 rows
```

- **INNER JOIN**: rows that match on both sides.
- **LEFT JOIN**: all rows from the left table, with NULLs where the right has no match.
- **Anti-join**: "rows with no match". Either `LEFT JOIN ... WHERE right.id IS NULL` or `WHERE NOT EXISTS (...)`. This is the tester's favourite: customers with no orders, order items with no order (orphans), products never sold.
- **FULL OUTER JOIN**: all rows from both sides. Useful to compare two tables (source vs target). Supported in PostgreSQL, and in SQLite since 3.39.

### Aggregates, GROUP BY and HAVING

`COUNT`, `SUM`, `AVG`, `MIN`, `MAX` collapse many rows into one per group. `WHERE` filters rows *before* grouping; `HAVING` filters groups *after*.

```sql
-- Customers with more than one paid order
SELECT customer_id, COUNT(*) AS paid_orders
FROM orders WHERE status = 'paid'
GROUP BY customer_id HAVING COUNT(*) > 1;
-- customer_id | paid_orders
-- 1           | 2
```

### The duplicate-rows trap

Joining a parent to **two** child tables multiplies rows. Order 102 has 1 item and 2 payments, so joining items and payments gives 2 rows for it, and any `SUM` over items doubles.

```
orders ── order_items (1 row for 102)
   └───── payments    (2 rows for 102)

join both: 1 x 2 = 2 rows for order 102  ->  item total 1200 counted twice
```

On the seed, the true item total for paid orders is **5700**. The same `SUM` with payments joined in returns **6900**. Fix: aggregate each child table separately (in a subquery or CTE) and join the totals ([Lab 3](labs.md#lab-3-aggregates-and-the-duplicate-rows-trap)).

### Subqueries and CTEs

A **subquery** is a query inside another. A **CTE** (`WITH name AS (...)`) is a named subquery that makes long checks readable. Testers write CTEs constantly: "compute expected", "compute actual", then compare.

### Window functions basics

A **window function** computes over related rows *without* collapsing them. `OVER (PARTITION BY ... ORDER BY ...)` defines the window.

| Function | Tester use |
|---|---|
| `ROW_NUMBER()` | Latest order per customer (`rn = 1`), find duplicates (`rn > 1`) |
| `RANK()` / `DENSE_RANK()` | Top-N with ties |
| `SUM(...) OVER (ORDER BY ...)` | Running totals, balance checks |
| `LAG()` / `LEAD()` | Compare a row to the previous one: gaps in sequences, status going backwards |

### NULL semantics

`NULL` means "unknown". Any comparison with unknown is unknown, and `WHERE` keeps only rows where the condition is **true**.

| Expression | Result |
|---|---|
| `NULL = NULL` | NULL (not true) |
| `NULL IS NULL` | true |
| `NULL + 1` | NULL |
| `'a' \|\| NULL` | NULL |
| `country <> 'US'` for a NULL country | NULL, so the row is **excluded** |
| `COUNT(*)` vs `COUNT(country)` | 5 vs 4: `COUNT(col)` skips NULLs |
| `x NOT IN (1, NULL)` | never true: returns **no rows** |

On the seed: `WHERE country = NULL` returns 0 rows, `WHERE country IS NULL` returns 1, and `WHERE country <> 'US'` returns 2, not 3, because Eli's unknown country is excluded ([Lab 4](labs.md#lab-4-null-semantics-drill)).

Also: an empty string `''` is **not** NULL (except in Oracle, which treats `''` as NULL). Order 105 has `coupon_code = ''`; the others have NULL. A report that counts "orders without a coupon" with `IS NULL` misses it.

### Why it matters on a real team

Most data bugs a tester finds are found with an anti-join, a GROUP BY with HAVING, or a NULL check. Being able to write them in the interview, and in a bug report, separates "the report looks wrong" from "these 3 order ids are missing, here is the query".

### Common misconceptions

- "LEFT JOIN then filtering on the right table in WHERE is still a left join." `WHERE o.status = 'paid'` removes the NULL rows, so it behaves like an inner join. Put the condition in the `ON` clause to keep unmatched rows.
- "`DISTINCT` fixes duplicates." It hides them. Find out why the join multiplied rows.
- "`COUNT(*)` and `COUNT(col)` are the same." Not when the column has NULLs.

### What a senior answer adds

They read a query for **grain** first ("one row per what?") and check it after every join. They know `NOT IN` with a nullable subquery is a bug waiting to happen and prefer `NOT EXISTS`. They use `IS DISTINCT FROM` (PostgreSQL; `IS NOT` in SQLite) for NULL-safe comparisons in reconciliation queries.

---

## 2. Validating data after UI or API actions

### The idea

A UI or API test checks what the user sees. A data check confirms what was actually stored. Together they catch bugs neither catches alone: the UI says "Order placed" but no line items were saved; the API returns 400 but left a half-written order behind.

```
test ──POST /orders──> checkout-api ──INSERT──> database
  │                         │
  │ <──── 201 {order_id} ───┘
  │
  └──SELECT ... WHERE id = order_id──> database   (read-only test account)
       check: 1 order row, right customer and status
              1 row per item, price copied from catalog
              timestamp in UTC
              nothing else changed
```

What to check after a write:

1. **Exactly the expected rows exist** (not zero, not two).
2. **Values are right**, including derived ones (totals, prices copied at order time, status).
3. **Relationships hold**: no orphans, foreign keys point to the right parent.
4. **Side effects**: audit rows, outbox events, counters.
5. **Nothing else changed**: compare counts before and after.
6. **Failure leaves no trace**: a rejected request writes nothing (transaction boundary).

### Why it matters on a real team

Partial writes and wrong derived values are expensive: they corrupt reports and need data fixes in production. A test that checks the rows after a failed request ([Lab 6](labs.md#lab-6-validate-the-database-after-an-api-call)) catches a missing transaction before it ships.

### Common misconceptions

- "If the API returned 201, the data is right." The API can return a body built from the request, not from what was saved.
- "Query the DB in every test." DB checks couple tests to table design. Use them where the API cannot show the truth.

### What a senior answer adds

They prefer checking through a read API and use direct DB checks for what the API hides (audit, outbox, soft deletes). They use a read-only DB user for tests, keep queries in one helper module so schema changes touch one file, and never point DB checks at production.

---

## 3. Test data management

### The idea

**Test data management** answers: where does test data come from, how is it isolated, and how is it removed?

| Approach | What it is | Good for | Watch out |
|---|---|---|---|
| **Seed** | Fixed known rows loaded before tests | Reference data, read-only checks | Tests that change seed rows break each other |
| **Factories** | Code that creates fresh rows per test with unique values | Most functional tests | Need cleanup |
| **Synthetic data** | Generated realistic fake data (for example with Faker) | Volume, variety, performance | Unrealistic distributions hide bugs |
| **Masked production copy** | Real data with personal data replaced | Realistic edge cases | Masking must be complete and irreversible; legal approval |
| **Snapshots / containers** | Fresh database per run (Docker, Testcontainers) | Full isolation | Startup time |

Rules that prevent most collisions:

- Every test creates what it needs with a **unique marker** (`qa+<run-id>-<n>@example.test`).
- Assertions use **ids the test created**, not global counts.
- **Cleanup** deletes only what that test created, in teardown. A nightly sweep removes leftovers by prefix.

### Masking

**Masking** replaces personal data (names, emails, phones, addresses) with fake values while keeping the data useful:

- **Deterministic**: the same input gives the same output, so joins and duplicates still line up. Use a secret salt so nobody can rebuild the mapping by guessing.
- **Format-preserving**: an email stays a valid email, a phone stays a phone.
- **Referential integrity**: ids unchanged, so orders still belong to the right customer.
- **Check it**: query for leftover real patterns (for example the real email domain) after masking.

### Why it matters on a real team

Shared-data collisions are one of the top causes of flaky tests. Unmasked production copies in test environments are a privacy incident waiting to happen.

### Common misconceptions

- "A shared seed user is simpler." Until two tests change its address at the same time.
- "Hashing an email is anonymisation." An unsalted hash of a known email is easy to reverse by guessing.
- "Cleanup can be skipped in CI because the DB is reset." Only if every run gets a fresh DB.

### What a senior answer adds

They define a data strategy per environment (who seeds, who cleans, retention), make factories part of the framework, push for a fresh containerised DB per pipeline where feasible, and get privacy sign-off for any production-derived data.

---

## 4. Transactions and isolation at a tester's level

### The idea

A **transaction** groups statements so they all happen or none do. The **ACID** properties:

- **Atomicity**: all or nothing.
- **Consistency**: constraints hold before and after.
- **Isolation**: concurrent transactions don't see each other's half-finished work (to a configured degree).
- **Durability**: once committed, it survives a crash.

**Isolation levels** decide what one transaction can see of another's committed changes while it runs:

| Level | Sees others' new commits mid-transaction? | Typical anomaly it still allows |
|---|---|---|
| Read uncommitted | (PostgreSQL treats it as read committed) | Dirty reads in some databases |
| **Read committed** (PostgreSQL default) | Yes, each statement sees the latest commits | Non-repeatable reads, lost updates |
| **Repeatable read** | No, a stable snapshot | In PostgreSQL, a conflicting update fails with a serialization error |
| Serializable | No, and results equal some serial order | Must retry failed transactions |

A demo from [Lab 10](labs.md#lab-10-transactions-and-isolation-in-postgresql) (PostgreSQL 16):

```
session A (READ COMMITTED)          session B
 BEGIN; SELECT qty -> 10
                                     UPDATE stock SET qty = qty - 1  (commits)
 SELECT qty -> 9      <- changed inside one transaction
 COMMIT

session A (REPEATABLE READ)
 BEGIN; SELECT qty -> 10
                                     UPDATE stock SET qty = qty - 1  (commits)
 SELECT qty -> 10     <- stable snapshot
 UPDATE ... qty - 1   -> ERROR: could not serialize access due to concurrent update
```

### What testers test

- **Atomicity**: a failure halfway leaves no partial rows.
- **Concurrency**: two users buy the last item at once; two retries of the same payment arrive together. The result must be one sale, not two and not negative stock.
- **Error handling**: the app retries serialization failures or reports them clearly, not as a 500.

### Common misconceptions

- "The database handles concurrency." Only as well as the isolation level, locks and constraints the app uses.
- "Single-user tests prove it works." Race conditions need concurrent tests.

### What a senior answer adds

They ask which isolation level the service uses and where it reads-then-writes (a lost-update risk), and push for a constraint (`CHECK (qty >= 0)`, unique keys) as the last line of defence. They design concurrency tests that repeat many times, since races are probabilistic.

---

## 5. Database testing: constraints, migrations, stored procedures

### Constraints

Constraints are rules the database enforces no matter which code writes: `NOT NULL`, `UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY`, `CHECK`. Test them by trying writes that must fail ([Lab 7](labs.md#lab-7-constraints-and-a-migration-check)).

SQLite gotcha: foreign keys are **off by default** and must be enabled per connection with `PRAGMA foreign_keys = ON`. With them off, SQLite accepts an order for a customer that does not exist and lets you delete a customer who has orders.

### Migrations

A **migration** is a versioned script that changes the schema (Flyway, Liquibase, Alembic, framework migrations). What to test:

| Check | How |
|---|---|
| Applies cleanly on a copy of realistic data | Run on a masked snapshot, not an empty DB |
| Row counts unchanged (unless intended) | Count before and after |
| New columns have correct defaults, no unexpected NULLs | `SELECT COUNT(*) ... WHERE new_col IS NULL` |
| Backfill logic is right | Compare against an independent query |
| Old columns untouched | Compare old columns before vs after |
| Old app version still works (zero-downtime deploys) | Run the previous release's tests against the new schema |
| Rollback works, if promised | Apply down migration on a copy |
| Time on large tables | Time it on production-sized data; some changes lock tables |

### Stored procedures and triggers

Treat them as functions: known input rows, call, check output rows and side effects. Cover NULL inputs, empty sets, and errors. Keep tests near the procedure's repository.

### Why it matters on a real team

A bad migration can lose data in seconds and take hours to restore. Constraint tests are cheap and document the rules.

### Common misconceptions

- "Migrations are tested because they ran in dev." Dev data is tiny and clean.
- "The app validates, so DB constraints are optional." Other writers (scripts, batch jobs, a second service) skip app validation.

### What a senior answer adds

They require expand/contract migrations (add new, backfill, switch, remove old later) so old and new code can run together, test migrations on production-sized masked data in CI, and keep a rehearsed restore plan.

---

## 6. ETL and data pipeline testing basics

### The idea

**ETL** (extract, transform, load) moves data from sources into a target such as a warehouse table. Bugs hide in the transform: rows dropped by an inner join, duplicates from a join, NULLs mishandled, types changed.

```
source tables ──extract──> staging ──transform──> target (fact_sales)
     │                                              │
     └──────────── reconcile: counts, sums, keys, duplicates, NULLs, schema ──┘
```

The standard reconciliation checks ([Lab 9](labs.md#lab-9-etl-reconciliation)):

| Check | Query idea | Catches |
|---|---|---|
| Row count | `COUNT(*)` source vs target, with the same filters | Dropped or duplicated rows |
| Sums of measures | `SUM(revenue)` both sides | Wrong transforms, duplicates |
| Missing keys | `source EXCEPT target` | Rows dropped by joins or filters |
| Extra keys | `target EXCEPT source` | Rows that should not be there |
| Duplicates | `GROUP BY key HAVING COUNT(*) > 1` | Join fan-out, re-runs that append |
| NULLs in required columns | `WHERE col IS NULL` | Missing lookups |
| Schema drift | Compare column names and types to expected | Upstream changes |
| Freshness | `MAX(loaded_at)` vs now | Stuck pipeline |
| Re-run safety (idempotency) | Run the load twice, counts unchanged | Appending instead of merging |

On the lab seed, a buggy transform with three common faults gives `source=4 target=6` rows, revenue `7200` vs `6900`, a missing order `105` and duplicates for `101`, `102`, `104`. Each check points at a different bug.

### Why it matters on a real team

Business decisions run on these tables. A silent duplicate inflates revenue on a dashboard for weeks before anyone notices.

### Common misconceptions

- "Counts match, so it's correct." Counts can match while one row is dropped and another duplicated. Check keys and sums too.
- "Data tests are the data team's job." QA brings test design: boundaries, NULLs, duplicates, time zones.

### What a senior answer adds

They put reconciliation checks in the pipeline as gates (dbt tests, Great Expectations or plain SQL assertions), alert on drift and freshness, and test with deliberately dirty data, not just a clean sample.

---

## 7. Time zones and timestamps

### The idea

Store instants in **UTC** with an explicit zone. Convert to local time only for display.

- ISO-8601 text with `Z` (`2026-03-01T00:30:00Z`) sorts correctly as text and is unambiguous.
- PostgreSQL `timestamptz` stores an instant and displays it in the session time zone; `timestamp` (without time zone) stores a wall-clock value with no zone, which every reader may interpret differently.
- "Which day?" depends on the zone. Order 104 at `2026-03-01T00:30Z` is 1 March in UTC and **28 February** in New York.

Range filter trap: `created_at BETWEEN '2026-02-01' AND '2026-02-15'` on text timestamps excludes `2026-02-15T23:30:00Z`, because `'2026-02-15T23:30...'` sorts after `'2026-02-15'`. Use half-open ranges: `>= '2026-02-01' AND < '2026-02-16'`.

### What a senior answer adds

They define a reporting time zone per report, test day boundaries and DST change days explicitly, and check that every layer (DB, API, UI) agrees on UTC storage.

---

## 8. NoSQL basics for testers (MongoDB)

### The idea

MongoDB stores **documents** (JSON-like objects) in **collections**. Documents in one collection can have different fields. Related data is often **embedded** instead of joined.

```js
// one order document with embedded items
{ _id: 101, customerId: 1, status: "paid",
  createdAt: ISODate("2026-02-01T10:00:00Z"),
  items: [ { sku: "MUG-1", qty: 2, unitPriceCents: 850 },
           { sku: "PEN-1", qty: 5, unitPriceCents: 150 } ] }
```

The SQL ideas map across:

| SQL | MongoDB shell (`mongosh`) |
|---|---|
| `SELECT * FROM orders WHERE status = 'paid'` | `db.orders.find({ status: "paid" })` |
| `WHERE qty > 1` | `{ qty: { $gt: 1 } }` |
| `WHERE coupon IS NULL` | `{ coupon: null }` matches **null and missing**; `{ coupon: { $exists: false } }` only missing |
| `COUNT(*)` | `db.orders.countDocuments({ status: "paid" })` |
| `GROUP BY` | `db.orders.aggregate([{ $group: { _id: "$customerId", n: { $sum: 1 } } }])` |
| JOIN | `$lookup` in an aggregation pipeline |
| Unnest a child list | `$unwind: "$items"` |

What changes for testers:

- **No schema by default**: test for missing fields and wrong types in stored documents, not only in API responses. MongoDB supports optional JSON Schema validation on collections.
- **Null vs missing** are different, and `{ field: null }` matches both.
- **Denormalised copies** (customer name copied into orders) can drift: test that updates propagate.
- Consistency depends on read and write concerns and replica reads. Read-after-write can be stale.

### What a senior answer adds

They check whether collection-level validation is on, test document versioning (old documents without new fields still work), and use aggregation pipelines for reconciliation the same way as SQL.

See also: [troubleshooting.md](troubleshooting.md), [interview-qa.md](interview-qa.md), [cheatsheet.md](cheatsheet.md), and [API testing](../05-api-testing/concepts.md) for the API side of "validate after an action".
