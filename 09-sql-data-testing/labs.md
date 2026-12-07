# SQL and data testing: labs

> Ten hands-on drills on one small ShopLite database: queries, joins, NULLs, window functions, checking data after an API call, constraints, migrations, test data, ETL reconciliation and transaction isolation. Targets `[0-2]` and `[2-4]`, with Labs 9 and 10 reaching `[4-5]` topics.

Labs 1–9 use **SQLite through Python's built-in `sqlite3` module**: no database install. Lab 10 uses **PostgreSQL in Docker**. Every expected output below was produced by running the lab (Python 3.14 with SQLite 3.53, PostgreSQL 16.15, pytest 9.2, requests 2.34).

## One-time setup

```bash
mkdir sql-labs && cd sql-labs
python3 -m venv .venv
.venv/bin/pip install pytest requests      # only Labs 6 and 8 need these
```

---

## Lab 1: Build the ShopLite database

**Goal:** create a known dataset and a tiny query runner you will use in every lab. `[0-2]`

**Setup:** the `sql-labs` folder.

**Steps**

1. Save this as `seed.py`. The schema and seed are the single source of truth for all labs.

   ```python
   """Create shoplite.db with a small, fixed dataset. Safe to re-run: it starts from scratch."""
   import sqlite3
   from pathlib import Path

   DB = Path(__file__).with_name("shoplite.db")

   SCHEMA = """
   PRAGMA foreign_keys = ON;

   CREATE TABLE customers (
       id          INTEGER PRIMARY KEY,
       email       TEXT    NOT NULL UNIQUE,
       full_name   TEXT    NOT NULL,
       country     TEXT,                      -- NULL means "unknown"
       created_at  TEXT    NOT NULL           -- ISO-8601, always UTC with a Z
   );

   CREATE TABLE products (
       id           INTEGER PRIMARY KEY,
       sku          TEXT    NOT NULL UNIQUE,
       name         TEXT    NOT NULL,
       price_cents  INTEGER NOT NULL CHECK (price_cents >= 0),
       category     TEXT
   );

   CREATE TABLE orders (
       id           INTEGER PRIMARY KEY,
       customer_id  INTEGER NOT NULL REFERENCES customers(id),
       status       TEXT    NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled')),
       created_at   TEXT    NOT NULL,
       coupon_code  TEXT
   );

   CREATE TABLE order_items (
       order_id          INTEGER NOT NULL REFERENCES orders(id),
       product_id        INTEGER NOT NULL REFERENCES products(id),
       qty               INTEGER NOT NULL CHECK (qty > 0),
       unit_price_cents  INTEGER NOT NULL,
       PRIMARY KEY (order_id, product_id)
   );

   CREATE TABLE payments (
       id            INTEGER PRIMARY KEY,
       order_id      INTEGER NOT NULL REFERENCES orders(id),
       amount_cents  INTEGER NOT NULL,
       paid_at       TEXT    NOT NULL
   );
   """

   SEED = """
   INSERT INTO customers VALUES
    (1, 'asha@example.com',  'Asha Rao',   'IN', '2026-01-05T09:00:00Z'),
    (2, 'ben@example.com',   'Ben Ortiz',  'US', '2026-01-06T14:20:00Z'),
    (3, 'chen@example.com',  'Chen Li',    'SG', '2026-01-07T03:10:00Z'),
    (4, 'dana@example.com',  'Dana White', 'US', '2026-01-08T18:45:00Z'),
    (5, 'eli@example.com',   'Eli Novak',  NULL, '2026-01-09T11:00:00Z');

   INSERT INTO products VALUES
    (1, 'MUG-1',  'Mug',       850,  'kitchen'),
    (2, 'TOTE-1', 'Tote bag',  1200, 'bags'),
    (3, 'PEN-1',  'Pen',       150,  NULL),
    (4, 'LAMP-1', 'Desk lamp', 3999, 'home');

   INSERT INTO orders VALUES
    (101, 1, 'paid',      '2026-02-01T10:00:00Z', NULL),
    (102, 1, 'paid',      '2026-02-15T23:30:00Z', 'WELCOME10'),
    (103, 2, 'cancelled', '2026-02-03T08:00:00Z', NULL),
    (104, 3, 'paid',      '2026-03-01T00:30:00Z', NULL),
    (105, 5, 'pending',   '2026-03-02T12:00:00Z', '');

   INSERT INTO order_items VALUES
    (101, 1, 2,  850),
    (101, 3, 5,  150),
    (102, 2, 1,  1200),
    (103, 1, 1,  850),
    (104, 1, 1,  850),
    (104, 2, 1,  1200),
    (105, 3, 10, 150);

   INSERT INTO payments VALUES
    (1, 101, 2450, '2026-02-01T10:01:00Z'),
    (2, 102,  600, '2026-02-15T23:31:00Z'),
    (3, 102,  600, '2026-02-15T23:32:00Z'),
    (4, 104, 2050, '2026-03-01T00:31:00Z');
   """

   if __name__ == "__main__":
       DB.unlink(missing_ok=True)
       con = sqlite3.connect(DB)
       con.executescript(SCHEMA + SEED)
       con.commit()
       for table in ["customers", "products", "orders", "order_items", "payments"]:
           n = con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
           print(f"{table:<12} {n} rows")
       con.close()
   ```

