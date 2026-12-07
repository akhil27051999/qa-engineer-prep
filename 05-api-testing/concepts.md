# API testing: concepts

> How HTTP APIs work and what to test about them: HTTP semantics, REST design, auth, schemas, contracts, GraphQL, async APIs and mocking. Targets `[2-4]` most, with `[0-2]` foundations and `[4-5]` strategy in every section.

Examples use a made-up shop, **ShopLite**, with services such as `checkout-api` and `catalog-api`. Runnable versions of most ideas are in [labs.md](labs.md).

---

## 1. HTTP for testers

### The idea

Every API call is one **request** and one **response**. Both have a start line, headers and an optional body.

```
REQUEST                                         RESPONSE
POST /booking HTTP/1.1                          HTTP/1.1 200 OK
Host: restful-booker.herokuapp.com              Content-Type: application/json; charset=utf-8
Content-Type: application/json   <- what I send ETag: W/"aa-+zxm..."
Accept: application/json         <- what I want Cache-Control: ...
Cookie: token=abc123             <- who I am
                                                {"bookingid": 684, "booking": {...}}
{"firstname": "Ada", ...}
```

A tester reads four things on every response: **status code**, **headers**, **body**, and **time taken**. Most API bugs show up in one of these four.

### Methods, safety and idempotency

Two properties from the HTTP standard (RFC 9110) decide what a client may retry and what a test may repeat.

- **Safe**: the method does not change server state. A crawler or a retry can call it freely.
- **Idempotent**: sending the same request once or ten times leaves the server in the same state. The *response* may differ (the second `DELETE` may return 404), but the *state* does not.

| Method | Typical use | Safe | Idempotent | What to test |
|---|---|---|---|---|
| `GET` | Read | Yes | Yes | Body, filters, 404 for missing, no side effects |
| `HEAD` | Headers only | Yes | Yes | Same headers as `GET`, no body |
| `OPTIONS` | Ask what is allowed, CORS preflight | Yes | Yes | `Allow` / `Access-Control-*` headers |
| `POST` | Create, or "do an action" | No | **No** | One resource per call, duplicate handling, idempotency keys |
| `PUT` | Replace the whole resource | No | Yes | Missing fields are cleared, repeat gives same state |
| `PATCH` | Change part of a resource | No | Not by default | Only named fields change, others untouched |
| `DELETE` | Remove | No | Yes | Gone afterwards, second call is harmless |

