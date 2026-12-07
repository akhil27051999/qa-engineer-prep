# API testing: labs

> Ten hands-on drills: curl, Playwright `request`, schema validation, pagination, negative tests in pytest, GraphQL, idempotency and webhooks, Pact contracts and Newman. Targets `[0-2]` to `[2-4]`, with Labs 8 and 9 reaching `[4-5]` topics.

Every lab here was run while writing this file. The expected outputs are copied from those runs.

Tested with: Node 26.7, `@playwright/test` 1.65.2, ajv 8.20.0, zod 4.6.7, graphql 17.1.0, `@pact-foundation/pact` 17.1.4, newman 6.2.3, Python 3.14, pytest 9.2.0, requests 2.34.2. Other recent versions should work; if output differs, check the version first.

Practice targets:

- `https://restful-booker.herokuapp.com`: a shared public API. Other people create and delete data on it, and it is reset from time to time. Ids in your output will differ.
- `https://jsonplaceholder.typicode.com`: read-only fake API. Writes are accepted but not saved.
- Local servers you create in Labs 7–9.

## One-time setup for all labs

```bash
mkdir api-labs && cd api-labs
npm init -y
npm i -D @playwright/test typescript ajv zod graphql @pact-foundation/pact newman @types/node
mkdir tests servers src
```

The `request` fixture does not open a browser, so you do not need `npx playwright install` for these labs.

Create `playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 0,
  reporter: 'list',
  use: {
    extraHTTPHeaders: { Accept: 'application/json' },
  },
});
```

For Lab 6 (Python):

```bash
python3 -m venv .venv
.venv/bin/pip install requests pytest
```

---

## Lab 1: HTTP by hand with curl

**Goal:** see methods, status codes, headers, caching, content negotiation and CORS with your own eyes before automating anything. `[0-2]`

**Setup:** a terminal with `curl` and `python3`.

**Steps**

1. Look at a response's status line and headers:

   ```bash
   curl -sS -i https://jsonplaceholder.typicode.com/posts/1 | grep -iE '^(HTTP|content-type|cache-control|etag)'
   ```

2. Ask "has it changed?" with the ETag from step 1:

   ```bash
   curl -sS -o /dev/null -w '%{http_code}\n' \
     -H 'If-None-Match: W/"124-yiKdLzqO5gfBrJFrcdJ8Yq0LGnU"' \
     https://jsonplaceholder.typicode.com/posts/1
   ```

3. Send a CORS preflight the way a browser would:

   ```bash
   curl -sS -i -X OPTIONS https://jsonplaceholder.typicode.com/posts \
     -H 'Origin: https://shoplite.example.com' \
     -H 'Access-Control-Request-Method: POST' | grep -iE '^(HTTP|access-control)'
   ```

4. Get a token, create a booking, and walk it through its life on restful-booker:

   ```bash
   B=https://restful-booker.herokuapp.com
   T=$(curl -sS -X POST $B/auth -H 'Content-Type: application/json' \
     -d '{"username":"admin","password":"password123"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
   ID=$(curl -sS -X POST $B/booking -H 'Content-Type: application/json' -H 'Accept: application/json' \
     -d '{"firstname":"Ada","lastname":"Lovelace","totalprice":120,"depositpaid":true,"bookingdates":{"checkin":"2027-01-10","checkout":"2027-01-12"},"additionalneeds":"Breakfast"}' \
     | python3 -c 'import sys,json;print(json.load(sys.stdin)["bookingid"])')
   echo "token=$T id=$ID"
   curl -sS -X PUT $B/booking/$ID -H 'Content-Type: application/json' -H 'Accept: application/json' -d '{}' -w ' %{http_code}\n'
   curl -sS $B/booking/$ID -H 'Accept: application/xml' -w ' %{http_code}\n'
   curl -sS -X DELETE $B/booking/$ID -H "Cookie: token=$T" -w ' %{http_code}\n'
   curl -sS -X DELETE $B/booking/$ID -H "Cookie: token=$T" -w ' %{http_code}\n'
   curl -sS $B/booking/$ID -w ' %{http_code}\n'
   ```

   The username and password are the public demo values that restful-booker documents for practice.

**Verify**

Step 1:

```
HTTP/2 200
content-type: application/json; charset=utf-8
cache-control: max-age=43200
etag: W/"124-yiKdLzqO5gfBrJFrcdJ8Yq0LGnU"
```

Step 2 prints `304`: not modified, no body sent.

Step 3:

```
HTTP/2 204
access-control-allow-credentials: true
access-control-allow-methods: GET,HEAD,PUT,PATCH,POST,DELETE
access-control-allow-origin: https://shoplite.example.com
```

Step 4 (token and id will differ):

```
token=93edffb8c1d8dad id=799
Forbidden 403
<?xml version='1.0'?>
<booking>
    <firstname>Ada</firstname>
    ...
</booking> 200
Created 201
Method Not Allowed 405
Not Found 404
```

Write down the surprises: `PUT` without a token gives `403` (the standard says `401`), delete gives `201`, and the second delete gives `405` rather than `404`.

