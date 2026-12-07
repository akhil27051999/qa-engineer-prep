# SQL and data testing: troubleshooting

> Ten real data problems QA engineers hit: inflated totals from joins, NULL surprises, test data collisions, time zones, environment differences and more. Each has first checks, ranked causes, a fix and prevention. Targets `[2-4]` most.

Queries use the ShopLite schema from [labs.md](labs.md#lab-1-build-the-shoplite-database). Replace table and column names with yours. `psql` commands assume PostgreSQL; the SQL works in most databases.

---

## 1. Duplicate rows (and inflated totals) after a join

**Symptom:** a revenue check expects `5700` and gets `6900`. Or a "list of orders" query returns order 102 twice.

**First checks**

- `SELECT COUNT(*), COUNT(DISTINCT o.id) FROM <your join>;`: if the two numbers differ, the join changed the grain (one row per order became several).
- `SELECT o.id, COUNT(*) FROM <your join> GROUP BY o.id HAVING COUNT(*) > 1;`: lists exactly which keys fanned out.
- `SELECT order_id, COUNT(*) FROM payments GROUP BY order_id HAVING COUNT(*) > 1;`: run on each joined child table to find the one with several rows per parent.
- Check that the join condition uses the full key (for composite keys, every column).

**Likely causes**

1. Joining a parent to two child tables at once (items and payments), so rows multiply.
2. Join on a non-unique column (for example joining on `email` when emails repeat across tenants).
3. Missing part of a composite key in the `ON` clause.
4. Real duplicates in a lookup table that should have one row per key.

**Fix:** quick: aggregate each child table in its own subquery or CTE, then join the totals ([Lab 3](labs.md#lab-3-aggregates-and-the-duplicate-rows-trap)). Real: write down the expected grain of every check ("one row per order") and assert it.

**Prevent:** add a grain assertion to reusable queries (`COUNT(*) = COUNT(DISTINCT key)`); unique constraints on lookup tables; code review rule: no `DISTINCT` added to "fix" a join without an explanation.

---

## 2. A filter silently drops NULL rows

**Symptom:** "customers outside the US" returns 2 rows; product says it should be 3. Or `NOT IN (subquery)` suddenly returns nothing after a data load.

**First checks**

- `SELECT COUNT(*) FROM customers WHERE country IS NULL;`: are there NULLs in the column you filter on?
- `SELECT COUNT(*), COUNT(country) FROM customers;`: the difference is the number of NULLs.
- `SELECT COUNT(*) FROM <subquery table> WHERE <column> IS NULL;`: for `NOT IN`, a single NULL in the subquery makes the whole condition never true.
- `SELECT COUNT(*) FROM orders WHERE coupon_code = '';`: empty strings that look like NULL but are not.

**Likely causes**

1. `col <> 'X'` or `col NOT IN (...)` evaluates to unknown for NULL, so the row is dropped.
2. `NOT IN (SELECT ...)` with a NULL in the subquery results.
3. Mixed `''` and NULL for "no value" (common after imports).
4. A LEFT JOIN followed by a `WHERE` on the right table, turning it into an inner join.

**Fix:** quick: add `OR col IS NULL`, or use a NULL-safe comparison (`IS DISTINCT FROM` in PostgreSQL, `IS NOT` in SQLite). Replace `NOT IN (subquery)` with `NOT EXISTS`. Real: agree what NULL means for that column and normalise `''` to NULL (or the reverse) at write time.

**Prevent:** a NULL case in every data test (seed at least one NULL per nullable column); a lint/review rule against `NOT IN (SELECT ...)`; `CHECK (col <> '')` if empty strings are not allowed.

---

## 3. Test data collisions between tests or runs

**Symptom:** `UNIQUE constraint failed: customers.email` (or `duplicate key value violates unique constraint`) in CI, not locally. Or a test finds 2 customers where it created 1.

**First checks**

- `SELECT email, created_at FROM customers WHERE email LIKE 'qa%' ORDER BY created_at DESC LIMIT 20;`: leftovers from earlier runs or other pipelines.
- `grep -rn "@example.com\|'qa-user'" tests/`: hard-coded values shared between tests.
- Run the suite with one worker, then many. If only parallel runs fail, tests share data.
- Check whether two pipelines (branches) use the same database at the same time.

**Likely causes**

1. Hard-coded unique values (email, username, SKU) reused across tests.
2. Cleanup missing or skipped when a test fails mid-way.
3. Parallel workers or parallel pipelines sharing one database.
4. Assertions on global counts ("there are 5 customers") in a shared DB.

**Fix:** quick: generate unique values per test (`qa+<run-id>-<n>@example.test`) and delete leftovers with the test prefix. Real: data factories with registered cleanup, and assertions scoped to ids the test created ([Lab 8](labs.md#lab-8-test-data-factories-cleanup-and-masking)).

**Prevent:** a fresh database per pipeline (Docker or Testcontainers) where possible; a nightly sweep of prefixed test data older than a day; never assert on table-wide counts in shared environments.

---

## 4. Timestamps are off by hours, or a row lands on the wrong day

**Symptom:** a "February orders" check expects 3 rows, gets 2 in CI and 3 locally. Or an order placed at 00:30 UTC on 1 March shows as 28 February in the report.

**First checks**

- `SHOW timezone;` (PostgreSQL) and `SELECT now(), now() AT TIME ZONE 'UTC';`: the session time zone and the server's idea of now.
- `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'orders';`: `timestamp without time zone` vs `timestamp with time zone`.
- `SELECT id, created_at FROM orders WHERE created_at >= '2026-02-28' AND created_at < '2026-03-02' ORDER BY created_at;`: look at the rows near the boundary.
- `echo $TZ; date`: the test runner's time zone.

**Likely causes**

1. Storing local time in a column with no zone (`timestamp`), so readers in different zones disagree.
2. Session or server time zone differs between environments or between the app and the test.
3. Inclusive range on timestamps: `BETWEEN '2026-02-01' AND '2026-02-28'` drops everything after midnight on the 28th.
4. Converting a date-only value through a time zone and shifting it a day.
5. Daylight-saving days with 23 or 25 hours.

**Fix:** quick: compare in UTC and use half-open ranges (`>= start AND < next_day`). Real: store instants as `timestamptz` (or ISO text with `Z`), date-only values as `date`, and define which zone each report uses.

**Prevent:** boundary rows in seed data (23:30 and 00:30 around month ends); run tests with a non-UTC `TZ` sometimes; set the session time zone explicitly in test DB connections ([Lab 5](labs.md#lab-5-window-functions-and-date-ranges), [Lab 10](labs.md#lab-10-transactions-and-isolation-in-postgresql)).

---

## 5. Data differs between environments

**Symptom:** the same test passes in staging and fails in QA: a product is missing, a price differs, or a query returns a different count.

**First checks**

- `SELECT COUNT(*), MAX(updated_at) FROM products;` in both environments: size and freshness of the data.
- `SELECT version, applied_at FROM schema_migrations ORDER BY applied_at DESC LIMIT 5;` (table name depends on the tool: `flyway_schema_history`, `databasechangelog`, `alembic_version`): are both on the same migration?
- Export the rows the test uses from both and diff them: `psql -h <host> -U <user> -d <db> -c "\copy (SELECT * FROM products ORDER BY id) TO 'qa.csv' CSV HEADER"`, then `diff qa.csv staging.csv`.
- Check config and feature flags that change query results (tenant, region, currency).

**Likely causes**

1. Different migration versions (a column or default exists in one environment only).
2. Seed or reference data loaded at different times, or edited by hand.
3. Different refresh schedules from a production snapshot.
4. Feature flags or config that filter data differently.
5. Collation or locale differences that change sorting and comparisons.

**Fix:** quick: re-seed the reference data the test depends on, or make the test create its own data. Real: one versioned seed applied by the pipeline to every environment, and migrations applied automatically.

**Prevent:** a pre-suite check that prints the migration version and seed version per environment; tests that create their own data rather than relying on what happens to be there; no manual data edits in shared test environments without a ticket.

---

## 6. The UI shows the update, the database does not (or the other way round)

**Symptom:** after saving a profile, the UI shows the new name, but a DB check in the test still sees the old one. Or the DB has the new value and the API still returns the old one.

**First checks**

- Check which connection the test uses: same database host and name as the app? `SELECT current_database(), inet_server_addr();` (PostgreSQL) from both.
- Re-run the DB check after a short poll. If it appears after a delay, it is asynchronous processing or replica lag.
- `SELECT * FROM pg_stat_activity WHERE state = 'idle in transaction';`: an open transaction in the test holding an old snapshot or uncommitted writes.
- For the reverse case, check for an API or CDN cache (`Cache-Control`, `Age` headers).

**Likely causes**

1. The test reads from a read replica that lags behind the primary.
2. The write happens asynchronously (queue, outbox) after the API returns.
3. The test's DB connection is inside a long transaction (REPEATABLE READ snapshot) and cannot see new commits.
4. The test is pointed at a different database than the app.
5. A cache serves the old value.

**Fix:** quick: poll the DB check with a timeout; commit or close the test's transaction before checking. Real: point DB checks at the primary, or document the consistency window and poll within it.

**Prevent:** a shared DB-check helper that opens short autocommit connections; logging of host and database name at suite start; tests for cache invalidation on update.

---

## 7. Migration passes in CI but breaks on real data

**Symptom:** migration `003_add_not_null_phone` applied cleanly on the CI database. On staging it fails with `column "phone" contains null values`, or it takes 40 minutes and locks the table.

**First checks**

- `SELECT COUNT(*) FROM customers WHERE phone IS NULL;` on a realistic copy: rows that violate the new constraint.
- `SELECT pg_size_pretty(pg_total_relation_size('customers')), COUNT(*) FROM customers;`: how big the table really is.
- Read the migration for operations that rewrite or lock the table (adding a column with a volatile default, adding a NOT NULL constraint, changing a column type, creating an index without `CONCURRENTLY`).
- Run it on a masked production-sized snapshot and time it.

**Likely causes**

1. CI data is small and clean; real data has NULLs, duplicates, and old formats.
2. The migration assumes a backfill that has not run.
3. Lock-heavy DDL on a large table.
4. Migration order differs between branches.

**Fix:** quick: backfill or clean the violating rows, then apply. Real: expand/contract: add the column as nullable, backfill in batches, then add the constraint, and build indexes concurrently.

**Prevent:** a migration test stage on masked production-like data ([Lab 7](labs.md#lab-7-constraints-and-a-migration-check) shows the checks); review checklist for locking operations; time the migration and fail the stage if it exceeds a budget.

---

## 8. ETL row counts match but the report is wrong

**Symptom:** the nightly reconciliation passes `source=4 target=4`, yet finance reports revenue is too low.

**First checks**

- `SELECT order_id FROM source_view EXCEPT SELECT order_id FROM fact_sales;` and the reverse: keys missing and extra, even when counts match.
- `SELECT order_id, COUNT(*) FROM fact_sales GROUP BY order_id HAVING COUNT(*) > 1;`: duplicates that can hide a missing row in the count.
- `SELECT SUM(revenue_cents) FROM fact_sales;` vs the source sum: measures, not just rows.
- `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'fact_sales';`: type changes (integer to float, text truncation).

**Likely causes**

1. One row dropped and another duplicated: counts match, keys and sums do not.
2. A filter or inner join drops rows with NULL lookups (unknown country, missing product).
3. Type drift (money as float, truncated strings).
4. Late-arriving data processed in the wrong day partition.
5. The load re-ran and appended instead of merging.

**Fix:** quick: find the bad keys with `EXCEPT` both ways and reload those partitions. Real: add key, sum, duplicate, NULL and schema checks to the pipeline as blocking gates ([Lab 9](labs.md#lab-9-etl-reconciliation)).

**Prevent:** reconciliation that never relies on counts alone; dirty test fixtures (NULLs, duplicates, late rows) in pipeline tests; idempotent loads (merge/upsert by key) tested by running twice.

---

## 9. Concurrency bug: stock goes negative or a sale is lost

**Symptom:** load test or two testers buying at once: stock ends at `-1`, or two orders were confirmed for the last item, or one of two updates disappeared.

**First checks**

- Reproduce with two sessions by hand ([Lab 10](labs.md#lab-10-transactions-and-isolation-in-postgresql)) or two parallel API calls repeated in a loop.
- `SHOW default_transaction_isolation;` (PostgreSQL): the isolation level the app runs at.
- Read the code path: does it read the value, compute in code, then write it back (`SET qty = 9`) instead of an atomic update (`SET qty = qty - 1`)?
- Check for a `CHECK (qty >= 0)` constraint and unique constraints on things that must be unique.

**Likely causes**

1. Read-compute-write without a lock (lost update).
2. Check-then-act: "if stock > 0 then insert order" across two statements without a lock.
3. No database constraint as a backstop.
4. Serialization errors are swallowed or turned into 500s instead of retried.

**Fix:** quick: atomic update with a guard (`UPDATE stock SET qty = qty - 1 WHERE sku = ? AND qty > 0`, then check rows affected). Real: row locks (`SELECT ... FOR UPDATE`) or a stricter isolation level with retries, plus constraints.

**Prevent:** a concurrency test that fires N parallel purchases for M items and asserts exactly M succeed; constraints on invariants; retry logic tested by forcing a serialization error.

---

## 10. Test query is slow or times out

**Symptom:** a data validation step that took seconds now takes minutes, or the suite times out in a larger environment.

**First checks**

- `EXPLAIN ANALYZE <your query>;` (PostgreSQL) or `EXPLAIN QUERY PLAN <query>` (SQLite): look for sequential scans on big tables.
- `SELECT COUNT(*) FROM <table>;`: did the table grow by orders of magnitude?
- Check for functions on indexed columns in `WHERE` (`date(created_at) = '...'` cannot use a plain index on `created_at`).
- Check for `SELECT *` pulling large columns you do not need.

**Likely causes**

1. Missing index on the column the check filters or joins on.
2. Functions on columns preventing index use.
3. Checking the whole table when only the test's own rows matter.
4. A join fan-out producing millions of intermediate rows.

**Fix:** quick: filter to the test's own ids and a time window. Real: rewrite ranges as `created_at >= x AND created_at < y`, add indexes the product also needs, and select only needed columns.

**Prevent:** keep data checks scoped to test-created rows; run validation queries on production-sized data in a perf environment; set statement timeouts for test connections (`SET statement_timeout = '30s'`) so slow checks fail clearly.
