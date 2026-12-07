# 06 How would you test a REST API for creating orders?

> Test design for `POST /api/orders`: contract, validation, auth, idempotency, side effects and performance. No UI at all. Targets `[2-4]` most.

## The prompt

> "Our `orders-api` has an endpoint `POST /api/orders`. It takes a customer ID, a list of items with product ID and quantity, and a shipping address. It returns 201 with the order. There's no UI yet. How would you test it?"

Example request the interviewer might show:

```json
{
  "customerId": "c_1001",
  "items": [{ "productId": "p_42", "quantity": 2 }],
  "shippingAddress": { "line1": "1 Test Street", "city": "Sampletown", "postcode": "AB1 2CD", "country": "GB" }
}
```

## Clarifying questions to ask

1. Is there an OpenAPI (Swagger) spec? Is it the source of truth?
2. How is the caller authenticated (bearer token, API key)? Can a customer create an order for another customer ID?
3. Who calculates prices: the server from the product ID, or the client sends prices?
4. Does creating an order reserve stock, charge a card, send an email, publish an event?
5. Is there an `Idempotency-Key` header so retries don't create duplicates?
6. Limits: max items per order, max quantity per line?
7. What status codes are expected for each error (400 vs 422, 409 for out of stock)?
8. Expected load and latency target?
9. Versioning: `/v1/`? Who else calls this API (mobile apps, partners)?

<details><summary>Risk map</summary>

| Risk | Impact | Notes |
|---|---|---|
| Duplicate orders on client retry | Critical | Network timeouts are normal |
| Customer A creates or reads orders as customer B | Critical | Broken object-level authorization is a top API risk in the OWASP API Security Top 10 |
| Client-sent prices trusted | Critical | Free goods |
| Stock oversold under concurrency | High | Two orders for the last item |
| Breaking change for existing clients | High | Renamed field breaks the mobile app |
| Partial failure: order saved but event or email missing | Medium | Downstream systems disagree |
| Unhelpful 500s on bad input | Medium | Hard to debug for consumers |

</details>

<details><summary>Test ideas</summary>

**Functional**

- Valid request returns `201`, a `Location` header (if REST conventions are followed), and a body matching the schema.
- `GET /api/orders/{id}` returns the same order.
- Total is computed by the server from current prices.
- Stock decreases by the ordered quantity.
- An `OrderCreated` event is published once; confirmation email queued once.

**Negative and edge**

- Missing each required field, one at a time.
- Wrong types: `quantity: "2"`, `quantity: 2.5`, `items: {}`.
- Empty `items` array; duplicate product IDs in one order (merge or reject?).
- Unknown product ID; deleted product; product not for sale in the shipping country.
- Malformed JSON; wrong `Content-Type`; empty body; very large body.
- Unknown extra fields (ignored or rejected? Must not be saved blindly: mass assignment, for example `"status": "paid"`).
- Unicode and very long strings in address fields.

**Boundary values** (example limits: quantity 1–99, max 50 lines, line1 max 100 characters)

| Field | Values |
|---|---|
| `quantity` | 0, 1, 99, 100, −1, 2147483648 (just over 32-bit int max) |
| `items` count | 0, 1, 50, 51 |
| `line1` length | 0, 1, 100, 101 |
| Stock | ordering exactly the remaining stock; remaining + 1 |

**Security**

- No token: `401`. Expired or tampered token: `401`. Valid token for another customer's `customerId`: `403` (or the server ignores `customerId` and uses the token's identity).
- `GET` another customer's order ID: `403`/`404`, never the data.
- Client-sent `price` or `total` fields are ignored.
- Injection strings in text fields stored and returned safely.
- Rate limit per client.
- Error bodies don't leak stack traces or SQL.

**Performance**

- Latency at expected load (p95 against an agreed target) in staging.
- Concurrency: 50 parallel orders for a product with stock 10 gives exactly 10 successes.
- Behaviour when a dependency (stock service, database) is slow: timeouts and clear errors, no thread pile-up.

**Accessibility**