**Break it:** in step 4, change the `POST /booking` header to `-H 'Accept: text/plain'` and run only that command. You get `I'm a Teapot 418`. Now put `Accept` back and remove the `Content-Type` header instead. curl then labels the JSON body as `application/x-www-form-urlencoded` (its default for `-d`), and the API answers `Internal Server Error 500`. What should it return for "I can't read your body"? (The standard answer is `415 Unsupported Media Type`, or `400`.) That is a bug report.

---

## Lab 2: First API tests with Playwright

**Goal:** assert status, headers and body with the `request` fixture. `[0-2]`

**Setup:** the one-time setup above.

**Steps:** create `tests/lab2-first.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

const BASE = 'https://jsonplaceholder.typicode.com';

test('GET /posts/1 returns the post', async ({ request }) => {
  const res = await request.get(`${BASE}/posts/1`);

  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('application/json');

  const body = await res.json();
  expect(body).toMatchObject({ id: 1, userId: 1 });
  expect(typeof body.title).toBe('string');
});

test('GET a missing post returns 404', async ({ request }) => {
  const res = await request.get(`${BASE}/posts/9999`);
  expect(res.status()).toBe(404);
});

test('POST /posts echoes the body and assigns an id', async ({ request }) => {
  const res = await request.post(`${BASE}/posts`, {
    data: { title: 'ShopLite launch', body: 'hello', userId: 1 },
  });

  expect(res.status()).toBe(201);
  const body = await res.json();
  expect(body).toEqual({ id: 101, title: 'ShopLite launch', body: 'hello', userId: 1 });
});
```

**Verify**

```bash
npx playwright test tests/lab2-first.spec.ts
```

```
  ✓  1 tests/lab2-first.spec.ts:5:1 › GET /posts/1 returns the post
  ✓  3 tests/lab2-first.spec.ts:16:1 › GET a missing post returns 404
  ✓  4 tests/lab2-first.spec.ts:21:1 › POST /posts echoes the body and assigns an id

  3 passed
```

**Break it:** change `toBe(201)` to `toBe(200)` in the last test. Read the failure: Playwright prints expected vs received. Then put it back and change `toEqual` to `toMatchObject` with an extra field `{ ..., draft: false }`. Explain why `toMatchObject` fails here but would pass if the *response* had an extra field.

---

## Lab 3: CRUD with auth on restful-booker

**Goal:** a full create, read, update, delete flow with a token, unique test data and cleanup. `[2-4]`

**Setup:** one-time setup.

**Steps:** create `tests/lab3-booking-crud.spec.ts`:

```ts
import { test, expect, APIRequestContext } from '@playwright/test';

test.use({ baseURL: 'https://restful-booker.herokuapp.com' });

// Public demo credentials published by restful-booker for practice.
const CREDS = { username: 'admin', password: 'password123' };

const newBooking = () => ({
  firstname: 'Ada',
  lastname: `Lab-${Date.now()}`,           // unique per run, so parallel runs don't collide
  totalprice: 120,
  depositpaid: true,
  bookingdates: { checkin: '2027-01-10', checkout: '2027-01-12' },
  additionalneeds: 'Breakfast',
});

async function getToken(request: APIRequestContext): Promise<string> {
  const res = await request.post('/auth', { data: CREDS });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.token, `auth failed: ${JSON.stringify(body)}`).toBeTruthy();
  return body.token;
}

test.describe('booking CRUD', () => {
  let token: string;
  let bookingId: number | undefined;

  test.beforeAll(async ({ request }) => {
    token = await getToken(request);
  });

  test.afterEach(async ({ request }) => {
    if (bookingId) {
      await request.delete(`/booking/${bookingId}`, { headers: { Cookie: `token=${token}` } });
      bookingId = undefined;
    }
  });

  test('create, read, update, delete one booking', async ({ request }) => {
    const payload = newBooking();

    // Create
    const created = await request.post('/booking', { data: payload });
    expect(created.status()).toBe(200);            // restful-booker returns 200, not 201
    const { bookingid, booking } = await created.json();
    bookingId = bookingid;
    expect(booking).toEqual(payload);

    // Read
    const read = await request.get(`/booking/${bookingid}`);
    expect(read.status()).toBe(200);
    expect(await read.json()).toEqual(payload);

    // Partial update needs auth
    const patched = await request.patch(`/booking/${bookingid}`, {
      headers: { Cookie: `token=${token}` },
      data: { totalprice: 150 },
    });
    expect(patched.status()).toBe(200);
    expect((await patched.json()).totalprice).toBe(150);

    // Delete
    const deleted = await request.delete(`/booking/${bookingid}`, {
      headers: { Cookie: `token=${token}` },
    });
    expect(deleted.status()).toBe(201);            // restful-booker returns 201 on delete
    bookingId = undefined;

    // Gone
    const gone = await request.get(`/booking/${bookingid}`);
    expect(gone.status()).toBe(404);
  });

  test('update without a token is rejected', async ({ request }) => {
    const created = await request.post('/booking', { data: newBooking() });
    bookingId = (await created.json()).bookingid;

    const res = await request.patch(`/booking/${bookingId}`, { data: { totalprice: 1 } });
    expect(res.status()).toBe(403);                // this API answers 403, not 401, for a missing token
  });
});
```

**Verify**

```bash
npx playwright test tests/lab3-booking-crud.spec.ts
```