2. Save this as `q.py`. It runs one SQL statement and prints a table, with `NULL` shown explicitly.

   ```python
   """Run one SQL statement against shoplite.db and print a small table.
   Usage: python3 q.py "SELECT * FROM customers"
   """
   import sqlite3
   import sys
   from pathlib import Path

   con = sqlite3.connect(Path(__file__).with_name("shoplite.db"))
   con.execute("PRAGMA foreign_keys = ON")
   cur = con.execute(sys.argv[1])
   if cur.description is None:
       con.commit()
       print(f"ok, {cur.rowcount} row(s) changed")
       sys.exit(0)
   cols = [d[0] for d in cur.description]
   rows = [["NULL" if v is None else str(v) for v in r] for r in cur.fetchall()]
   widths = [max(len(c), *(len(r[i]) for r in rows)) if rows else len(c) for i, c in enumerate(cols)]
   print(" | ".join(c.ljust(w) for c, w in zip(cols, widths)))
   print("-+-".join("-" * w for w in widths))
   for r in rows:
       print(" | ".join(v.ljust(w) for v, w in zip(r, widths)))
   print(f"({len(rows)} row{'s' if len(rows) != 1 else ''})")
   ```

3. Build the database and run a first query:

   ```bash
   python3 seed.py
   python3 q.py "SELECT id, email, country FROM customers WHERE country = 'US' ORDER BY id"
   ```

**Verify**

```
customers    5 rows
products     4 rows
orders       5 rows
order_items  7 rows
payments     4 rows
id | email            | country
---+------------------+--------
2  | ben@example.com  | US
4  | dana@example.com | US
(2 rows)
```

Re-run `python3 seed.py` any time to reset to this state.

**Break it:** run `python3 q.py "SELECT id, email FROM customers WHERE country = 'us'"`. You get `(0 rows)`: SQLite's `=` on text is case-sensitive by default. Then try `WHERE country = 'us' COLLATE NOCASE`. Decide which one a test of a "country filter" API should expect, and write that down as a question for the developers.

---

## Lab 2: JOINs and anti-joins

**Goal:** see INNER vs LEFT JOIN, and use anti-joins to find missing data. `[0-2]`

**Setup:** Lab 1 done (`python3 seed.py`).

**Steps**

```bash
python3 q.py "SELECT o.id AS order_id, c.full_name, o.status FROM orders o JOIN customers c ON c.id = o.customer_id ORDER BY o.id"
python3 q.py "SELECT c.full_name, o.id AS order_id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id ORDER BY c.id, o.id"
python3 q.py "SELECT c.email FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL"
python3 q.py "SELECT p.sku FROM products p WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.product_id = p.id)"
python3 q.py "SELECT c.full_name, COUNT(o.id) AS orders FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id ORDER BY c.id"
```

**Verify**

```
order_id | full_name | status
---------+-----------+----------
101      | Asha Rao  | paid
102      | Asha Rao  | paid
103      | Ben Ortiz | cancelled
104      | Chen Li   | paid
105      | Eli Novak | pending
(5 rows)

full_name  | order_id
-----------+---------
Asha Rao   | 101
Asha Rao   | 102
Ben Ortiz  | 103
Chen Li    | 104
Dana White | NULL
Eli Novak  | 105
(6 rows)

email
----------------
dana@example.com
(1 row)

sku
------
LAMP-1
(1 row)

full_name  | orders
-----------+-------
Asha Rao   | 2
Ben Ortiz  | 1
Chen Li    | 1
Dana White | 0
Eli Novak  | 1
(5 rows)
```

The INNER JOIN has 5 rows, the LEFT JOIN 6: Dana is kept with a NULL order. The two anti-joins find "customers who never ordered" and "products never sold".

**Break it:** in the last query, change `COUNT(o.id)` to `COUNT(*)`. Dana now shows `1` order. `COUNT(*)` counts the row the LEFT JOIN created for her, `COUNT(o.id)` skips the NULL. Then change `LEFT JOIN` to `JOIN`: Dana disappears completely. A "customers with 0 orders" report built that way can never show anyone.

---

## Lab 3: Aggregates and the duplicate-rows trap

**Goal:** see a join inflate a total, prove why, and fix it. `[2-4]`

**Setup:** `python3 seed.py`.

**Steps**

1. The correct item total for paid orders:

   ```bash
   python3 q.py "SELECT SUM(oi.qty * oi.unit_price_cents) AS item_total FROM orders o JOIN order_items oi ON oi.order_id = o.id WHERE o.status = 'paid'"
   ```

2. The same total with payments joined in (a very common reporting mistake):

   ```bash
   python3 q.py "SELECT SUM(oi.qty * oi.unit_price_cents) AS item_total_wrong FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN payments p ON p.order_id = o.id WHERE o.status = 'paid'"
   ```

3. Find the grain problem: how many rows does each order become?

   ```bash
   python3 q.py "SELECT o.id, COUNT(*) AS rows_after_join FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN payments p ON p.order_id = o.id GROUP BY o.id"
   ```

4. Fix: aggregate each child table on its own, then join one row per order:

   ```bash
   python3 q.py "WITH items AS (SELECT order_id, SUM(qty * unit_price_cents) AS item_total FROM order_items GROUP BY order_id), paid AS (SELECT order_id, SUM(amount_cents) AS paid_total FROM payments GROUP BY order_id) SELECT o.id, i.item_total, p.paid_total, i.item_total = p.paid_total AS matches FROM orders o JOIN items i ON i.order_id = o.id LEFT JOIN paid p ON p.order_id = o.id WHERE o.status = 'paid' ORDER BY o.id"
   ```

5. A HAVING check: customers with more than one paid order:

   ```bash
   python3 q.py "SELECT customer_id, COUNT(*) AS paid_orders FROM orders WHERE status = 'paid' GROUP BY customer_id HAVING COUNT(*) > 1"
   ```

**Verify**

