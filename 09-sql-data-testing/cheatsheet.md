# SQL and data testing: cheatsheet

> One page of SQL patterns, data checks, client commands and checklists for testers. For every level, used most at `[0-2]` and `[2-4]`.

Table names follow the ShopLite schema in [labs.md](labs.md#lab-1-build-the-shoplite-database).

## Query skeleton and evaluation order

```sql
SELECT   ...            -- 5
FROM     ... JOIN ...   -- 1, 2
WHERE    ...            -- 3  (rows)
GROUP BY ... HAVING ... -- 4  (groups)
ORDER BY ...            -- 6
LIMIT    ...;           -- 7
```

## Patterns testers use every week

| Need | SQL |
|---|---|
| Rows with no match (anti-join) | `SELECT c.* FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);` |
| Orphans (child without parent) | `SELECT oi.* FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id WHERE o.id IS NULL;` |
| Duplicates by key | `SELECT email, COUNT(*) FROM customers GROUP BY email HAVING COUNT(*) > 1;` |
| Grain check after a join | `SELECT COUNT(*), COUNT(DISTINCT o.id) FROM <join>;` (must be equal for one-row-per-order) |
| Aggregate children separately | `WITH i AS (SELECT order_id, SUM(qty*unit_price_cents) t FROM order_items GROUP BY order_id) SELECT ... JOIN i ON i.order_id = o.id;` |
| Latest row per group | `SELECT * FROM (SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC, id DESC) rn FROM orders o) WHERE rn = 1;` |
| Running total | `SUM(amount) OVER (ORDER BY created_at)` |
| Previous row | `LAG(status) OVER (PARTITION BY order_id ORDER BY changed_at)` |
| Top N with ties | `RANK() OVER (ORDER BY price_cents DESC)` |
| Before/after counts | `SELECT (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM order_items) AS items;` |
| Half-open date range | `WHERE created_at >= '2026-02-01' AND created_at < '2026-03-01'` |
| Set difference (missing keys) | `SELECT id FROM source EXCEPT SELECT id FROM target;` |

## NULL rules

| Write | Not | Why |
|---|---|---|
| `col IS NULL` | `col = NULL` | `= NULL` is never true |
| `col <> 'X' OR col IS NULL` | `col <> 'X'` | NULL rows are dropped |
| `col IS DISTINCT FROM 'X'` (PostgreSQL), `col IS NOT 'X'` (SQLite) | | NULL-safe compare |
| `NOT EXISTS (...)` | `NOT IN (SELECT ...)` | One NULL in the subquery returns no rows |
| `COUNT(col)` for non-NULL values | | `COUNT(*)` counts all rows |
| `COALESCE(NULLIF(col, ''), 'none')` | | Treat `''` and NULL alike |

## Data checks after an action

- [ ] Exactly the expected rows exist (found by the id the test got back)
- [ ] Values right, including derived ones (totals, copied prices, status)
- [ ] No orphans; foreign keys point to the right parent
- [ ] Side effects present (audit row, outbox event, stock change)
- [ ] Nothing else changed (counts before/after)
- [ ] On failure: no partial rows
- [ ] Timestamps in UTC with a zone

## ETL reconciliation checklist

- [ ] Row count source vs target (same filters)
- [ ] Sum of each measure
- [ ] Keys: `source EXCEPT target` and `target EXCEPT source`
- [ ] Duplicates by key in target
- [ ] NULLs in required columns
- [ ] Schema: names and types vs expected
- [ ] Freshness: `MAX(loaded_at)`
- [ ] Re-run the load: counts unchanged (idempotent)

## Constraints to test

`PRIMARY KEY`, `UNIQUE`, `NOT NULL`, `FOREIGN KEY` (insert orphan, delete parent), `CHECK`. SQLite: run `PRAGMA foreign_keys = ON;` on every connection.

## Migration checks

Row counts unchanged · new column type/default/no unexpected NULLs · backfill matches intended rule · old columns unchanged · indexes/constraints present · old app version still works · rollback works · time on production-sized data.

## Transactions and isolation

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ;  -- PostgreSQL
SELECT qty FROM stock WHERE sku = 'MUG-1' FOR UPDATE;   -- lock the row
UPDATE stock SET qty = qty - 1 WHERE sku = 'MUG-1' AND qty > 0;  -- atomic, guarded
COMMIT;   -- or ROLLBACK;
SHOW default_transaction_isolation;
```

READ COMMITTED: each statement sees latest commits. REPEATABLE READ: one snapshot; conflicting update errors (`could not serialize access`). SERIALIZABLE: retry on failure.

## Time zones

- Store `timestamptz` (PostgreSQL) or ISO text with `Z`. Date-only values as `date`.
- PostgreSQL: `SET TIME ZONE 'UTC'; SHOW timezone; SELECT ts AT TIME ZONE 'UTC';`
- SQLite: `date(ts)`, `datetime(ts, '-5 hours')`, `strftime('%Y-%m', ts)`.
- Test day boundaries (23:30, 00:30) and DST change days.

## Clients and commands

| Task | Command |
|---|---|
| SQLite from Python | `python3 -c "import sqlite3; print(sqlite3.connect('shoplite.db').execute('SELECT COUNT(*) FROM orders').fetchone())"` |
| SQLite table columns | `PRAGMA table_info(customers);` |
| SQLite query plan | `EXPLAIN QUERY PLAN SELECT ...;` |
| Start PostgreSQL in Docker | `docker run -d --name pg -e POSTGRES_PASSWORD=<local-password> -p 5433:5432 postgres:16-alpine` |
| psql inside the container | `docker exec -it pg psql -U postgres` |
| Run a file | `docker exec -i pg psql -U postgres < file.sql` |
| One value, no formatting | `psql -tAc "SELECT COUNT(*) FROM orders"` |
| Export a query to CSV | `\copy (SELECT * FROM products ORDER BY id) TO 'products.csv' CSV HEADER` |
| psql: list tables / describe | `\dt` / `\d orders` |
| Columns and types | `SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'orders';` |
| Query plan with timing | `EXPLAIN ANALYZE SELECT ...;` |
| Stop a slow test query | `SET statement_timeout = '30s';` |

## pytest data fixtures

```python
@pytest.fixture
def make_customer(con):
    run_id, created = uuid.uuid4().hex[:8], []
    def _make():
        with con:
            cur = con.execute("INSERT INTO customers (email, full_name, created_at) VALUES (?, ?, ?)",
                              (f"qa+{run_id}-{len(created)+1}@example.test", "QA", "2026-04-01T00:00:00Z"))
        created.append(cur.lastrowid)
        return cur.lastrowid
    yield _make
    with con:
        con.executemany("DELETE FROM customers WHERE id = ?", [(i,) for i in created])
```

## MongoDB (mongosh) equivalents

| SQL | mongosh |
|---|---|
| `SELECT * FROM orders WHERE status='paid'` | `db.orders.find({ status: "paid" })` |
| `WHERE qty > 1` / `IN (...)` | `{ qty: { $gt: 1 } }` / `{ status: { $in: ["paid","pending"] } }` |
| `IS NULL` (null or missing) / missing only | `{ coupon: null }` / `{ coupon: { $exists: false } }` |
| Wrong type check | `{ price: { $type: "string" } }` |
| `COUNT(*)` | `db.orders.countDocuments({ status: "paid" })` |
| `GROUP BY` | `db.orders.aggregate([{ $group: { _id: "$customerId", n: { $sum: 1 } } }])` |
| Duplicates | `db.customers.aggregate([{ $group: { _id: "$email", n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }])` |
| JOIN | `{ $lookup: { from: "customers", localField: "customerId", foreignField: "_id", as: "customer" } }` |
| Flatten embedded list | `{ $unwind: "$items" }` |