```
  ✓  1 tests/lab3-booking-crud.spec.ts:40:3 › booking CRUD › create, read, update, delete one booking
  ✓  2 tests/lab3-booking-crud.spec.ts:75:3 › booking CRUD › update without a token is rejected

  2 passed
```

**Break it:** in the PATCH call of the first test, change the header to `Cookie: token=expired123`. The test fails with `Expected: 200, Received: 403`. Now ask: if this happened in CI, how would you tell "token expired" apart from "user lacks permission"? (This API gives you no way. That is a finding worth raising.)

---

## Lab 4: Schema validation with ajv and zod

**Goal:** validate every field of every item with one assertion. `[2-4]`

**Setup:** one-time setup.

**Steps:** create `tests/lab4-schema.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import Ajv from 'ajv';
import { z } from 'zod';

const BASE = 'https://jsonplaceholder.typicode.com';

const postSchema = {
  type: 'object',
  required: ['userId', 'id', 'title', 'body'],
  additionalProperties: false,
  properties: {
    userId: { type: 'integer', minimum: 1 },
    id: { type: 'integer', minimum: 1 },
    title: { type: 'string', minLength: 1 },
    body: { type: 'string' },
  },
} as const;

const ajv = new Ajv({ allErrors: true });
const validatePost = ajv.compile(postSchema);
const validatePostList = ajv.compile({ type: 'array', minItems: 1, items: postSchema });

test('every post matches the JSON Schema (ajv)', async ({ request }) => {
  const res = await request.get(`${BASE}/posts`);
  expect(res.status()).toBe(200);

  const body = await res.json();
  const ok = validatePostList(body);
  expect(ok, ajv.errorsText(validatePostList.errors)).toBe(true);
});

// The same contract written with zod. strict() rejects unknown keys.
const Post = z
  .object({
    userId: z.number().int().positive(),
    id: z.number().int().positive(),
    title: z.string().min(1),
    body: z.string(),
  })
  .strict();

test('a single post parses with zod', async ({ request }) => {
  const res = await request.get(`${BASE}/posts/1`);
  const parsed = Post.safeParse(await res.json());
  expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues)).toBe(true);
});
```

`validatePost` is compiled but not used above. Use it in the Break it step to validate a single object.

**Verify**

```bash
npx playwright test tests/lab4-schema.spec.ts
```

```
  ✓  1 tests/lab4-schema.spec.ts:23:1 › every post matches the JSON Schema (ajv)
  ✓  2 tests/lab4-schema.spec.ts:42:1 › a single post parses with zod

  2 passed
```

**Break it:** change `userId: { type: 'integer', minimum: 1 }` to `userId: { type: 'string' }` and rerun. The failure message lists every bad item:

```
Error: data/0/userId must be string, data/1/userId must be string, ... data/99/userId must be string
```

That is the point of `allErrors: true`: you see the whole blast radius in one run. Then put it back, remove `additionalProperties: false`, and test the schema against `{}` using `validatePost({})`. It still fails because of `required`. Remove `required` too and it passes. A schema with neither checks almost nothing.

---

## Lab 5: Pagination, filtering and sorting

**Goal:** prove pages have no gaps or repeats, and that filter and sort really work. `[2-4]`

**Setup:** one-time setup.

**Steps:** create `tests/lab5-pagination.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test.use({ baseURL: 'https://jsonplaceholder.typicode.com' });

const ids = (rows: Array<{ id: number }>) => rows.map((r) => r.id);

test('pages do not overlap and do not skip', async ({ request }) => {
  const limit = 10;
  const first = await request.get('/posts', { params: { _page: 1, _limit: limit } });
  const total = Number(first.headers()['x-total-count']);
  expect(total).toBe(100);

  const seen: number[] = [];
  const pages = Math.ceil(total / limit);
  for (let page = 1; page <= pages; page++) {
    const res = await request.get('/posts', { params: { _page: page, _limit: limit } });
    expect(res.status()).toBe(200);
    seen.push(...ids(await res.json()));
  }

  expect(seen).toHaveLength(total);                 // nothing skipped
  expect(new Set(seen).size).toBe(total);           // nothing repeated
});

test('a page past the end is empty, not an error', async ({ request }) => {
  const res = await request.get('/posts', { params: { _page: 11, _limit: 10 } });
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual([]);
});

test('Link header points to the next page', async ({ request }) => {
  const res = await request.get('/posts', { params: { _page: 2, _limit: 5 } });
  expect(res.headers()['link']).toContain('_page=3&_limit=5>; rel="next"');
});

test('filter returns only matching rows', async ({ request }) => {
  const res = await request.get('/posts', { params: { userId: 3 } });
  const rows = await res.json();
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) expect(row.userId).toBe(3);
});

test('sort by id desc is really descending', async ({ request }) => {
  const res = await request.get('/posts', { params: { _sort: 'id', _order: 'desc' } });
  const got = ids(await res.json());
  const expected = [...got].sort((a, b) => b - a);
  expect(got).toEqual(expected);
});
```

**Verify**

```bash
npx playwright test tests/lab5-pagination.spec.ts
```