```
item_total
----------
5700

item_total_wrong
----------------
6900

id  | rows_after_join
----+----------------
101 | 2
102 | 2
104 | 2

id  | item_total | paid_total | matches
----+------------+------------+--------
101 | 2450       | 2450       | 1
102 | 1200       | 1200       | 1
104 | 2050       | 2050       | 1

customer_id | paid_orders
------------+------------
1           | 2
```

Step 3 shows every order became 2 rows, but for different reasons: 101 and 104 have 2 items x 1 payment (harmless for the item sum), 102 has 1 item x 2 payments (doubles its 1200). `6900 - 5700 = 1200`. SQLite shows booleans as `1`/`0`.

**Break it:** add `SELECT DISTINCT` to the wrong query from step 2 (`SELECT SUM(DISTINCT oi.qty * oi.unit_price_cents)`). It now returns `4500`, which is *also* wrong: order 102's `1200` and order 104's tote-bag line (also `1200`) are different line items with the same amount, and `DISTINCT` collapsed them. Explain why `DISTINCT` is not a fix for fan-out.

---

## Lab 4: NULL semantics drill

**Goal:** predict, then check, how NULL behaves in comparisons, counts, `NOT IN` and empty strings. `[0-2]`

**Setup:** `python3 seed.py`. Before each command, write down the result you expect.

**Steps**

```bash
python3 q.py "SELECT COUNT(*) FROM customers WHERE country = NULL"
python3 q.py "SELECT COUNT(*) FROM customers WHERE country IS NULL"
python3 q.py "SELECT COUNT(*) FROM customers WHERE country <> 'US'"
python3 q.py "SELECT COUNT(*) AS all_rows, COUNT(country) AS with_country, COUNT(DISTINCT country) AS distinct_countries FROM customers"
python3 q.py "SELECT sku FROM products WHERE category NOT IN ('kitchen', NULL)"
python3 q.py "SELECT NULL = NULL AS eq, NULL IS NULL AS is_, NULL + 1 AS plus, 'a' || NULL AS concat_"
python3 q.py "SELECT id, coupon_code IS NULL AS is_null, coupon_code = '' AS is_empty, COALESCE(NULLIF(coupon_code, ''), '(none)') AS coupon FROM orders ORDER BY id"
```

**Verify**

| Query | Result | Why |
|---|---|---|
| `country = NULL` | `0` | Comparison with NULL is unknown, never true |
| `country IS NULL` | `1` | Eli |
| `country <> 'US'` | `2` | IN and SG. Eli's unknown country is not "not US" |
| counts | `5 / 4 / 3` | `COUNT(col)` skips NULLs; `DISTINCT` counts IN, US, SG |
| `NOT IN ('kitchen', NULL)` | `(0 rows)` | `x <> NULL` is unknown for every row, so nothing qualifies |
| `NULL = NULL ...` | `NULL / 1 / NULL / NULL` | NULL spreads through `=`, `+` and `\|\|` |

The last query:

```
id  | is_null | is_empty | coupon
----+---------+----------+----------
101 | 1       | NULL     | (none)
102 | 0       | 0        | WELCOME10
103 | 1       | NULL     | (none)
104 | 1       | NULL     | (none)
105 | 0       | 1        | (none)
```

Order 105 has an empty-string coupon, not NULL. `NULLIF(x, '')` turns `''` into NULL so `COALESCE` can treat both as "no coupon".

**Break it:** write a "customers outside the US" check for a marketing export as `WHERE country <> 'US'`, then fix it so Eli is included: `WHERE country <> 'US' OR country IS NULL` (or `WHERE country IS NOT 'US'` in SQLite, `IS DISTINCT FROM 'US'` in PostgreSQL). Run both and confirm 2 vs 3 rows.

---

## Lab 5: Window functions and date ranges

**Goal:** latest-per-group, running totals and ranking with window functions; then the two classic date bugs. `[2-4]`

**Setup:** `python3 seed.py`.

**Steps**

1. Latest order per customer:

   ```bash
   python3 q.py "SELECT customer_id, id AS order_id, created_at FROM (SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn FROM orders o) WHERE rn = 1 ORDER BY customer_id"
   ```

2. Running revenue total for paid orders:

   ```bash
   python3 q.py "SELECT id, created_at, amount, SUM(amount) OVER (ORDER BY created_at) AS running_total FROM (SELECT o.id, o.created_at, SUM(oi.qty*oi.unit_price_cents) AS amount FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.status='paid' GROUP BY o.id)"
   ```

3. Rank products by price:

   ```bash
   python3 q.py "SELECT sku, price_cents, RANK() OVER (ORDER BY price_cents DESC) AS price_rank FROM products"
   ```

4. Which day is an order on? Depends on the time zone:

   ```bash
   python3 q.py "SELECT id, created_at, date(created_at) AS utc_day, date(created_at, '-5 hours') AS ny_day_in_winter FROM orders WHERE id IN (102, 104)"
   ```

5. An inclusive-end range on text timestamps:

   ```bash
   python3 q.py "SELECT id FROM orders WHERE created_at BETWEEN '2026-02-01' AND '2026-02-15' ORDER BY id"
   ```

**Verify**

```
customer_id | order_id | created_at
------------+----------+---------------------
1           | 102      | 2026-02-15T23:30:00Z
2           | 103      | 2026-02-03T08:00:00Z
3           | 104      | 2026-03-01T00:30:00Z
5           | 105      | 2026-03-02T12:00:00Z

id  | created_at           | amount | running_total
----+----------------------+--------+--------------
101 | 2026-02-01T10:00:00Z | 2450   | 2450
102 | 2026-02-15T23:30:00Z | 1200   | 3650
104 | 2026-03-01T00:30:00Z | 2050   | 5700

sku    | price_cents | price_rank
-------+-------------+-----------
LAMP-1 | 3999        | 1
TOTE-1 | 1200        | 2
MUG-1  | 850         | 3
PEN-1  | 150         | 4

id  | created_at           | utc_day    | ny_day_in_winter
----+----------------------+------------+-----------------
102 | 2026-02-15T23:30:00Z | 2026-02-15 | 2026-02-15
104 | 2026-03-01T00:30:00Z | 2026-03-01 | 2026-02-28

id
---
101
103
```

