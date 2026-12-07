# 11 Race condition on concurrent inventory update

> During a limited product drop, many buyers checked stock at the same moment and the shop sold more items than it had. Covers race conditions, check-then-act bugs, database locking, concurrency tests and why sequential tests can't find this. Targets `[4-5]` most.

## The bug report

ShopLite runs a limited "drop": **500 pairs** of a sneaker go on sale on **2026-11-27 at 12:00 UTC**. `inventory-service` owns stock; `checkout-api` calls it when an order is placed.

- About **41,000** shoppers are waiting when the drop opens. It sells out in **94 seconds**.
- **2026-11-27 12:20 UTC**: the warehouse reports the stock count for the sneaker is **−38**.
- **538** orders were confirmed and paid for **500** pairs. **38** customers received a confirmation email, then a cancellation the next day.
- Several of the 38 post screenshots of "Order confirmed" followed by "Sorry, we've cancelled your order" on social media.

## Before you open the answers: how would testing have caught this?

1. Describe the steps inventory takes when an order arrives. Where is the gap between "check" and "change"?
2. Why do tests that place one order at a time never find this?
3. What database feature makes "check and decrement" a single safe step?
4. How would you write an automated test that sends many orders for the same item at once?
5. Concurrency bugs are timing-dependent. How do you make a test for them trustworthy?

<details><summary>Investigation</summary>

1. **Count the orders.** 538 orders with status `confirmed` for the SKU. Stock in the database is −38. So every confirmed order did decrement, but more passed the stock check than there was stock.
2. **Read the code path.**
   ```ts
   const { stock } = await db.one('SELECT stock FROM inventory WHERE sku = $1', [sku]);
   if (stock < qty) throw new OutOfStockError(sku);
   await db.none('UPDATE inventory SET stock = stock - $1 WHERE sku = $2', [qty, sku]);
   ```
   The check and the update are two separate statements, not in a transaction and with no lock.
3. **Replay the timing.** Request logs show bursts of 30–60 order requests for the SKU within the same 10 ms in the final second of stock. Several read `stock = 1` before any of them wrote.
4. **Confirm by hand** with two database sessions (PostgreSQL, default `READ COMMITTED` isolation):
   ```sql
   -- Session A                                   -- Session B
   SELECT stock FROM inventory WHERE sku = 'X';  -- 1
                                                  SELECT stock FROM inventory WHERE sku = 'X';  -- 1
   UPDATE inventory SET stock = stock - 1 WHERE sku = 'X';  -- stock 0
                                                  UPDATE inventory SET stock = stock - 1 WHERE sku = 'X';  -- stock -1
   ```
   Both sessions passed the check. Stock ends at −1.

</details>

<details><summary>Root cause</summary>

A **check-then-act race condition**: two or more requests check a shared value, all see "enough", then all act on it. Each request is correct on its own; together they are wrong. This only shows up when requests overlap in time, which during a drop is nearly all of them.

Fixes, from simplest:

1. **Conditional update** that checks and decrements in one atomic statement, and treat "0 rows updated" as out of stock:
   ```sql
   UPDATE inventory
   SET stock = stock - $1
   WHERE sku = $2 AND stock >= $1;
   -- 1 row updated  = reserved
   -- 0 rows updated = out of stock
   ```
   In PostgreSQL, if two such updates hit the same row, the second waits for the first to commit, then re-checks the `WHERE` condition against the new value.
2. **Explicit row lock** in a transaction with `SELECT ... FOR UPDATE`, when more logic must run between the check and the write.
3. **Safety net** at the database: `CHECK (stock >= 0)`, so even a future bug fails loudly instead of overselling.

</details>

<details><summary>Why tests missed it</summary>

- **Every test was sequential.** Functional tests placed one order, then checked stock. A race needs at least two requests in flight at once.
- **Unit tests mocked the database.** A mock repository returns values instantly and in order, so it can never interleave.
- **The load test checked speed, not correctness.** A load test ran before the drop, but against a SKU with 100,000 units and only measured response time. It never ran stock down to zero under load, and never compared orders with stock afterwards.
- **Test environment had one app instance** with a small connection pool, which reduced overlap even when tests did run in parallel.

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. API concurrency test: many buyers, few items.** Runs against the scenario app's test environment, which has a test-only endpoint to set stock.

```ts
import { test, expect } from '@playwright/test';

test.describe.configure({ retries: 0 }); // a retry would hide an intermittent pass

test('20 buyers racing for 5 items: exactly 5 succeed and stock ends at 0', async ({ request }) => {
  const sku = 'SNEAKER-DROP-TEST';
  await request.put(`/api/test-support/inventory/${sku}`, { data: { stock: 5 } });

  const attempts = Array.from({ length: 20 }, (_, i) =>
    request.post('/api/orders', { data: { customerId: `qa-buyer-${i}`, items: [{ sku, qty: 1 }] } }),
  );
  const statuses = (await Promise.all(attempts)).map((r) => r.status());

  expect(statuses.filter((s) => s === 201)).toHaveLength(5);
  expect(statuses.filter((s) => s === 409)).toHaveLength(15);

  const inventory = await (await request.get(`/api/inventory/${sku}`)).json();
  expect(inventory.stock).toBe(0);
});
```