```
  ✓  1 tests/lab5-pagination.spec.ts:7:1 › pages do not overlap and do not skip
  ✓  2 tests/lab5-pagination.spec.ts:25:1 › a page past the end is empty, not an error
  ✓  3 tests/lab5-pagination.spec.ts:31:1 › Link header points to the next page
  ✓  4 tests/lab5-pagination.spec.ts:36:1 › filter returns only matching rows
  ✓  5 tests/lab5-pagination.spec.ts:43:1 › sort by id desc is really descending

  5 passed
```

**Break it:** make the loop 0-based: `for (let page = 0; page < pages; page++)`. The first test fails on the uniqueness check, because this API treats `_page=0` as page 1, so ids 1–10 appear twice and 91–100 never appear. That is the classic pagination off-by-one, caught by checking the *set* of ids, not just the count.

---

## Lab 6: Negative tests in pytest

**Goal:** table-driven negative tests in Python, and a real finding: a 5xx on bad input. `[2-4]`

**Setup:** the Python venv from the one-time setup.

**Steps:** create `test_booking_negative.py` in the `api-labs` folder:

```python
import os
import uuid

import pytest
import requests

BASE = os.getenv("BOOKER_URL", "https://restful-booker.herokuapp.com")
HEADERS = {"Content-Type": "application/json", "Accept": "application/json"}


def valid_booking():
    return {
        "firstname": "Neg",
        "lastname": f"Test-{uuid.uuid4().hex[:8]}",
        "totalprice": 100,
        "depositpaid": True,
        "bookingdates": {"checkin": "2027-02-01", "checkout": "2027-02-03"},
        "additionalneeds": "None",
    }


@pytest.fixture(scope="session")
def token():
    r = requests.post(f"{BASE}/auth", json={"username": "admin", "password": "password123"}, timeout=15)
    r.raise_for_status()
    return r.json()["token"]


@pytest.fixture
def booking_id(token):
    r = requests.post(f"{BASE}/booking", json=valid_booking(), headers=HEADERS, timeout=15)
    assert r.status_code == 200
    bid = r.json()["bookingid"]
    yield bid
    requests.delete(f"{BASE}/booking/{bid}", cookies={"token": token}, timeout=15)


def test_bad_password_is_not_a_token():
    r = requests.post(f"{BASE}/auth", json={"username": "admin", "password": "wrong"}, timeout=15)
    # This API answers 200 with a reason instead of 401. Assert the body, and note it as a finding.
    assert r.status_code == 200
    assert r.json() == {"reason": "Bad credentials"}


@pytest.mark.parametrize("cookie", [None, "token=", "token=not-a-real-token"])
def test_update_without_valid_token_is_forbidden(booking_id, cookie):
    headers = dict(HEADERS)
    if cookie is not None:
        headers["Cookie"] = cookie
    r = requests.patch(f"{BASE}/booking/{booking_id}", json={"totalprice": 1}, headers=headers, timeout=15)
    assert r.status_code == 403


@pytest.mark.parametrize("bad_id", ["999999999", "abc", "-1"])
def test_unknown_or_malformed_id_is_404(bad_id):
    r = requests.get(f"{BASE}/booking/{bad_id}", headers=HEADERS, timeout=15)
    assert r.status_code == 404


@pytest.mark.parametrize("field", ["firstname", "lastname", "totalprice", "bookingdates"])
def test_missing_required_field_is_a_client_error(field):
    body = valid_booking()
    del body[field]
    r = requests.post(f"{BASE}/booking", json=body, headers=HEADERS, timeout=15)
    # A well-behaved API returns 400. Anything 5xx is a bug: the server crashed on bad input.
    assert r.status_code < 500, f"server error {r.status_code} when '{field}' is missing"
```

**Verify**

```bash
.venv/bin/pytest -q test_booking_negative.py
```

```
FAILED test_booking_negative.py::test_missing_required_field_is_a_client_error[firstname]
FAILED test_booking_negative.py::test_missing_required_field_is_a_client_error[lastname]
FAILED test_booking_negative.py::test_missing_required_field_is_a_client_error[totalprice]
FAILED test_booking_negative.py::test_missing_required_field_is_a_client_error[bookingdates]
4 failed, 7 passed
```

The 4 failures are the lab working. The practice API returns `500 Internal Server Error` for a missing required field. Write it up as a bug: steps, expected `400` with a message naming the field, actual `500`. In a real suite you would mark these `@pytest.mark.xfail(strict=True, reason="BUG-123")` so the suite is green but flips red when the bug is fixed and the marker should be removed.

**Break it:** add `"1.5"` to the `bad_id` list. On the day this lab was written, that case failed: `GET /booking/1.5` returned `200` with booking 1, because the id parser stops at the dot. (It depends on booking 1 existing on the shared server.) Decide which status the API should return and why.

---

## Lab 7: GraphQL errors inside a 200

**Goal:** see that GraphQL reports errors in the body while the status stays 200, and assert on `errors`. `[2-4]`

**Setup:** one-time setup (it installs `graphql`).

**Steps**