- Not applicable directly to an API, but error messages should be human-readable because they will be shown in UIs, and field names in errors let UIs link the error to the right input.

**Compatibility**

- Contract tests with each consumer (mobile app versions, web) so a field rename is caught before release.
- Backward compatibility: old request shape still accepted for the supported period.

**Data**

- Database row matches the response; created timestamp in UTC; money stored as integer minor units or decimal, not float.
- Idempotency: same `Idempotency-Key` and same body returns the original order; same key with a different body returns an error (often `409` or `422`).

</details>

<details><summary>What to automate, at which level, and why</summary>

| Level | What | Why |
|---|---|---|
| Unit | Validation rules, price calculation, idempotency key store | Fast, many cases |
| API (Playwright `request` or pytest + requests) | Everything in the sample table: schema, status codes, auth matrix, boundaries, idempotency | This *is* the product; API tests are the main layer here |
| Contract (consumer-driven, e.g. Pact) | Each consumer's expectations | Catches breaking changes per consumer |
| Concurrency / load | Parallel order creation for low stock; latency at load (k6, JMeter or similar, against staging only) | Bugs that single-request tests can't see |

Validate responses against the OpenAPI schema in every API test (for example with a JSON schema validator such as `ajv`), so new fields or type changes are caught automatically.

</details>

<details><summary>Sample test cases</summary>

| ID | Title | Request | Expected |
|---|---|---|---|
| API-01 | Create order | Valid body, valid token | `201`; body matches schema; total from server prices |
| API-02 | Missing items | `items` omitted | `400`/`422` with field name `items` in the error |
| API-03 | Quantity boundary | `quantity: 100` | `400`/`422`; `99` gives `201` |
| API-04 | Other customer | Token for c_1001, body `customerId: c_2002` | `403` or order created for c_1001 only |
| API-05 | Price ignored | Body includes `"price": 0.01` | Total uses catalogue price |
| API-06 | Idempotent retry | Same `Idempotency-Key` twice | Same order ID both times; one order in DB |
| API-07 | Key reused with new body | Same key, different items | Error (`409`/`422`); no new order |
| API-08 | Last item race | Stock 1, two parallel requests | One `201`, one `409`; stock 0, not −1 |

</details>

<details><summary>Playwright snippet: idempotent retry</summary>

Targets the made-up `orders-api` (set `baseURL` and an `Authorization` header via `extraHTTPHeaders` in `playwright.config.ts`).

```ts
import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const body = {
  customerId: 'c_1001',
  items: [{ productId: 'p_42', quantity: 2 }],
  shippingAddress: {
    line1: '1 Test Street',
    city: 'Sampletown',
    postcode: 'AB1 2CD',
    country: 'GB',
  },
};

test('same idempotency key twice creates one order', async ({ request }) => {
  const key = randomUUID();

  const first = await request.post('/api/orders', { data: body, headers: { 'Idempotency-Key': key } });
  expect(first.status()).toBe(201);
  const firstOrder = (await first.json()) as { id: string };

  const second = await request.post('/api/orders', { data: body, headers: { 'Idempotency-Key': key } });
  expect([200, 201]).toContain(second.status());
  const secondOrder = (await second.json()) as { id: string };

  expect(secondOrder.id).toBe(firstOrder.id);

  const list = await request.get('/api/orders', { params: { customerId: 'c_1001', idempotencyKey: key } });
  const orders = (await list.json()) as { items: unknown[] };
  expect(orders.items).toHaveLength(1);
});
```

The list filter by `idempotencyKey` is an assumption about this API; in practice you may check the database directly or count orders before and after.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: Status codes for valid and invalid input, required fields, boundary values for quantity, schema of the response.
- `[2-4]`: Auth matrix (none, expired, other user), server-side pricing, mass assignment, idempotency, side effects (stock, events, emails), schema validation in every test, data checks in the database.
- `[4-5]`: Contract testing with consumers, versioning and deprecation policy, concurrency and load plans, observability (can we trace one order across services?), and where API tests run in the pipeline.

</details>