Run it many times, because a race may not show on every run:

```bash
npx playwright test tests/inventory-race.spec.ts --repeat-each=50 --workers=4
```

A single passing run proves little; 50 passing runs with the buggy code removed, and failures with it restored, prove the test works. Always check that the test fails against the old code.

**2. Deterministic database-level test.** Open two connections, run the two-session sequence from the investigation in a fixed order, and assert stock never goes below zero. This removes timing luck completely.

**3. Correctness checks inside the load test.** Run the drop rehearsal against a local or dedicated test environment (never a public site), with stock set to a small number. After the run, assert: confirmed orders = starting stock, and final stock = 0.

**4. Data check in production** after every drop:

```sql
SELECT sku, stock FROM inventory WHERE stock < 0;  -- must return no rows
```

</details>

<details><summary>Postmortem</summary>

### Postmortem: Limited drop oversold by 38 units

**Date of incident:** 2026-11-27  
**Status:** Final  
**Severity:** SEV2 (orders confirmed that could not be fulfilled)  
**Author role:** QA lead, commerce platform

#### Summary

`inventory-service` checked stock and decremented it in two separate steps. During a 500-unit drop with heavy concurrent demand, 538 orders passed the check. 38 confirmed orders were cancelled. Stock reservation now uses a single conditional update, with a database constraint as a safety net and concurrency tests in CI.

#### User impact

- 38 customers received a confirmation, were charged, then had their order cancelled and refunded.
- Each received an apology and a $25 voucher.
- Public complaints on social media about the drop.

#### Detection

Warehouse stock check, 20 minutes after the drop. No alert on negative stock.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-11-20 | Pre-drop load test run on a high-stock SKU; response times pass |
| 2026-11-27 12:00:00 | Drop opens |
| 2026-11-27 12:01:34 | Product shows sold out |
| 2026-11-27 12:20 | Warehouse reports stock of −38 |
| 2026-11-27 12:45 | Incident declared; product listing locked |
| 2026-11-27 15:30 | Race confirmed with two-session replay |
| 2026-11-28 10:00 | 38 orders cancelled and refunded; customers contacted |
| 2026-12-02 10:00 | Conditional update, `CHECK (stock >= 0)` and concurrency tests deployed |

#### Root cause

A check-then-act race: stock was read, compared and decremented in separate statements without a lock or atomic condition. Concurrent requests all passed the check before any write.

#### Why testing missed it

- All functional tests were sequential.
- Unit tests mocked the database.
- The load test used high stock and checked only latency, not correctness.
- The test environment had low real concurrency.

#### What went well

- Payments and orders were consistent, so cancellations and refunds were straightforward.
- Request logs had enough timing detail to prove the race.

#### What went poorly

- No database constraint to stop negative stock.
- No alert on negative stock or on confirmed orders exceeding allocation.
- A high-risk event (a drop) had no specific test plan.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | API concurrency test (N buyers, M < N items) in CI, run with `--repeat-each` | Test gap | SDET | P1 |
| 2 | Deterministic two-connection database test for stock reservation | Test gap | Backend engineer | P1 |
| 3 | `CHECK (stock >= 0)` constraint on inventory | Tooling | Backend engineer | P1 |
| 4 | Load tests for drops run stock to zero and assert orders = stock | Test gap | Performance engineer | P1 |
| 5 | Alert on negative stock and on confirmed orders > allocated stock | Tooling | SRE | P2 |
| 6 | Review checklist item: "can two requests change this at the same time?" for shared counters | Process | Engineering manager | P2 |

#### Lessons for the wider team

Any "check, then change" on shared data is a race unless the database makes it atomic. Test it with concurrent requests and confirm the test fails on the old code.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You say "what if two people buy the last item at the same time?" and suggest testing it, even manually with two browsers. You check stock after the test, not only the order screens.
- `[2-4]`: You name the race (check-then-act), write a parallel API test with `Promise.all`, run it repeatedly, and know mocks hide concurrency bugs. You suggest a conditional `UPDATE ... WHERE stock >= qty`.
- `[4-5]`: You compare conditional updates, `SELECT ... FOR UPDATE` and constraints, design a deterministic DB-level test, add correctness assertions to load tests, insist a concurrency test must be shown to fail on the old code, and add monitoring for invariants like "stock is never negative".

</details>