1. Create `servers/graphql-server.mjs`:

   ```js
   // Minimal GraphQL server for ShopLite products. Run: node servers/graphql-server.mjs
   import http from 'node:http';
   import { buildSchema, graphql } from 'graphql';

   const schema = buildSchema(`
     type Product { id: ID!, name: String!, price: Float!, stock: Int! }
     type Query { product(id: ID!): Product, products: [Product!]! }
     type Mutation { addProduct(name: String!, price: Float!): Product! }
   `);

   const products = [
     { id: '1', name: 'Mug', price: 8.5, stock: 10 },
     { id: '2', name: 'Tote bag', price: 12, stock: 0 },
   ];

   const rootValue = {
     product: ({ id }) => products.find((p) => p.id === id) ?? null,
     products: () => products,
     addProduct: ({ name, price }) => {
       if (price <= 0) throw new Error('price must be greater than 0');
       const p = { id: String(products.length + 1), name, price, stock: 0 };
       products.push(p);
       return p;
     },
   };

   http
     .createServer(async (req, res) => {
       if (req.method !== 'POST' || req.url !== '/graphql') {
         res.writeHead(404).end();
         return;
       }
       let raw = '';
       for await (const chunk of req) raw += chunk;
       const { query, variables } = JSON.parse(raw || '{}');
       const result = await graphql({ schema, source: query, rootValue, variableValues: variables });
       // Like most GraphQL servers, answer 200 even when result.errors is set.
       res.writeHead(200, { 'Content-Type': 'application/json' });
       res.end(JSON.stringify(result));
     })
     .listen(4000, () => console.log('GraphQL on http://localhost:4000/graphql'));
   ```

2. Start it in a second terminal: `node servers/graphql-server.mjs`.

3. Create `tests/lab7-graphql.spec.ts`:

   ```ts
   import { test, expect } from '@playwright/test';

   const URL = 'http://localhost:4000/graphql';

   test('query returns data and no errors', async ({ request }) => {
     const res = await request.post(URL, {
       data: { query: '{ product(id: "1") { id name price } }' },
     });
     expect(res.status()).toBe(200);
     const body = await res.json();
     expect(body.errors).toBeUndefined();
     expect(body.data.product).toEqual({ id: '1', name: 'Mug', price: 8.5 });
   });

   test('unknown field: 200 status but errors array is set', async ({ request }) => {
     const res = await request.post(URL, {
       data: { query: '{ product(id: "1") { id colour } }' },
     });
     expect(res.status()).toBe(200);                 // status alone says "fine"
     const body = await res.json();
     expect(body.errors[0].message).toContain('Cannot query field "colour"');
   });

   test('resolver error: data is null, error names the path', async ({ request }) => {
     const res = await request.post(URL, {
       data: {
         query: 'mutation Add($n: String!, $p: Float!) { addProduct(name: $n, price: $p) { id } }',
         variables: { n: 'Pen', p: -1 },
       },
     });
     expect(res.status()).toBe(200);
     const body = await res.json();
     expect(body.data).toBeNull();
     expect(body.errors[0]).toMatchObject({
       message: 'price must be greater than 0',
       path: ['addProduct'],
     });
   });
   ```

**Verify**

```bash
npx playwright test tests/lab7-graphql.spec.ts
curl -sS localhost:4000/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ product(id: \"1\") { id colour } }"}' -w ' %{http_code}\n'
```

```
  ✓  1 tests/lab7-graphql.spec.ts:5:1 › query returns data and no errors
  ✓  2 tests/lab7-graphql.spec.ts:15:1 › unknown field: 200 status but errors array is set
  ✓  3 tests/lab7-graphql.spec.ts:24:1 › resolver error: data is null, error names the path

  3 passed
{"errors":[{"message":"Cannot query field \"colour\" on type \"Product\".","locations":[{"line":1,"column":25}]}]} 200
```

**Break it:** in the first test, change the query to ask for `colour` instead of `price` and delete the `body.errors` line. Does the test still catch the problem? (It fails later, on `body.data` being undefined, with a confusing message.) Put the `errors` check back first so the failure says what went wrong.

---

## Lab 8: Idempotency keys, polling and signed webhooks

**Goal:** test three async-API behaviours against a local stub: idempotent `POST`, `202` + polling, and webhook signature checks. `[2-4]` / `[4-5]`

**Setup:** one-time setup.

**Steps**