Real APIs do not always follow the table. On restful-booker, a second `DELETE` of the same booking returns `405 Method Not Allowed` (seen in [Lab 1](labs.md#lab-1-http-by-hand-with-curl)). That is still idempotent for state, but a client that treats 405 as a failure will raise a false alarm.

### Status codes and which to assert

| Range | Meaning | The ones you meet most |
|---|---|---|
| 2xx | Success | `200 OK`, `201 Created` (+ `Location`), `202 Accepted` (async), `204 No Content` |
| 3xx | Go elsewhere / use cache | `301`/`308` moved, `304 Not Modified` |
| 4xx | The client got it wrong | `400` bad input, `401` not authenticated, `403` not allowed, `404` not found, `405` method not allowed, `406` cannot produce the `Accept` type, `409` conflict, `412` precondition failed, `415` unsupported `Content-Type`, `422` valid JSON but invalid meaning, `429` too many requests |
| 5xx | The server got it wrong | `500` crash, `502`/`504` a proxy could not reach or wait for the app, `503` unavailable |

Rules for assertions:

1. **Assert the exact code, not "is 2xx".** `201` vs `200` is part of the contract. Clients branch on it.
2. **A 5xx on bad input is always a bug.** Bad input should be a 4xx. The negative-test lab finds exactly this on a public practice API: a missing required field returns `500` instead of `400` ([Lab 6](labs.md#lab-6-negative-tests-in-pytest)).
3. **Assert the error body too.** A `400` with no message is a usability bug for every client team.
4. **Document surprises.** restful-booker returns `200` for create, `201` for delete, and `200 {"reason":"Bad credentials"}` for a wrong password. Your tests should match what the API really does *and* you should raise the mismatch with the team.

### Headers that matter to testers

| Header | Direction | Why you care |
|---|---|---|
| `Content-Type` | both | What the body is. Send JSON with the wrong type and many servers reply `400` or `415` |
| `Accept` | request | What you want back. restful-booker answers `418 I'm a Teapot` to `Accept: text/plain` on create |
| `Authorization` | request | `Basic ...` or `Bearer ...` credentials |
| `Location` | response | URL of the new resource after `201`, or of the job after `202` |
| `Cache-Control`, `ETag`, `Last-Modified` | response | Caching rules (below) |
| `Retry-After` | response | How long to wait after `429` or `503` |
| `X-Request-Id` / `traceparent` | both | Ties your test to server logs. Log it on every failure |

### Caching

A response can be reused instead of fetched again. The server says how with `Cache-Control` (for example `max-age=43200` means "fresh for 12 hours"). With an `ETag`, the client can ask "has it changed?" by sending `If-None-Match: <etag>`. If not changed, the server answers `304 Not Modified` with no body.

```
client                     server
  | GET /posts/1             |
  |------------------------->|
  | 200, ETag: W/"124-yiK.." |
  |<-------------------------|
  | GET /posts/1             |
  | If-None-Match: W/"124-.."|
  |------------------------->|
  | 304 Not Modified         |   (no body: use your copy)
  |<-------------------------|
```

What to test: a changed resource gets a new `ETag`; private data is never cached by shared caches (`Cache-Control: private` or `no-store`); a stale cache after an update is a bug class of its own ("I saved my profile but still see the old name").

### Content negotiation

The client says what it can read (`Accept`) and what it is sending (`Content-Type`). The server picks a format or refuses. restful-booker returns XML for `Accept: application/xml`. Test: each supported type works, an unsupported `Accept` gives `406` (or whatever the API documents), and an unsupported `Content-Type` gives `415`.

### CORS basics

**CORS** (Cross-Origin Resource Sharing) is a *browser* rule. A page on `https://shop.example.com` calling `https://api.example.com` is cross-origin. For non-simple requests (for example JSON `POST` or a custom header) the browser first sends a **preflight** `OPTIONS` request. The server must answer with `Access-Control-Allow-Origin` (and friends) or the browser blocks the response from the page.

```
browser                                   api
  | OPTIONS /posts                          |
  | Origin: https://shop.example.com        |
  | Access-Control-Request-Method: POST     |
  |---------------------------------------->|
  | 204                                     |
  | Access-Control-Allow-Origin: https://shop.example.com
  | Access-Control-Allow-Methods: GET,...,POST
  |<----------------------------------------|
  | POST /posts  (the real call)            |
  |---------------------------------------->|
```

curl, Postman and Playwright's `request` fixture do **not** enforce CORS. A call that works in Postman can still fail in the browser.

### Why it matters on a real team

Most "the API is broken" tickets are really one of: wrong method, wrong header, wrong status expectation, or a cache. Knowing HTTP lets you say which one in minutes, with a curl command the developer can paste.

### Common misconceptions

- "PUT and PATCH are the same." PUT replaces the whole resource. Fields you leave out may be wiped.
- "Idempotent means the same response." It means the same server *state*.
- "CORS is a server security feature." It is enforced by browsers. It does not stop curl or a script, so it is not access control.
- "200 means it worked." Many APIs (and all GraphQL servers by default) put errors inside a `200` body.

### What a senior answer adds

They tie semantics to risk: non-idempotent `POST` + client retries = duplicate orders, so they ask how retries work before writing tests. They check what proxies and CDNs do (a `504` from a gateway is not the app's `500`). They want the error format standardised, for example **RFC 9457 Problem Details** (`application/problem+json` with `type`, `title`, `status`, `detail`), so one set of tests covers every endpoint's errors.

---

## 2. REST design and what to test

### The idea

**REST** in practice means: resources have URLs (`/orders/42`), methods say what to do, and status codes say what happened. Testing a REST API means testing each resource across **CRUD** (create, read, update, delete) and across the collection features: **pagination, filtering and sorting**.

A CRUD test matrix for one resource:

| Action | Happy path | Negative paths |
|---|---|---|
| Create | `201` (or documented code), body echoes input, `Location` or id returned | Missing field, wrong type, too long, duplicate unique key, no auth |
| Read one | `200`, body matches what was created | Unknown id `404`, malformed id `400`/`404`, someone else's id `403`/`404` |
| Read list | Contains the new item, respects page size | Empty list is `200 []`, not `404` |
| Update | Changed fields change, others do not | Stale version (`409`/`412`), no auth, invalid values |
| Delete | Gone afterwards (`404` on read) | Delete twice, delete with children, no auth |

### Pagination

Two common styles:

```
Offset/page:   GET /posts?_page=2&_limit=10      -> items 11..20
               Easy to jump to page N. Rows shift if data changes between calls.

Cursor:        GET /orders?limit=10&after=ord_8f2c -> next 10 after that id
               Stable under inserts. You can only go forward/back, not "page 7".
```

What to test:

- **No gaps, no repeats**: walk every page and check the ids form exactly the full set ([Lab 5](labs.md#lab-5-pagination-filtering-and-sorting)).
- **Edges**: first page, last partial page, one past the end (should be `200 []` or documented), page size 0, negative, huge.
- **Metadata**: total count headers or fields (`X-Total-Count`), and `Link` headers (RFC 8288) with `rel="next"` actually pointing to the next page.
- **Off-by-one**: is page numbering 0-based or 1-based? jsonplaceholder treats `_page=0` like page 1, so a client that starts at 0 shows page 1 twice.
- **Stable order**: paging without a unique sort key (for example sorting by `created_at` only) can repeat or skip rows when two items share a value.

### Filtering and sorting

- Every returned row matches the filter. Rows that should match are not missing (check against a known seed).
- Combined filters behave as documented (AND vs OR).
- Unknown filter names are rejected or ignored as documented, not silently treated as "return everything" on a delete endpoint.
- Sort is really sorted, including ties, NULLs, case and accents.

### Error contracts

An **error contract** is the agreed shape of error responses. Test it like any other response: status, content type, required fields, no stack traces or SQL in the message.

```json
{
  "type": "https://api.shoplite.example/errors/out-of-stock",
  "title": "Item is out of stock",
  "status": 409,
  "detail": "SKU MUG-1 has 0 units left",
  "instance": "/orders/req-7f3a"
}
```

### Why it matters on a real team

Front-end and mobile teams build on the list endpoints. A pagination bug shows up as "duplicate items in the feed" or "the last order is missing", which is expensive to trace back from the UI.

### Common misconceptions

- "An empty result should be 404." For a collection, an empty list is a successful answer.
- "Testing the first page is enough." Most pagination bugs live on the last page or across page boundaries.
- "Sorting was tested because the first two items were in order." Check the whole list.

### What a senior answer adds

They push for a written API style guide (status codes, error format, pagination style) so tests can be generated per endpoint, not hand-written. They ask how pagination behaves when data changes mid-walk, and prefer cursor pagination for feeds.

---

## 3. Authentication and authorization

### The idea

- **Authentication (authN)**: who are you? Fails with **401 Unauthorized**.
- **Authorization (authZ)**: are you allowed to do this? Fails with **403 Forbidden** (or `404` if the API hides that the resource exists).

```
request ──> [ authN: valid credentials? ] ──no──> 401 (+ WWW-Authenticate header)
                     │ yes
                     v
            [ authZ: allowed on this resource? ] ──no──> 403 (or 404 to hide it)
                     │ yes
                     v
                  handler ──> 2xx / 4xx / 5xx
```

The standard is clear, real APIs are not. restful-booker returns `403` for a *missing* token, where the standard would say `401` ([Lab 3](labs.md#lab-3-crud-with-auth-on-restful-booker)).

### Common schemes

| Scheme | How it is sent | What to test |
|---|---|---|
| API key | Header such as `X-API-Key: <key>` (query strings leak into logs) | Missing, wrong, revoked key; key from another tenant; key in logs |
| Basic | `Authorization: Basic base64(user:pass)` | Only over HTTPS; wrong password; lockout after N tries if specified |
| Session cookie | `Cookie: session=...` | Expiry, logout invalidates it, `HttpOnly`/`Secure`/`SameSite` flags |
| Bearer token (often JWT) | `Authorization: Bearer <token>` | Expired, not-yet-valid, wrong audience, tampered, wrong scopes |

Base64 is encoding, not encryption. Anyone can decode Basic credentials, which is why HTTPS is required.

### JWT structure

A **JWT** (JSON Web Token, RFC 7519) is three base64url parts joined by dots: `header.payload.signature`.

```
eyJhbGciOiJSUzI1NiJ9 . eyJzdWIiOiJ1XzQyIiwiYXVkIjoiY2hlY2tvdXQtYXBpIiwiZXhwIjoxNzk...} . <signature>
      header                         payload (claims)                                   proves nobody changed
 {"alg":"RS256"}       {"sub":"u_42","aud":"checkout-api","exp":179...,"scope":"orders:read"}   header+payload
```

Standard claims: `iss` (issuer), `sub` (subject, the user), `aud` (audience, which API it is for), `exp` (expiry, Unix seconds), `nbf` (not before), `iat` (issued at), `jti` (token id).

What a tester checks:

- **Expired** token (`exp` in the past) gives `401`, not `500` and not success.
- **Clock skew**: servers usually allow a small leeway. A token that expires "now" may still work for a few seconds. Know the configured value instead of guessing.
- **Wrong audience**: a token for `catalog-api` must not work on `checkout-api`.
- **Tampered**: change one character in the payload, keep the signature. Must be `401`.
- **`alg: none`**: an old attack where an unsigned token is accepted. Must be rejected.
- **Scopes/roles**: a read-only token cannot `POST`.
- **Logout and revocation**: JWTs are usually valid until `exp` even after logout, unless the server keeps a deny list. Ask which is intended.
- **Sensitive data**: the payload is readable by anyone, so no secrets or personal data beyond what is needed.

### OAuth 2.0 at a tester's level

**OAuth 2.0** (RFC 6749) is a way for an app to get an **access token** without seeing the user's password. The flows you need to name:

| Flow (grant) | Used by | Shape |
|---|---|---|
| Authorization code + **PKCE** | Web and mobile apps with a user | Browser goes to the login server, comes back with a short-lived code, app swaps the code for tokens. PKCE (RFC 7636) proves the swap is from the same app |
| Client credentials | Service to service, no user | Service sends its client id and secret, gets a token |
| Refresh token | Any long session | Swap a refresh token for a new access token without logging in again |
| Device code | TVs, CLIs | User approves on another device |

The implicit and password grants are discouraged by the OAuth 2.0 Security Best Current Practice (RFC 9700). If a system under test still uses them, raise it.

For automated tests you rarely click through a login page. You get a token with client credentials or a test-only token endpoint, then reuse it. In Playwright you can log in once and save `storageState`, or call the token endpoint in a fixture.

### Why it matters on a real team

Auth bugs are security bugs. Broken object-level authorization (user A reads user B's order by changing the id) is first on the OWASP API Security Top 10 (2023). A tester who checks "another user's id" on every endpoint catches the most common serious API bug.

### Common misconceptions

- "401 and 403 are the same." 401 means "who are you?", 403 means "I know who you are, and no".
- "JWTs are encrypted." Signed JWTs are only encoded. Paste one into a decoder and you can read it.
- "If the UI hides the button, the action is protected." The API must check too. Call it directly.

### What a senior answer adds

They build an **authorization matrix**: roles down the side, endpoints across the top, expected result in each cell, and generate tests from it. They test token lifecycle (expiry, refresh, revocation) and multi-tenant isolation, and make sure test tokens are short-lived and never real users' credentials.

---

## 4. Schema validation

### The idea

A **schema** describes the allowed shape of data: which fields, which types, which are required, which values are allowed. Validating every response against a schema catches a whole class of bugs with one assertion: a field renamed, a number sent as a string, a new field leaking internal data.

- **JSON Schema**: a standard vocabulary for describing JSON. Validated in JS by **ajv**, in Python by `jsonschema`.
- **OpenAPI** (formerly Swagger): a description of the whole API (paths, methods, parameters, request and response schemas). Its schemas are JSON Schema (fully aligned from OpenAPI 3.1).
- **zod**: a TypeScript library where the schema is code and gives you types for free.

```
OpenAPI spec ──> generate ──> client types, mock server (Prism), docs
     │
     └──────────> extract response schema ──> ajv validates every test response
```

### Why it matters on a real team

Value assertions check a few fields. Schema validation checks all of them, on every call, for free. It turns "the mobile app crashed because `price` became a string" into a red test in the provider's pipeline.

### Common misconceptions

- "Schema validation replaces value checks." It proves the shape, not that `total` is the right number.
- "A permissive schema is safer." Without `required` and `additionalProperties: false` a schema passes almost anything, including `{}`.
- "The spec is the truth." Specs drift from code. Validate real responses against the spec to find where.

### What a senior answer adds

They make the OpenAPI spec the single source of truth and validate both ways: responses in tests against the spec, and the spec against the implementation in CI. They know when to loosen (`additionalProperties` allowed on responses so adding a field is not a breaking change for tolerant clients) and when to tighten (requests, to reject junk early).

---

## 5. Contract testing

### The idea

A **contract** is what a consumer (for example the ShopLite web app) needs from a provider (`catalog-api`). **Consumer-driven contract testing** with **Pact** works in two halves:

```
CONSUMER SIDE (shoplite-web repo)              PROVIDER SIDE (catalog-api repo)
 test calls client code                         start the real provider
   against a Pact mock server                   replay every interaction
        │                                       from the pact file
        v                                              │
 pact file: "GET /products/10 ->                       v
   200 {id:int, name:string, price:decimal}"   compare real response to contract
        │                                              │
        └──────> Pact Broker (shared store) <──────────┘
                         │
                   can-i-deploy? (is this version compatible
                   with what is in production?)
```

- **Provider states** (`given('product 10 exists')`) let the provider set up data before each interaction is replayed.
- **Matchers** (`integer()`, `string()`) say "any value of this type" so the contract is about shape, not exact data.
- **can-i-deploy** is a broker check run before deploying either side.

### When it beats end-to-end tests

| Question | E2E test | Contract test |
|---|---|---|
| Needs all services running? | Yes | No, each side runs alone |
| Speed | Minutes | Seconds |
| Finds "provider renamed a field the consumer uses" | Late, as a confusing UI failure | Early, in the provider's own build, naming the field |
| Proves the business flow works | Yes | No |

Use contracts for the many service-to-service seams, and keep a few E2E tests for critical journeys.

### Why it matters on a real team

With many services, a shared E2E environment becomes slow and flaky, and nobody owns its failures. Contracts move the check into each team's pipeline and give a precise failure: "consumer `shoplite-web` expects `price`, provider sent `unitPrice`" ([Lab 9](labs.md#lab-9-consumer-driven-contract-with-pact)).

### Common misconceptions

- "Contract tests test the provider's logic." They test the shape of the conversation only.
- "The provider writes the contract." In consumer-driven testing, the consumer's tests produce it.
- "Schema validation is the same thing." A schema says what the provider *can* send. A contract says what each consumer *actually uses*, so the provider knows which changes are safe.

### What a senior answer adds

They plan the rollout: broker, `can-i-deploy` in both pipelines, webhooks so a changed pact triggers provider verification, and a rule for pending pacts so a new consumer expectation does not block the provider on day one. They are honest about the cost: Pact needs buy-in from both teams to work.

---

## 6. Tools: Playwright `request`, Postman/Newman, REST Assured

### Playwright's `request` fixture

Playwright Test gives every test a `request` fixture, an `APIRequestContext`. It sends HTTP requests without opening a browser.

```ts
test('create order', async ({ request }) => {
  const res = await request.post('/orders', { data: { sku: 'MUG-1', qty: 1 } });
  expect(res.status()).toBe(201);
});
```

Useful facts:

- `baseURL` and `extraHTTPHeaders` in `playwright.config.ts` apply to `request`.
- `data` sends JSON; `form` sends `application/x-www-form-urlencoded`; `multipart` sends files; `params` builds the query string.
- By default it does **not** throw on 4xx/5xx. Assert the status yourself, or pass `failOnStatusCode: true`.
- `page.request` shares cookies with the browser page, so you can log in through the API and then open the UI already signed in.
- `request.newContext()` makes a separate context, for example one per user role.

Why Playwright for API tests: one runner, one report, one set of fixtures for UI and API, and API calls can set up data for UI tests.

### Postman and Newman

**Postman** is a GUI for exploring APIs and saving requests into **collections** with **environments** (variables per environment). **Newman** runs a collection from the command line, so it fits in CI ([Lab 10](labs.md#lab-10-run-a-postman-collection-with-newman)). Good for exploration and quick smoke suites. It gets hard to maintain at scale: logic lives in JSON strings, reviews and refactors are painful.

### REST Assured

A Java library with a `given().when().then()` style. Common in Java shops with JUnit or TestNG. Same ideas as Playwright `request`; pick by team language.

### What a senior answer adds

They choose by team: tests live in the same language and repo as the code when possible, so developers run them. Postman stays for exploration and sharing examples, not as the regression suite.

---

## 7. GraphQL testing

### The idea

**GraphQL** has one endpoint (usually `POST /graphql`). The client sends a **query** (read) or **mutation** (write) naming exactly the fields it wants. The response is JSON with `data` and, if something went wrong, `errors`.

```json
{ "data": null,
  "errors": [{ "message": "price must be greater than 0", "path": ["addProduct"] }] }
```

The big difference for testers: **errors usually come with HTTP 200.** The GraphQL spec puts errors in the body. The newer GraphQL-over-HTTP draft lets servers use 4xx for some request errors when the client asks for `application/graphql-response+json`, but many servers still return 200 for everything. So a status check alone proves nothing ([Lab 7](labs.md#lab-7-graphql-errors-inside-a-200)).

What to test:

- `errors` is absent on the happy path, not just "status is 200".
- Partial data: one field fails, others succeed. `data` may be partly filled and `errors` names the `path`.
- Schema validation errors (unknown field, wrong argument type) give a clear message.
- Authorization per field and per object, not only per endpoint.
- Query depth and cost limits (a deeply nested query can overload the server).
- Introspection is disabled in production if that is the policy.

### Common misconceptions

- "GraphQL has no versioning problems." Removing or renaming a field still breaks clients. Deprecate first.
- "One endpoint means one test." Each query and mutation is its own API.

### What a senior answer adds

They check field-level authorization and query cost limits, use schema diffing in CI to block breaking changes, and add a helper that fails any test whose response has an `errors` array unless the test expects one.

---

## 8. Negative testing and fuzzing basics

### The idea

**Negative testing** sends input the API should refuse and checks it refuses *well*: a 4xx, a clear message, and no change to data. **Fuzzing** automates this by generating many unexpected inputs.

Input classes to try on every field:

| Class | Examples |
|---|---|
| Missing / null / empty | field absent, `null`, `""`, `[]`, `{}` |
| Wrong type | `"10"` for a number, `true` for a string, an object for an id |
| Boundaries | 0, -1, max int, max length, max length + 1 |
| Format | bad email, bad date (`2027-02-30`), wrong timezone |
| Encoding | Unicode, emoji, right-to-left text, very long strings |
| Injection | `' OR 1=1 --`, `<script>`, `../../etc/passwd` (check they are stored safely or rejected, not executed) |
| Extra fields | `"isAdmin": true` (mass assignment) |

Exploratory finding from the labs: `GET /booking/1.5` on restful-booker returns booking 1. The id parser stops at the dot. That is the kind of bug negative testing finds.

**Schema-based fuzzers** such as Schemathesis read an OpenAPI spec and generate requests for every endpoint, reporting any 5xx or response that breaks the spec.

### Common misconceptions

- "Negative tests are just status checks." Also check nothing was written.
- "Fuzzing finds security bugs, so it is a security team job." The cheapest finding, a 500 on bad input, is a QA finding.

### What a senior answer adds

They make negative cases data-driven (one table per field) and run a schema fuzzer nightly against a test environment, with findings triaged like any other bug.

---

## 9. Rate limiting and idempotency keys

### Rate limiting

A **rate limit** caps how many requests a client may make in a window. Over the limit, the API returns **`429 Too Many Requests`** (RFC 6585), ideally with `Retry-After`. Many APIs also send `X-RateLimit-Limit` / `X-RateLimit-Remaining` / `X-RateLimit-Reset` (jsonplaceholder does). An IETF draft standardises `RateLimit` headers.

What to test: the limit triggers at the documented number; the counter is per key/user/IP as documented; `Retry-After` is present and honest; the limit resets; your own suite does not hit the limit in CI (a common cause of flaky API tests).

### Idempotency keys

`POST` is not idempotent, but networks fail and clients retry. An **idempotency key** makes a retry safe: the client sends a unique `Idempotency-Key` header; the server stores the result for that key and replays it for repeats instead of creating a second order. There is an IETF draft for this header; payment APIs made it common.

```
client                          checkout-api
  | POST /orders  Key: k1          |
  |------------------------------->|  create ord_1, store k1 -> (201, ord_1)
  |      x  response lost  x       |
  | POST /orders  Key: k1 (retry)  |
  |------------------------------->|  k1 seen: replay (201, ord_1), no new order
  | 201 ord_1                      |
  |<-------------------------------|
```

What to test ([Lab 8](labs.md#lab-8-idempotency-keys-polling-and-signed-webhooks)): same key + same body = one resource and the same response; same key + different body = rejected (often `422` or `409`); missing key = documented behaviour; keys expire after the documented time; two retries arriving at the same moment still create one resource.

### What a senior answer adds

They map which operations are retried by clients, gateways and queues, and require idempotency on each. They test the concurrent case, which needs a database unique constraint or lock, not just an in-memory check.

---

## 10. Webhooks and async APIs

### The idea

Some work takes too long for one request. The API accepts the job and finishes later.

```
1. POST /exports              -> 202 Accepted, Location: /exports/job_1
2. GET  /exports/job_1        -> {"status":"pending"}
   ... poll ...
3. GET  /exports/job_1        -> {"status":"done", "url": "..."}

   or, instead of polling, a WEBHOOK:
3. checkout-api ──POST──> https://your-app.example/hooks
                          X-Signature: hmac_sha256(secret, body)
```

**Eventual consistency** means a write becomes visible to reads after a delay, for example when a search index or read replica updates asynchronously. Read right after write and you may get the old value.

How to test:

- **Poll with a deadline, never a fixed sleep.** Playwright's `expect.poll()` retries an async function until it passes or times out with a clear message.
- **Webhooks**: run a small receiver in the test, trigger the event, assert the payload and **verify the signature** (HMAC of the raw body with a shared secret). Also test: retries when your receiver returns 500, duplicate deliveries (handlers must be idempotent), out-of-order delivery, and old events with a timestamp outside the allowed window (replay protection).
- **Terminal states**: test the `failed` path, not only `done`.

### Common misconceptions

- "Add `sleep(5)` and it works." It works until the system is slower, then it flakes, and it always wastes 5 seconds.
- "Webhooks arrive once and in order." Most providers promise at-least-once delivery with no ordering.

### What a senior answer adds

They design tests around the system's documented consistency window, add test hooks (a way to read the job state or force processing) and measure p95 time-to-consistent so polling timeouts are based on data, not guesses.

---

## 11. Mocking and service virtualization

### The idea

A **mock** (or **stub**) stands in for a real dependency so you can test without it, or force cases that are hard to produce (timeouts, 500s, rare data). **Service virtualization** is the same idea at the network level for whole services.

| Tool | Where it runs | Good for |
|---|---|---|
| WireMock | Standalone (Java JAR or Docker) | Stubbing HTTP services for any client; record and replay; faults and delays |
| Prism | CLI from an OpenAPI file | Instant mock server from the spec; can also proxy and validate traffic against the spec |
| MSW (Mock Service Worker) | Inside a browser (service worker) or Node | Front-end and unit tests; same handlers in dev and test |
| Playwright `page.route()` | Inside a Playwright browser test | Stubbing the API under one UI test |
| Pact mock server | Consumer contract tests | Mocks that also record a contract |

```
          real test                           with a mock
 test ──> checkout-api ──> payment-gw     test ──> checkout-api ──> WireMock (returns 503 on purpose)
                         (third party,
                          slow, costs money)
```

### Common misconceptions

- "Tests with mocks prove integration works." They prove your side works *against your assumption* of the other side. Contracts or a few real integration tests close that gap.
- "Mock everything." Over-mocking tests the mocks. Mock at the boundary you do not own.

### What a senior answer adds

They generate mocks from the provider's spec or contract so mocks cannot drift, use mocks to cover failure modes (timeouts, 429, malformed bodies) that real services rarely produce, and keep a thin layer of real-integration tests.

---

## 12. Putting it together: an API test strategy

```
                      few   ┌─────────────────────────┐
                            │ E2E journeys (UI + API) │  checkout works end to end
                            ├─────────────────────────┤
                            │ API integration tests   │  real service + real DB, per endpoint
                            ├─────────────────────────┤
                            │ contract tests          │  per consumer-provider pair
                            ├─────────────────────────┤
                      many  │ unit + schema checks    │  fast, in each service's build
                            └─────────────────────────┘
```

For each endpoint, a solid suite covers: happy path with value and schema checks, auth (401, 403, other user's data), validation (4xx, never 5xx), idempotency and concurrency where it writes, pagination/filter/sort for lists, and the error contract.

A `[4-5]` answer adds ownership (who maintains which layer), data strategy (each test creates its own data), environment strategy (which env each layer runs against) and the signal: which failures block a deploy.

See also: [troubleshooting.md](troubleshooting.md) for real failures, [interview-qa.md](interview-qa.md) for practice answers, [cheatsheet.md](cheatsheet.md) for syntax.