Order 104 is a March order in UTC and a February order in New York. A "February sales" report gives different answers depending on which zone it uses. In step 5, order 102 (15 Feb, 23:30) is missing: as text, `'2026-02-15T23:30:00Z'` sorts after `'2026-02-15'`. The fix is a half-open range: `created_at >= '2026-02-01' AND created_at < '2026-02-16'`. (`-5 hours` is New York's winter offset; real code should use a zone-aware library or database type, because the offset changes with daylight saving.)

**Break it:** in step 1, change `ROW_NUMBER()` to `RANK()` and insert a second order for customer 1 at exactly the same time: `python3 q.py "INSERT INTO orders VALUES (106, 1, 'paid', '2026-02-15T23:30:00Z', NULL)"`. Re-run step 1: customer 1 now has two "latest" rows with `RANK()`. Add a tie-breaker (`ORDER BY created_at DESC, id DESC`) and switch back to `ROW_NUMBER()`. Run `python3 seed.py` afterwards.

---

## Lab 6: Validate the database after an API call

**Goal:** call a real HTTP API, then check the exact rows it wrote, including that a failed request writes nothing. `[2-4]`

**Setup:** Lab 1's `seed.py` in the same folder; the venv with `pytest` and `requests`.

**Steps**

1. Save this tiny ShopLite orders API as `shoplite_api.py` (standard library only):

   ```python
   """A tiny ShopLite orders API on top of SQLite, for testing. Standard library only."""
   import json
   import sqlite3
   from datetime import datetime, timezone
   from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


   def make_handler(db_path):
       class Handler(BaseHTTPRequestHandler):
           def log_message(self, *args):          # keep test output quiet
               pass

           def _send(self, status, body):
               data = json.dumps(body).encode()
               self.send_response(status)
               self.send_header("Content-Type", "application/json")
               self.send_header("Content-Length", str(len(data)))
               self.end_headers()
               self.wfile.write(data)

           def do_POST(self):
               if self.path != "/orders":
                   return self._send(404, {"error": "not found"})
               body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
               con = sqlite3.connect(db_path)
               con.execute("PRAGMA foreign_keys = ON")
               try:
                   with con:                       # one transaction: all rows or none
                       now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
                       cur = con.execute(
                           "INSERT INTO orders (customer_id, status, created_at) VALUES (?, 'pending', ?)",
                           (body["customer_id"], now),
                       )
                       order_id = cur.lastrowid
                       for item in body["items"]:
                           row = con.execute(
                               "SELECT id, price_cents FROM products WHERE sku = ?", (item["sku"],)
                           ).fetchone()
                           if row is None:
                               raise ValueError(f"unknown sku {item['sku']}")
                           con.execute(
                               "INSERT INTO order_items VALUES (?, ?, ?, ?)",
                               (order_id, row[0], item["qty"], row[1]),
                           )
               except (ValueError, sqlite3.IntegrityError) as err:
                   return self._send(400, {"error": str(err)})
               finally:
                   con.close()
               return self._send(201, {"order_id": order_id})

       return Handler


   def start(db_path, port=0):
       server = ThreadingHTTPServer(("127.0.0.1", port), make_handler(db_path))
       return server
   ```

2. Save the tests as `test_orders_db.py`. Each test gets a fresh database file and its own server on a free port.

   ```python
   import sqlite3
   import threading

   import pytest
   import requests

   from seed import SCHEMA, SEED
   from shoplite_api import start


   @pytest.fixture
   def db_path(tmp_path):
       path = tmp_path / "shoplite.db"
       con = sqlite3.connect(path)
       con.executescript(SCHEMA + SEED)
       con.close()
       return path


   @pytest.fixture
   def api(db_path):
       server = start(db_path)
       thread = threading.Thread(target=server.serve_forever, daemon=True)
       thread.start()
       yield f"http://127.0.0.1:{server.server_address[1]}"
       server.shutdown()


   def query(db_path, sql, params=()):
       con = sqlite3.connect(db_path)
       try:
           return con.execute(sql, params).fetchall()
       finally:
           con.close()


   def test_order_rows_match_the_request(api, db_path):
       r = requests.post(f"{api}/orders", json={
           "customer_id": 4,
           "items": [{"sku": "MUG-1", "qty": 3}, {"sku": "PEN-1", "qty": 2}],
       }, timeout=5)
       assert r.status_code == 201
       order_id = r.json()["order_id"]

       # 1. exactly one order row, owned by the right customer, in the right state
       assert query(db_path, "SELECT customer_id, status FROM orders WHERE id = ?", (order_id,)) == [(4, "pending")]

       # 2. one row per line item, price copied from the catalog at order time
       items = query(db_path, """
           SELECT p.sku, oi.qty, oi.unit_price_cents
           FROM order_items oi JOIN products p ON p.id = oi.product_id
           WHERE oi.order_id = ? ORDER BY p.sku""", (order_id,))
       assert items == [("MUG-1", 3, 850), ("PEN-1", 2, 150)]

       # 3. timestamp is UTC ISO-8601 with a Z
       (created_at,) = query(db_path, "SELECT created_at FROM orders WHERE id = ?", (order_id,))[0]
       assert created_at.endswith("Z")


   def test_unknown_sku_leaves_no_partial_order(api, db_path):
       before = query(db_path, "SELECT COUNT(*) FROM orders")[0][0]
       r = requests.post(f"{api}/orders", json={
           "customer_id": 4,
           "items": [{"sku": "MUG-1", "qty": 1}, {"sku": "NOPE-9", "qty": 1}],
       }, timeout=5)
       assert r.status_code == 400
       assert query(db_path, "SELECT COUNT(*) FROM orders")[0][0] == before
       orphans = query(db_path, """
           SELECT COUNT(*) FROM order_items oi
           LEFT JOIN orders o ON o.id = oi.order_id WHERE o.id IS NULL""")[0][0]
       assert orphans == 0


   def test_unknown_customer_is_rejected_by_foreign_key(api, db_path):
       r = requests.post(f"{api}/orders", json={"customer_id": 999, "items": []}, timeout=5)
       assert r.status_code == 400
       assert "FOREIGN KEY" in r.json()["error"]
   ```

**Verify**

```bash
.venv/bin/pytest -q test_orders_db.py
```

```
...                                                                      [100%]
3 passed
```

**Break it:** simulate a missing transaction. In `shoplite_api.py`, add `con.commit()` on its own line right after `order_id = cur.lastrowid` (same indentation). Rerun:

```
E       assert 6 == 5
FAILED test_orders_db.py::test_unknown_sku_leaves_no_partial_order - assert 6...
1 failed, 2 passed
```

The API still answered `400`, so an API-only test would pass. The database now has an order with no items. Remove the line again.

---

## Lab 7: Constraints and a migration check

**Goal:** prove the schema refuses bad data, see what happens when foreign keys are off, then test a migration. `[2-4]`

**Setup:** `python3 seed.py`.

**Steps**

1. Save as `constraints_check.py`:

   ```python
   """Try writes that the schema must refuse. Each line prints REJECTED (good) or ACCEPTED (bug)."""
   import sqlite3

   con = sqlite3.connect("shoplite.db")
   con.execute("PRAGMA foreign_keys = ON")   # SQLite only enforces FKs when this is ON, per connection

   bad_writes = {
       "duplicate email":      "INSERT INTO customers VALUES (9, 'asha@example.com', 'Copy', 'IN', '2026-04-01T00:00:00Z')",
       "missing full_name":    "INSERT INTO customers (id, email, created_at) VALUES (9, 'x@example.com', '2026-04-01T00:00:00Z')",
       "negative price":       "INSERT INTO products VALUES (9, 'BAD-1', 'Bad', -1, NULL)",
       "unknown status":       "UPDATE orders SET status = 'shipped' WHERE id = 101",
       "order for no customer": "INSERT INTO orders VALUES (900, 999, 'pending', '2026-04-01T00:00:00Z', NULL)",
       "zero quantity":        "INSERT INTO order_items VALUES (104, 3, 0, 150)",
       "same product twice":   "INSERT INTO order_items VALUES (101, 1, 1, 850)",
       "delete a customer with orders": "DELETE FROM customers WHERE id = 1",
   }

   for name, sql in bad_writes.items():
       try:
           with con:
               con.execute(sql)
           print(f"ACCEPTED  {name}")
       except sqlite3.IntegrityError as err:
           print(f"REJECTED  {name:<32} {err}")
   ```

2. Run it: `python3 constraints_check.py`.

3. Save as `migration_check.py`. Migration 002 adds a loyalty tier and backfills `gold` for customers with 2 or more paid orders.

   ```python
   """Run migration 002 on a copy of the data, then check it did what it promised and nothing else."""
   import shutil
   import sqlite3

   MIGRATION_002 = """
   ALTER TABLE customers ADD COLUMN loyalty_tier TEXT NOT NULL DEFAULT 'basic';
   UPDATE customers SET loyalty_tier = 'gold'
    WHERE id IN (SELECT customer_id FROM orders WHERE status = 'paid'
                 GROUP BY customer_id HAVING COUNT(*) >= 2);
   """

   shutil.copy("shoplite.db", "shoplite_migrated.db")     # never practise on the only copy
   before = sqlite3.connect("shoplite.db")
   after = sqlite3.connect("shoplite_migrated.db")
   after.executescript(MIGRATION_002)

   def one(con, sql):
       return con.execute(sql).fetchone()[0]

   checks = {
       "row count unchanged":
           one(before, "SELECT COUNT(*) FROM customers") == one(after, "SELECT COUNT(*) FROM customers"),
       "new column exists":
           "loyalty_tier" in [r[1] for r in after.execute("PRAGMA table_info(customers)")],
       "no NULL tiers":
           one(after, "SELECT COUNT(*) FROM customers WHERE loyalty_tier IS NULL") == 0,
       "only customer 1 is gold":
           [r[0] for r in after.execute("SELECT id FROM customers WHERE loyalty_tier = 'gold'")] == [1],
       "old columns untouched":
           before.execute("SELECT id, email, full_name, country, created_at FROM customers ORDER BY id").fetchall()
           == after.execute("SELECT id, email, full_name, country, created_at FROM customers ORDER BY id").fetchall(),
   }
   for name, ok in checks.items():
       print(f"{'PASS' if ok else 'FAIL'}  {name}")
   ```

4. Run it: `python3 seed.py && python3 migration_check.py`.

**Verify**

Step 2:

```
REJECTED  duplicate email                  UNIQUE constraint failed: customers.email
REJECTED  missing full_name                NOT NULL constraint failed: customers.full_name
REJECTED  negative price                   CHECK constraint failed: price_cents >= 0
REJECTED  unknown status                   CHECK constraint failed: status IN ('pending', 'paid', 'cancelled')
REJECTED  order for no customer            FOREIGN KEY constraint failed
REJECTED  zero quantity                    CHECK constraint failed: qty > 0
REJECTED  same product twice               UNIQUE constraint failed: order_items.order_id, order_items.product_id
REJECTED  delete a customer with orders    FOREIGN KEY constraint failed
```

Step 4:

```
PASS  row count unchanged
PASS  new column exists
PASS  no NULL tiers
PASS  only customer 1 is gold
PASS  old columns untouched
```

**Break it**

- Run `python3 seed.py`, change `PRAGMA foreign_keys = ON` to `OFF` in `constraints_check.py`, and run it again. Two lines flip to `ACCEPTED`: `order for no customer` and `delete a customer with orders`. Any SQLite connection that forgets the pragma silently allows orphans. Change it back.
- In `migration_check.py`, change `HAVING COUNT(*) >= 2` to `>= 1` and run `python3 seed.py && python3 migration_check.py`. `only customer 1 is gold` turns to `FAIL`: the backfill rule is wrong, and only a check against the intended rule catches it.

---

## Lab 8: Test data: factories, cleanup and masking

**Goal:** create collision-free test data, clean it up, and mask personal data while keeping joins intact. `[2-4]`

**Setup:** `python3 seed.py`; the venv with `pytest`.

**Steps**

1. Save as `test_factory.py`. One database is shared by all tests in the session, like a shared test environment.

   ```python
   import sqlite3
   import uuid

   import pytest

   from seed import SCHEMA, SEED


   @pytest.fixture(scope="session")
   def con(tmp_path_factory):
       path = tmp_path_factory.mktemp("db") / "shared.db"   # one DB shared by all tests, like a real test env
       c = sqlite3.connect(path)
       c.executescript(SCHEMA + SEED)
       yield c
       c.close()


   @pytest.fixture
   def make_customer(con):
       run_id = uuid.uuid4().hex[:8]
       created = []

       def _make(country="US"):
           n = len(created) + 1
           email = f"qa+{run_id}-{n}@example.test"           # unique per test run, easy to find and delete
           with con:
               cur = con.execute(
                   "INSERT INTO customers (email, full_name, country, created_at) "
                   "VALUES (?, ?, ?, '2026-04-01T00:00:00Z')",
                   (email, f"QA {run_id} {n}", country),
               )
           created.append(cur.lastrowid)
           return cur.lastrowid

       yield _make

       with con:                                              # clean up only what this test created
           con.executemany("DELETE FROM customers WHERE id = ?", [(i,) for i in created])


   def test_two_customers_never_collide(make_customer, con):
       a, b = make_customer(), make_customer()
       emails = con.execute("SELECT email FROM customers WHERE id IN (?, ?)", (a, b)).fetchall()
       assert len(set(emails)) == 2


   def test_hardcoded_email_collides_with_seed(con):
       with pytest.raises(sqlite3.IntegrityError, match="UNIQUE"):
           with con:
               con.execute(
                   "INSERT INTO customers (email, full_name, created_at) "
                   "VALUES ('asha@example.com', 'Hardcoded', '2026-04-01T00:00:00Z')"
               )


   def test_cleanup_left_nothing_behind(con):
       leftovers = con.execute("SELECT COUNT(*) FROM customers WHERE email LIKE 'qa+%'").fetchone()[0]
       assert leftovers == 0
   ```

2. Run it: `.venv/bin/pytest -q test_factory.py`.

3. Save as `mask.py`:

   ```python
   """Copy shoplite.db to shoplite_masked.db and replace personal data, keeping ids and joins intact."""
   import hashlib
   import shutil
   import sqlite3

   shutil.copy("shoplite.db", "shoplite_masked.db")
   con = sqlite3.connect("shoplite_masked.db")

   def token(value: str) -> str:
       # Deterministic: the same input always gives the same output, so joins on email still line up.
       # Real masking would add a secret salt so nobody can rebuild the mapping by guessing emails.
       return hashlib.sha256(value.encode()).hexdigest()[:8]

   with con:
       rows = con.execute("SELECT id, email, full_name FROM customers").fetchall()
       for cid, email, name in rows:
           con.execute(
               "UPDATE customers SET email = ?, full_name = ? WHERE id = ?",
               (f"user_{token(email)}@example.test", f"Customer {cid}", cid),
           )

   for row in con.execute("SELECT id, email, full_name, country FROM customers ORDER BY id"):
       print(row)

   leaks = con.execute("SELECT COUNT(*) FROM customers WHERE email LIKE '%@example.com'").fetchone()[0]
   orphans = con.execute(
       "SELECT COUNT(*) FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE c.id IS NULL"
   ).fetchone()[0]
   print(f"unmasked emails left: {leaks}")
   print(f"orders without a customer: {orphans}")
   ```

4. Run it: `python3 mask.py`.

**Verify**

Step 2:

```
...                                                                      [100%]
3 passed
```

Step 4:

```
(1, 'user_ea4e36a8@example.test', 'Customer 1', 'IN')
(2, 'user_f871a76f@example.test', 'Customer 2', 'US')
(3, 'user_2e126283@example.test', 'Customer 3', 'SG')
(4, 'user_07e2f139@example.test', 'Customer 4', 'US')
(5, 'user_e245111f@example.test', 'Customer 5', None)
unmasked emails left: 0
orders without a customer: 0
```

The masked values are the same every run (deterministic), ids and countries are kept, and no order lost its customer.

**Break it:** in `test_factory.py`, delete the two cleanup lines after `yield _make` (the `with con:` line and the `executemany` line). Rerun: `test_cleanup_left_nothing_behind` fails with `assert 2 == 0`. The two customers from the first test leaked into the shared database, exactly what happens in a shared test environment when teardown is skipped. Put the lines back.

---

## Lab 9: ETL reconciliation

**Goal:** load a target table from the orders tables, then reconcile it with counts, sums, key differences, duplicates, NULLs and schema checks. `[2-4]` / `[4-5]`

**Setup:** `python3 seed.py`.

**Steps**

1. Save as `etl_check.py`:

   ```python
   """Load fact_sales from the orders tables, then reconcile target against source.
   Usage: python3 etl_check.py            (correct transform)
          python3 etl_check.py --buggy    (a transform with two common bugs)
   """
   import sqlite3
   import sys

   GOOD_TRANSFORM = """
   INSERT INTO fact_sales (order_id, order_date, customer_country, revenue_cents)
   SELECT o.id, date(o.created_at), COALESCE(c.country, 'UNKNOWN'), SUM(oi.qty * oi.unit_price_cents)
   FROM orders o
   JOIN customers c   ON c.id = o.customer_id
   JOIN order_items oi ON oi.order_id = o.id
   WHERE o.status <> 'cancelled'
   GROUP BY o.id;
   """

   # Bug 1: no GROUP BY, so an order with two line items becomes two rows.
   # Bug 2: joins payments, so an order paid in two parts is doubled.
   # Bug 3: drops orders from customers whose country is unknown.
   BUGGY_TRANSFORM = """
   INSERT INTO fact_sales (order_id, order_date, customer_country, revenue_cents)
   SELECT o.id, date(o.created_at), c.country, oi.qty * oi.unit_price_cents
   FROM orders o
   JOIN customers c    ON c.id = o.customer_id
   JOIN order_items oi ON oi.order_id = o.id
   LEFT JOIN payments p ON p.order_id = o.id
   WHERE o.status <> 'cancelled' AND c.country IS NOT NULL;
   """

   EXPECTED_COLUMNS = [("order_id", "INTEGER"), ("order_date", "TEXT"),
                       ("customer_country", "TEXT"), ("revenue_cents", "INTEGER")]

   con = sqlite3.connect("shoplite.db")
   con.executescript("""
   DROP TABLE IF EXISTS fact_sales;
   CREATE TABLE fact_sales (order_id INTEGER, order_date TEXT, customer_country TEXT, revenue_cents INTEGER);
   """)
   con.executescript(BUGGY_TRANSFORM if "--buggy" in sys.argv else GOOD_TRANSFORM)

   SOURCE = """
   SELECT o.id AS order_id, SUM(oi.qty * oi.unit_price_cents) AS revenue_cents
   FROM orders o JOIN order_items oi ON oi.order_id = o.id
   WHERE o.status <> 'cancelled' GROUP BY o.id
   """

   def one(sql):
       return con.execute(sql).fetchone()[0]

   results = []
   src_rows, tgt_rows = one(f"SELECT COUNT(*) FROM ({SOURCE})"), one("SELECT COUNT(*) FROM fact_sales")
   results.append(("row count", src_rows == tgt_rows, f"source={src_rows} target={tgt_rows}"))

   src_sum, tgt_sum = one(f"SELECT SUM(revenue_cents) FROM ({SOURCE})"), one("SELECT SUM(revenue_cents) FROM fact_sales")
   results.append(("revenue total", src_sum == tgt_sum, f"source={src_sum} target={tgt_sum}"))

   missing = [r[0] for r in con.execute(f"SELECT order_id FROM ({SOURCE}) EXCEPT SELECT order_id FROM fact_sales")]
   results.append(("no missing orders", not missing, f"missing={missing}"))

   extra = [r[0] for r in con.execute(f"SELECT order_id FROM fact_sales EXCEPT SELECT order_id FROM ({SOURCE})")]
   results.append(("no extra orders", not extra, f"extra={extra}"))

   dupes = con.execute("SELECT order_id, COUNT(*) FROM fact_sales GROUP BY order_id HAVING COUNT(*) > 1").fetchall()
   results.append(("no duplicate keys", not dupes, f"dupes={dupes}"))

   nulls = one("SELECT COUNT(*) FROM fact_sales WHERE customer_country IS NULL OR revenue_cents IS NULL")
   results.append(("no NULLs in required columns", nulls == 0, f"nulls={nulls}"))

   actual_cols = [(r[1], r[2]) for r in con.execute("PRAGMA table_info(fact_sales)")]
   results.append(("schema matches", actual_cols == EXPECTED_COLUMNS, f"columns={actual_cols}"))

   for name, ok, detail in results:
       print(f"{'PASS' if ok else 'FAIL'}  {name:<30} {detail}")
   sys.exit(0 if all(ok for _, ok, _ in results) else 1)
   ```

2. Run the correct transform, then the buggy one:

   ```bash
   python3 etl_check.py; echo "exit=$?"
   python3 etl_check.py --buggy; echo "exit=$?"
   ```

**Verify**

```
PASS  row count                      source=4 target=4
PASS  revenue total                  source=7200 target=7200
PASS  no missing orders              missing=[]
PASS  no extra orders                extra=[]
PASS  no duplicate keys              dupes=[]
PASS  no NULLs in required columns   nulls=0
PASS  schema matches                 columns=[('order_id', 'INTEGER'), ('order_date', 'TEXT'), ('customer_country', 'TEXT'), ('revenue_cents', 'INTEGER')]
exit=0

FAIL  row count                      source=4 target=6
FAIL  revenue total                  source=7200 target=6900
FAIL  no missing orders              missing=[105]
PASS  no extra orders                extra=[]
FAIL  no duplicate keys              dupes=[(101, 2), (102, 2), (104, 2)]
PASS  no NULLs in required columns   nulls=0
PASS  schema matches                 columns=[('order_id', 'INTEGER'), ('order_date', 'TEXT'), ('customer_country', 'TEXT'), ('revenue_cents', 'INTEGER')]
exit=1
```

Read the buggy run like an investigator. Order 105 is missing (bug 3, the country filter). 101 and 104 are duplicated by the missing GROUP BY (bug 1). 102 is duplicated by the payments join (bug 2). The revenue total is lower even though there are more rows, because a whole order went missing. Counts alone would say "6 rows, looks busy"; keys and sums tell the real story. The non-zero exit code is what makes this usable as a pipeline gate.

**Break it:** simulate schema drift. Change `revenue_cents INTEGER);` to `revenue_cents REAL);` in the `CREATE TABLE fact_sales` line and run `python3 etl_check.py`. Only one check fails:

```
FAIL  schema matches                 columns=[..., ('revenue_cents', 'REAL')]
```

Money stored as floating point is a classic upstream change that passes every value check on small data. Change it back.

---

## Lab 10: Transactions and isolation in PostgreSQL

**Goal:** watch READ COMMITTED and REPEATABLE READ behave differently with two concurrent sessions, and see a lost update blocked; then see `timestamp` vs `timestamptz`. `[2-4]` / `[4-5]`

**Setup:** Docker running. Start a throwaway PostgreSQL 16 (the password is a local lab value):

```bash
docker run -d --name shoplite-pg -e POSTGRES_PASSWORD=labpass -p 5433:5432 postgres:16-alpine
docker exec shoplite-pg pg_isready -U postgres
```

Wait until it prints `accepting connections`. All `psql` commands run inside the container, so you do not need `psql` installed.

Save as `pg_setup.sql`:

```sql
DROP TABLE IF EXISTS stock;
CREATE TABLE stock (sku text PRIMARY KEY, qty int NOT NULL CHECK (qty >= 0));
INSERT INTO stock VALUES ('MUG-1', 10);
```

Save as `session_a_rc.sql`:

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT qty AS first_read FROM stock WHERE sku = 'MUG-1';
SELECT pg_sleep(5);
SELECT qty AS second_read FROM stock WHERE sku = 'MUG-1';
COMMIT;
```

Save as `session_a_rr.sql`: the same file with `READ COMMITTED` replaced by `REPEATABLE READ`.

Save as `session_a_lost_update.sql`:

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT qty FROM stock WHERE sku = 'MUG-1';
SELECT pg_sleep(5);
UPDATE stock SET qty = qty - 1 WHERE sku = 'MUG-1';
COMMIT;
```

**Steps**

For each of the three session A files, do this (two terminals):

1. Reset: `docker exec -i shoplite-pg psql -U postgres -q < pg_setup.sql` (a `NOTICE` about the table not existing is normal the first time).
2. Terminal 1, session A: `docker exec -i shoplite-pg psql -U postgres < session_a_rc.sql` (then `_rr`, then `_lost_update`).
3. Terminal 2, within 5 seconds, session B: `docker exec shoplite-pg psql -U postgres -c "UPDATE stock SET qty = qty - 1 WHERE sku = 'MUG-1'"`
4. After A finishes: `docker exec shoplite-pg psql -U postgres -tAc "SELECT qty FROM stock"`

Then the time zone demo, in one session:

```bash
docker exec -i shoplite-pg psql -U postgres <<'SQL'
SET TIME ZONE 'UTC';
CREATE TEMP TABLE t (naive timestamp, aware timestamptz);
INSERT INTO t VALUES ('2026-03-01 00:30:00', '2026-03-01 00:30:00+00');
SELECT naive, aware, aware::date AS aware_day FROM t;
SET TIME ZONE 'America/New_York';
SELECT naive, aware, aware::date AS aware_day, (aware AT TIME ZONE 'UTC')::date AS utc_day FROM t;
SQL
```

**Verify**

READ COMMITTED, session A sees B's commit inside its own transaction:

```
 first_read
------------
         10
 second_read
-------------
           9
```

REPEATABLE READ, session A keeps its snapshot:

```
 first_read
------------
         10
 second_read
-------------
          10
```

Lost update attempt, REPEATABLE READ refuses to overwrite B's change:

```
ERROR:  could not serialize access due to concurrent update
ROLLBACK
```

Final `qty` is `9` in all three runs: B's decrement always lands, and in the third run A's is rejected instead of silently computing from a stale `10`. The application must catch this error and retry.

Time zone demo:

```
        naive        |         aware          | aware_day
---------------------+------------------------+------------
 2026-03-01 00:30:00 | 2026-03-01 00:30:00+00 | 2026-03-01

        naive        |         aware          | aware_day  |  utc_day
---------------------+------------------------+------------+------------
 2026-03-01 00:30:00 | 2026-02-28 19:30:00-05 | 2026-02-28 | 2026-03-01
```

`timestamptz` is one instant shown in the session's zone, so its "day" moves with the zone. `timestamp` never changes, because it has no zone at all, and every reader has to guess what it meant.

**Break it:** run the lost-update file with `READ COMMITTED` instead (edit the first line). This time session A's `UPDATE` succeeds and the final `qty` is `8`. Both decrements applied, because `qty = qty - 1` is computed at update time. Now imagine the app instead read `qty` (10), computed 9 in code, and wrote `SET qty = 9`: both sessions would write 9 and one sale would vanish. That is a lost update, and it is why "read, compute in code, write" needs a stronger isolation level, a row lock (`SELECT ... FOR UPDATE`) or an atomic `UPDATE`.

Clean up: `docker rm -f shoplite-pg`.