1. Create `servers/orders-server.mjs`:

   ```js
   // ShopLite checkout-api stub: idempotency keys, async export jobs, signed webhooks.
   // Run: node servers/orders-server.mjs
   import http from 'node:http';
   import crypto from 'node:crypto';

   const WEBHOOK_SECRET = 'lab-secret';           // shared with the test, lab only
   const orders = new Map();                       // id -> order
   const byKey = new Map();                        // idempotency key -> { bodyHash, status, response }
   const jobs = new Map();                         // job id -> { status, readyAt, callbackUrl }

   const send = (res, status, body, headers = {}) => {
     res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
     res.end(JSON.stringify(body));
   };

   async function readJson(req) {
     let raw = '';
     for await (const chunk of req) raw += chunk;
     return { raw, json: raw ? JSON.parse(raw) : {} };
   }

   async function deliverWebhook(job) {
     const payload = JSON.stringify({ event: 'export.completed', jobId: job.id });
     const signature = crypto.createHmac('sha256', WEBHOOK_SECRET).update(payload).digest('hex');
     try {
       await fetch(job.callbackUrl, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json', 'X-Signature': signature },
         body: payload,
       });
     } catch (err) {
       console.error('webhook delivery failed', err.message);
     }
   }

   http
     .createServer(async (req, res) => {
       const url = new URL(req.url, 'http://localhost');

       if (req.method === 'POST' && url.pathname === '/orders') {
         const key = req.headers['idempotency-key'];
         if (!key) return send(res, 400, { error: 'Idempotency-Key header is required' });
         const { raw, json } = await readJson(req);
         const bodyHash = crypto.createHash('sha256').update(raw).digest('hex');
         const seen = byKey.get(key);
         if (seen) {
           if (seen.bodyHash !== bodyHash) {
             return send(res, 422, { error: 'Idempotency-Key reused with a different body' });
           }
           return send(res, seen.status, seen.response, { 'Idempotent-Replayed': 'true' });
         }
         const order = { id: `ord_${orders.size + 1}`, sku: json.sku, qty: json.qty };
         orders.set(order.id, order);
         byKey.set(key, { bodyHash, status: 201, response: order });
         return send(res, 201, order);
       }

       if (req.method === 'GET' && url.pathname === '/orders/count') {
         return send(res, 200, { count: orders.size });
       }

       if (req.method === 'POST' && url.pathname === '/exports') {
         const { json } = await readJson(req);
         const id = `job_${jobs.size + 1}`;
         const job = { id, status: 'pending', readyAt: Date.now() + 2000, callbackUrl: json.callbackUrl };
         jobs.set(id, job);
         setTimeout(() => {
           job.status = 'done';
           if (job.callbackUrl) deliverWebhook(job);
         }, 2000);
         return send(res, 202, { jobId: id }, { Location: `/exports/${id}` });
       }

       const m = url.pathname.match(/^\/exports\/(job_\d+)$/);
       if (req.method === 'GET' && m) {
         const job = jobs.get(m[1]);
         if (!job) return send(res, 404, { error: 'not found' });
         return send(res, 200, { jobId: job.id, status: job.status });
       }

       send(res, 404, { error: 'not found' });
     })
     .listen(4001, () => console.log('checkout-api stub on http://localhost:4001'));
   ```

2. Start it in a second terminal: `node servers/orders-server.mjs`.

3. Create `tests/lab8-async.spec.ts`:

   ```ts
   import { test, expect } from '@playwright/test';
   import http from 'node:http';
   import crypto from 'node:crypto';
   import { randomUUID } from 'node:crypto';

   test.use({ baseURL: 'http://localhost:4001' });

   test('same Idempotency-Key + same body creates one order', async ({ request }) => {
     const key = randomUUID();
     const body = { sku: 'MUG-1', qty: 2 };
     const before = (await (await request.get('/orders/count')).json()).count;

     const first = await request.post('/orders', { data: body, headers: { 'Idempotency-Key': key } });
     const retry = await request.post('/orders', { data: body, headers: { 'Idempotency-Key': key } });

     expect(first.status()).toBe(201);
     expect(retry.status()).toBe(201);
     expect(retry.headers()['idempotent-replayed']).toBe('true');
     expect((await retry.json()).id).toBe((await first.json()).id);

     const after = (await (await request.get('/orders/count')).json()).count;
     expect(after - before).toBe(1);
   });

   test('same key with a different body is rejected', async ({ request }) => {
     const key = randomUUID();
     await request.post('/orders', { data: { sku: 'MUG-1', qty: 1 }, headers: { 'Idempotency-Key': key } });
     const res = await request.post('/orders', { data: { sku: 'MUG-1', qty: 5 }, headers: { 'Idempotency-Key': key } });
     expect(res.status()).toBe(422);
   });

   test('async export: 202, then poll until done', async ({ request }) => {
     const start = await request.post('/exports', { data: {} });
     expect(start.status()).toBe(202);
     const location = start.headers()['location'];
     expect(location).toMatch(/^\/exports\/job_\d+$/);

     // Poll instead of sleeping a fixed time. Fails with a clear message after 10 s.
     await expect
       .poll(async () => (await (await request.get(location)).json()).status, {
         message: 'export job never reached done',
         intervals: [250, 500, 1000],
         timeout: 10_000,
       })
       .toBe('done');
   });

   test('webhook arrives with a valid HMAC signature', async ({ request }) => {
     const received: Array<{ body: string; signature: string }> = [];
     const receiver = http.createServer(async (req, res) => {
       let body = '';
       for await (const chunk of req) body += chunk;
       received.push({ body, signature: String(req.headers['x-signature']) });
       res.writeHead(204).end();
     });
     await new Promise<void>((resolve) => receiver.listen(4101, resolve));

     try {
       const start = await request.post('/exports', { data: { callbackUrl: 'http://localhost:4101/hook' } });
       const { jobId } = await start.json();

       await expect.poll(() => received.length, { timeout: 10_000 }).toBe(1);

       const { body, signature } = received[0];
       expect(JSON.parse(body)).toEqual({ event: 'export.completed', jobId });
       const expected = crypto.createHmac('sha256', 'lab-secret').update(body).digest('hex');
       expect(signature).toBe(expected);
     } finally {
       receiver.close();
     }
   });
   ```

**Verify**

```bash
npx playwright test tests/lab8-async.spec.ts
```

```
  ✓  1 tests/lab8-async.spec.ts:8:1 › same Idempotency-Key + same body creates one order
  ✓  2 tests/lab8-async.spec.ts:25:1 › same key with a different body is rejected
  ✓  3 tests/lab8-async.spec.ts:32:1 › async export: 202, then poll until done (2.8s)
  ✓  4 tests/lab8-async.spec.ts:48:1 › webhook arrives with a valid HMAC signature (2.9s)

  4 passed
```

**Break it:** in the server, delete the whole `if (seen) { ... }` block, restart it, and rerun. The first test fails on `idempotent-replayed` (undefined) and, if you remove that line, on `after - before` being 2: a retry created a duplicate order. Then put it back and change the export delay from `2000` to `15000` in both places. The polling test now fails with `export job never reached done` after 10 s, which is the message you want to see in a CI report instead of a bare timeout.

Senior extension: this stub is safe under concurrent retries only because Node runs one callback at a time and nothing is awaited between the "seen?" check and the write. A real service with a database needs a unique constraint on the key. Describe the test you would write for that.

---

## Lab 9: Consumer-driven contract with Pact

**Goal:** generate a pact from the consumer's tests, verify the provider against it, then break the provider and watch verification name the field. `[2-4]` / `[4-5]`

**Setup:** one-time setup. Set `PACT_DO_NOT_TRACK=true` in your shell to turn off Pact's anonymous usage tracking.

**Steps**

1. The consumer code, `src/catalog-client.ts`:

   ```ts
   // The consumer: ShopLite web app code that calls catalog-api.
   export interface Product {
     id: number;
     name: string;
     price: number;
   }

   export async function getProduct(baseUrl: string, id: number): Promise<Product> {
     const res = await fetch(`${baseUrl}/products/${id}`, { headers: { Accept: 'application/json' } });
     if (res.status === 404) throw new Error('product not found');
     if (!res.ok) throw new Error(`catalog-api error ${res.status}`);
     const body = await res.json();
     return { id: body.id, name: body.name, price: body.price };
   }
   ```

2. The consumer contract test, `tests/lab9-consumer.spec.ts`:

   ```ts
   import { test, expect } from '@playwright/test';
   import path from 'node:path';
   import { PactV3, MatchersV3 } from '@pact-foundation/pact';
   import { getProduct } from '../src/catalog-client';

   const { integer, string, decimal } = MatchersV3;

   const provider = new PactV3({
     consumer: 'shoplite-web',
     provider: 'catalog-api',
     dir: path.resolve(process.cwd(), 'pacts'),
     logLevel: 'warn',
   });

   test('get an existing product', async () => {
     provider
       .given('product 10 exists')
       .uponReceiving('a request for product 10')
       .withRequest({ method: 'GET', path: '/products/10', headers: { Accept: 'application/json' } })
       .willRespondWith({
         status: 200,
         headers: { 'Content-Type': 'application/json' },
         body: { id: integer(10), name: string('Mug'), price: decimal(8.5) },
       });

     await provider.executeTest(async (mockServer) => {
       const product = await getProduct(mockServer.url, 10);
       expect(product).toEqual({ id: 10, name: 'Mug', price: 8.5 });
     });
   });

   test('get a missing product', async () => {
     provider
       .given('product 99 does not exist')
       .uponReceiving('a request for product 99')
       .withRequest({ method: 'GET', path: '/products/99', headers: { Accept: 'application/json' } })
       .willRespondWith({ status: 404 });

     await provider.executeTest(async (mockServer) => {
       await expect(getProduct(mockServer.url, 99)).rejects.toThrow('product not found');
     });
   });
   ```

3. The provider, `servers/catalog-provider.mjs`:

   ```js
   // The provider: catalog-api.
   import http from 'node:http';

   export const products = new Map();

   export function createServer() {
     return http.createServer((req, res) => {
       const m = req.url.match(/^\/products\/(\d+)$/);
       if (req.method === 'GET' && m) {
         const p = products.get(Number(m[1]));
         if (!p) {
           res.writeHead(404).end();
           return;
         }
         res.writeHead(200, { 'Content-Type': 'application/json' });
         res.end(JSON.stringify(p));
         return;
       }
       res.writeHead(404).end();
     });
   }
   ```

4. Provider verification, `verify-provider.mjs` (in the project root):

   ```js
   // Provider verification: replay every interaction in the pact against the real provider.
   // Run: node verify-provider.mjs
   import path from 'node:path';
   import { Verifier } from '@pact-foundation/pact';
   import { createServer, products } from './servers/catalog-provider.mjs';

   const server = createServer().listen(4002);

   const verifier = new Verifier({
     provider: 'catalog-api',
     providerBaseUrl: 'http://localhost:4002',
     pactUrls: [path.resolve('pacts/shoplite-web-catalog-api.json')],
     stateHandlers: {
       'product 10 exists': async () => {
         products.set(10, { id: 10, name: 'Mug', price: 8.5 });
       },
       'product 99 does not exist': async () => {
         products.delete(99);
       },
     },
   });

   try {
     await verifier.verifyProvider();
     console.log('Pact verification passed');
   } catch (err) {
     console.error('Pact verification FAILED');
     process.exitCode = 1;
   } finally {
     server.close();
   }
   ```

5. Run the consumer side, then the provider side:

   ```bash
   export PACT_DO_NOT_TRACK=true
   npx playwright test tests/lab9-consumer.spec.ts
   ls pacts
   node verify-provider.mjs
   ```

**Verify**

```
  ✓  1 tests/lab9-consumer.spec.ts:15:1 › get an existing product
  ✓  2 tests/lab9-consumer.spec.ts:32:1 › get a missing product

  2 passed
shoplite-web-catalog-api.json

Verifying a pact between shoplite-web and catalog-api

  a request for product 10 (0s loading, 27ms verification)
     Given product 10 exists
    returns a response which
      has status code 200 (OK)
      includes headers
        "Content-Type" with value "application/json" (OK)
      has a matching body (OK)

  a request for product 99 (0s loading, 3ms verification)
     Given product 99 does not exist
    returns a response which
      has status code 404 (OK)
      has a matching body (OK)

Pact verification passed
```

You may also see a `WARN ... Existing pact is an older specification version (V3), and will be upgraded` line during the consumer run. It is harmless.

**Break it:** simulate a provider refactor. In `verify-provider.mjs`, change the state handler to `products.set(10, { id: 10, name: 'Mug', unitPrice: 8.5 });` and run `node verify-provider.mjs` again:

```
Failures:
1) Verifying a pact between shoplite-web and catalog-api Given product 10 exists - a request for product 10
    1.1) has a matching body
           $ -> Actual map is missing the following keys: price
There were 1 pact failures
Pact verification FAILED
```

The provider's build would go red, naming the consumer and the field, before anything is deployed. Compare that with how the same bug would look in an E2E test (a blank price on the product page).

---

## Lab 10: Run a Postman collection with Newman

**Goal:** run a collection with environment variables and chained requests from the command line, as you would in CI. `[0-2]`

**Setup:** one-time setup (it installs `newman`).

**Steps**

1. Create `booker.postman_collection.json`:

   ```json
   {
     "info": {
       "name": "restful-booker smoke",
       "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
     },
     "item": [
       {
         "name": "Auth",
         "request": {
           "method": "POST",
           "header": [{ "key": "Content-Type", "value": "application/json" }],
           "body": { "mode": "raw", "raw": "{\"username\":\"{{user}}\",\"password\":\"{{pass}}\"}" },
           "url": "{{baseUrl}}/auth"
         },
         "event": [{
           "listen": "test",
           "script": { "exec": [
             "pm.test('status 200', () => pm.response.to.have.status(200));",
             "const body = pm.response.json();",
             "pm.test('token returned', () => pm.expect(body.token).to.be.a('string'));",
             "pm.collectionVariables.set('token', body.token);"
           ]}
         }]
       },
       {
         "name": "Create booking",
         "request": {
           "method": "POST",
           "header": [
             { "key": "Content-Type", "value": "application/json" },
             { "key": "Accept", "value": "application/json" }
           ],
           "body": { "mode": "raw", "raw": "{\"firstname\":\"Newman\",\"lastname\":\"Run\",\"totalprice\":50,\"depositpaid\":false,\"bookingdates\":{\"checkin\":\"2027-03-01\",\"checkout\":\"2027-03-02\"}}" },
           "url": "{{baseUrl}}/booking"
         },
         "event": [{
           "listen": "test",
           "script": { "exec": [
             "pm.test('status 200', () => pm.response.to.have.status(200));",
             "pm.test('has bookingid', () => pm.expect(pm.response.json().bookingid).to.be.a('number'));",
             "pm.collectionVariables.set('bookingId', pm.response.json().bookingid);"
           ]}
         }]
       },
       {
         "name": "Delete booking",
         "request": {
           "method": "DELETE",
           "header": [{ "key": "Cookie", "value": "token={{token}}" }],
           "url": "{{baseUrl}}/booking/{{bookingId}}"
         },
         "event": [{
           "listen": "test",
           "script": { "exec": ["pm.test('status 201', () => pm.response.to.have.status(201));"] }
         }]
       }
     ],
     "variable": [
       { "key": "token", "value": "" },
       { "key": "bookingId", "value": "" }
     ]
   }
   ```

2. Create `booker.postman_environment.json`:

   ```json
   {
     "name": "practice",
     "values": [
       { "key": "baseUrl", "value": "https://restful-booker.herokuapp.com", "enabled": true },
       { "key": "user", "value": "admin", "enabled": true },
       { "key": "pass", "value": "password123", "enabled": true }
     ]
   }
   ```

**Verify**

```bash
npx newman run booker.postman_collection.json -e booker.postman_environment.json --reporters cli
```

The run ends with a summary table:

```
│              iterations │                   1 │                  0 │
│                requests │                   3 │                  0 │
│            test-scripts │                   3 │                  0 │
│      prerequest-scripts │                   0 │                  0 │
│              assertions │                   5 │                  0 │
```

The right-hand column is failures. Add `--reporters cli,junit --reporter-junit-export results/newman.xml` to get a JUnit file your CI can display. Newman exits non-zero when any assertion fails, which is what makes it usable as a CI gate.

**Break it:** in the environment file, change `pass` to `wrong`. The summary shows 2 failed assertions: `token returned` (the API sent `{"reason":"Bad credentials"}` with status 200, so `status 200` still passed) and `status 201` on `Delete booking`, which got `403 Forbidden` because the saved token is not valid. Note how one root cause produced several failures, and how chained collections make every later request depend on the first. That is the main reason large Postman suites get hard to debug.
