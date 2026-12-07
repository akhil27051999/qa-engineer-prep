# API testing: interview questions

> 39 questions with spoken-style answers, from HTTP basics to contract strategy. Even mix: 13 at `[0-2]`, 13 at `[2-4]`, 13 at `[4-5]`.

Answer out loud before opening each block. Background is in [concepts.md](concepts.md); hands-on proof is in [labs.md](labs.md).

---

## HTTP fundamentals

### Q1 `[0-2]` What is the difference between GET, POST, PUT, PATCH and DELETE?
<details><summary>Answer</summary>

GET reads a resource and should not change anything. POST creates a resource or triggers an action. PUT replaces the whole resource at a known URL, so fields I leave out may be cleared. PATCH changes only the fields I send. DELETE removes the resource.

When I test them I check the side effects, not just the status. After a PUT I check that omitted fields behave as documented. After a PATCH I check that the other fields did not change. After a DELETE I check that a GET returns 404.

**Follow-up they'll ask:** Which of these are idempotent? GET, PUT and DELETE (plus HEAD and OPTIONS). POST is not. PATCH is not by default, though a given API can make it idempotent.
</details>

### Q2 `[0-2]` What does idempotent mean, and why does a tester care?
<details><summary>Answer</summary>

Idempotent means sending the same request once or many times leaves the server in the same state. The response can differ. A second DELETE might return 404 instead of 204, but the resource is gone either way.

Testers care because clients, gateways and queues retry requests when the network fails. If a retried request is not idempotent, like POST /orders, a retry can create a duplicate order and charge the customer twice. So I test repeats: send the same request twice and check the state.

**Follow-up they'll ask:** How do you make POST safe to retry? With an idempotency key: the client sends a unique key and the server returns the stored result for repeats instead of creating a new resource.
</details>

### Q3 `[0-2]` Which status codes do you assert, and what is the difference between 401 and 403?
<details><summary>Answer</summary>

I assert the exact code the contract promises, not just "2xx". 200 for a read, 201 for a create, 204 for a delete with no body, 400 or 422 for invalid input, 404 for missing, 409 for a conflict, 429 for rate limits.

401 means the server does not know who you are: no credentials, or invalid or expired ones. 403 means it knows who you are and you are not allowed. Some APIs return 404 instead of 403 so they don't reveal that a resource exists.

**Follow-up they'll ask:** What does a 5xx on bad input mean? It's a bug. The server crashed instead of validating. Bad client input should always get a 4xx.
</details>

### Q4 `[0-2]` What headers do you check in API tests?
<details><summary>Answer</summary>

On the request I set `Content-Type` (what I'm sending), `Accept` (what I want back) and `Authorization`. On the response I check `Content-Type`, because a JSON API that suddenly returns HTML is usually an error page from a proxy. I check `Location` after a 201 or 202, caching headers like `Cache-Control` and `ETag` where caching matters, and `Retry-After` on 429.

I also log any request id header, like `X-Request-Id`, on failure. That lets a developer find the exact server log line.

**Follow-up they'll ask:** What happens if you send JSON without a Content-Type? Many servers can't parse it and return 400 or 415. Some crash with a 500. That's a bug worth reporting.
</details>

### Q5 `[2-4]` Explain caching with ETag and 304. What would you test?
<details><summary>Answer</summary>

The server sends an `ETag`, a version tag for the response. Next time the client sends `If-None-Match` with that tag. If nothing changed, the server answers 304 Not Modified with no body, and the client uses its copy. `Cache-Control` says how long a response is fresh and who may cache it.

I test that an unchanged resource gives 304, that a changed resource gets a new ETag and a 200, and that private data has `Cache-Control: private` or `no-store` so shared caches and CDNs don't serve one user's data to another. I also test the user-visible case: after updating a profile, the next read shows the new value.

**Follow-up they'll ask:** Where have you seen caching bugs? The usual one is a stale read after an update because a CDN or app cache wasn't invalidated.
</details>

### Q6 `[2-4]` A call works in Postman but fails in the browser with a CORS error. Why?
<details><summary>Answer</summary>

CORS is enforced by browsers, not by servers or tools. Postman, curl and Playwright's `request` fixture ignore it. In the browser, a cross-origin request with JSON or a custom header first sends an OPTIONS preflight. If the response lacks the right `Access-Control-Allow-Origin`, `-Methods` or `-Headers`, the browser blocks it.

I reproduce the preflight with curl using the exact front-end origin and look at what comes back. The usual causes are an origin missing from the allowed list for that environment, a new custom header that isn't allowed, or a gateway error response without CORS headers, which hides the real error.

**Follow-up they'll ask:** Is CORS a security control? Not against attackers. Anyone can call the API with curl. It only stops other websites' pages from reading responses in a user's browser.
</details>

## REST design and what to test

### Q7 `[0-2]` How would you test a simple CRUD endpoint like /products?
<details><summary>Answer</summary>

For each operation I cover the happy path, then negatives.

- Create: correct status, the body echoes my input, an id is returned, and a GET by that id finds it.
- Read: the right data, 404 for an unknown id, a sensible response for a malformed id.
- Update: changed fields change, others don't.
- Delete: it's gone afterwards, and deleting again is handled.

Then validation: missing fields, wrong types, boundaries, duplicates. Then auth: no token, wrong role, another user's product. I also validate every response against the schema. Each test creates its own product and cleans it up.

**Follow-up they'll ask:** How do you keep these tests independent? Each test makes its own data with a unique name and deletes it in teardown, so order and parallel runs don't matter.
</details>

### Q8 `[0-2]` What is the difference between positive and negative API tests? Give examples.
<details><summary>Answer</summary>

Positive tests send valid requests and check that the API does the right thing. For example, creating an order with valid items returns 201 and the right total.

Negative tests send invalid requests and check that the API refuses them well. That means a 4xx, a clear error message, and no data changed. Examples: a missing required field, a string where a number belongs, a quantity of -1, an expired token, someone else's order id, an unsupported Content-Type.

The most common negative-test finding is a 500 where a 400 belongs.

**Follow-up they'll ask:** What else do you check besides the status? That the error body follows the error contract, doesn't leak stack traces or SQL, and that nothing was written to the database.
</details>

### Q9 `[2-4]` How do you test pagination?
<details><summary>Answer</summary>

I walk every page and collect the ids. Then I check that the collected set equals the full expected set, with no gaps and no repeats. That one check catches off-by-one bugs, such as a client using 0-based pages against a 1-based API, and unstable sorting.

Then I test edges: first page, last partial page, one past the end (should be an empty list, not an error), page size 0, negative and huge values. I check metadata like total counts and `Link` headers. I also check what happens when data changes mid-walk. That's where cursor pagination beats offset pagination.

**Follow-up they'll ask:** Why can sorting cause pagination bugs? If you sort by a non-unique column like `created_at`, rows with the same value can swap between requests and appear on two pages or none. The fix is a unique tie-breaker like the id.
</details>

### Q10 `[4-5]` What is an error contract and how do you test it?
<details><summary>Answer</summary>

An error contract is the agreed shape of error responses, ideally the same for every endpoint. A common standard is RFC 9457 Problem Details: `application/problem+json` with `type`, `title`, `status` and `detail`.

I test it like a normal response. I trigger each error class (validation, not found, conflict, auth, rate limit), then validate the body against the error schema. I check that the status in the body matches the HTTP status and that the message is useful but leaks nothing internal. Because the shape is shared, one parametrised test can cover every endpoint.

**Follow-up they'll ask:** Why does it matter to other teams? Front-end and mobile teams show these messages to users and branch on error codes. Inconsistent errors mean every client writes special cases.
</details>

## Authentication and authorization

### Q11 `[0-2]` What auth types have you tested?
<details><summary>Answer</summary>

- API keys in a header: I test a missing, wrong or revoked key, and a key from another tenant.
- Basic auth: base64-encoded username and password, so it must only be used over HTTPS.
- Session cookies: I test expiry, that logout invalidates the session, and the `HttpOnly` and `Secure` flags.
- Bearer tokens, usually JWTs from an OAuth server: I test expired, tampered and wrong-scope tokens.

In automation I get the token once per worker in a fixture and pass it in a header. For restful-booker it's a cookie called `token`.

**Follow-up they'll ask:** Is Basic auth encrypted? No. Base64 is reversible encoding. Only TLS protects it.
</details>

### Q12 `[2-4]` What is inside a JWT, and what would you test about it?
<details><summary>Answer</summary>

A JWT has three base64url parts: a header with the algorithm, a payload of claims, and a signature. The standard claims are `iss`, `sub`, `aud`, `exp`, `nbf`, `iat` and `jti`. The payload is readable by anyone, so it must not contain secrets.

I test:

- An expired token gets 401, not 500 and not success.
- A token for another audience is rejected.
- A token with one changed payload character is rejected.
- An unsigned token with `alg: none` is rejected.
- A token without the needed scope gets 403.
- The behaviour after logout: JWTs often stay valid until they expire unless the server keeps a deny list, so I ask what's intended.

**Follow-up they'll ask:** How do you test expiry without waiting an hour? Get a short-lived token from a test identity provider, or have a test-only way to mint tokens with a chosen `exp`. Don't make tests sleep.
</details>

### Q13 `[2-4]` Explain OAuth 2.0 flows at a tester's level.
<details><summary>Answer</summary>

OAuth lets an app get an access token without handling the user's password.

- Authorization code with PKCE: web and mobile apps with a user. The browser goes to the login server and comes back with a short-lived code, which the app exchanges for tokens. PKCE proves the exchange comes from the same app that started it.
- Client credentials: service-to-service calls with no user.
- Refresh token: gets a new access token without logging in again.

The implicit and password grants are discouraged by the current security best practice, RFC 9700.

In automated tests I don't click through the login page each time. I use client credentials or a test-only token endpoint, or I log in once and reuse the saved state.

**Follow-up they'll ask:** What would you test in the login flow itself? That the `state` parameter is checked (it protects against CSRF), redirect URIs are matched exactly, codes work once only and expire quickly, and refresh tokens are rotated or revoked as designed.
</details>

### Q14 `[4-5]` How would you structure authorization testing for an API with five roles and fifty endpoints?
<details><summary>Answer</summary>

I'd build an authorization matrix as data: roles in rows, endpoint-and-method in columns, the expected outcome in each cell (allowed, 403, or 404 to hide existence). Tests are generated from the matrix, one token per role, so 250 cases cost one table, not 250 hand-written tests.

On top of that, I add object-level checks: user A trying user B's resources by id on every endpoint that takes an id. Broken object-level authorization is the top item in the OWASP API Security Top 10 (2023).

The matrix is owned with the product team and reviewed when roles change. A new endpoint without a matrix row fails the build.

**Follow-up they'll ask:** How do you keep it fast? Run it at the API layer in parallel with tokens cached per role. It needs no UI.
</details>

## Schema validation and contract testing

### Q15 `[0-2]` What is JSON Schema validation and why use it?
<details><summary>Answer</summary>

A JSON Schema describes the allowed shape of a response: which fields exist, their types, which are required, allowed values and whether extra fields are allowed. In a test I validate the whole response against the schema with one assertion, using ajv in TypeScript or jsonschema in Python.

It catches renamed fields, a number that became a string, a missing field, or a new field leaking internal data. I can't catch all of those with a few value assertions. It doesn't replace value checks, though. A schema can't tell you the total is wrong.

**Follow-up they'll ask:** What makes a schema too weak? No `required` list and extra fields allowed. Then an empty object `{}` passes.
</details>

### Q16 `[2-4]` What is OpenAPI and how do you use it in testing?
<details><summary>Answer</summary>

OpenAPI is a machine-readable description of an API: paths, methods, parameters, request and response schemas, auth and examples. In version 3.1 its schemas are JSON Schema.

I use it in a few ways:

- Pull the response schemas out of it to validate real responses in tests.
- Start a mock server from it with a tool like Prism, so front-end work and tests can begin before the API exists.
- Generate negative and fuzz cases with tools like Schemathesis.
- Diff it between versions in CI to flag breaking changes.

**Follow-up they'll ask:** What if the spec and the implementation disagree? That is a finding in itself. Validating real responses against the spec is how you discover drift, and the team decides which one is right.
</details>

### Q17 `[2-4]` What is consumer-driven contract testing?
<details><summary>Answer</summary>

The consumer, say the web app, writes tests against a mock of the provider. Those tests record what the consumer sends and what it needs back into a contract file, a pact. The provider then replays every interaction in the pact against its real service and checks its responses still satisfy it. Provider states let the provider set up data, like "product 10 exists", before each interaction.

The pacts live in a broker. A `can-i-deploy` check asks whether this version is compatible with what's in production.

The value: if the provider renames a field a consumer uses, the provider's own build fails and names the consumer and the field, before deploy.

**Follow-up they'll ask:** Who owns the contract? The consumer's tests produce it. The provider owns keeping it green. That's why it needs agreement between both teams.
</details>

### Q18 `[4-5]` When would you choose contract tests over end-to-end tests, and when not?
<details><summary>Answer</summary>

I choose contract tests for service-to-service seams, especially when there are many services owned by different teams. Each side runs alone in its own pipeline, in seconds, and a failure names the exact field and consumer. E2E tests across many services are slow, flaky because of shared environments, and when they fail nobody knows which team owns it.

Contracts don't prove the business flow works, though. So I keep a small number of E2E journeys for critical paths, like checkout, and use contracts for the rest.

I wouldn't introduce Pact where one team owns both sides and deploys them together. There, an integration test in the same repo is cheaper. I also wouldn't use it with third-party APIs that won't run your verification. For those I use schema checks and recorded mocks.

**Follow-up they'll ask:** How do you roll Pact out without blocking teams? Start with one consumer-provider pair, add the broker and `can-i-deploy` as non-blocking, use pending pacts so new expectations don't break the provider on day one, then make it blocking.
</details>

### Q19 `[4-5]` How do you prevent breaking API changes from reaching clients?
<details><summary>Answer</summary>

Several layers:

- An API style guide that defines what counts as breaking: removing or renaming a field, changing a type, making an optional request field required, changing status codes.
- An OpenAPI diff in CI that fails on breaking changes unless the version is bumped.
- Consumer-driven contracts with `can-i-deploy` for internal consumers.
- For renames, expand and contract: add the new field, migrate consumers, then remove the old one later.
- For public APIs, versioning and a deprecation policy with dates, plus monitoring of who still calls deprecated fields.

**Follow-up they'll ask:** Is adding a field breaking? Usually not, if clients ignore unknown fields. That's why response schemas in consumer tests should usually allow additional properties, while provider-side request validation stays strict.
</details>

## Tools and framework

### Q20 `[0-2]` How do you write an API test in Playwright?
<details><summary>Answer</summary>

Playwright Test gives each test a `request` fixture, an API request context that sends HTTP calls without a browser. I call `request.get`, `post`, `put`, `patch` or `delete`, with `data` for a JSON body or `params` for the query string. Then I assert on `res.status()`, `res.headers()` and `await res.json()`.

`baseURL` and default headers go in the config. Note that it doesn't throw on 4xx or 5xx by default, so I always assert the status. There's also `expect(res).toBeOK()` for "any 2xx", but I prefer the exact code.

**Follow-up they'll ask:** Why use Playwright for API tests instead of a separate tool? Same runner, report, fixtures and language as the UI tests, and API calls can create data for UI tests. `page.request` even shares cookies with the browser.
</details>

### Q21 `[0-2]` What are Postman and Newman used for?
<details><summary>Answer</summary>

Postman is a GUI for exploring an API: sending requests, saving them in collections, using environment variables for different servers, and writing small test scripts with `pm.test`. Newman is its command-line runner, so a collection can run in CI and produce JUnit reports.

I use Postman for exploring and for sharing working examples with developers. For a long-lived regression suite I prefer code in the repo, because collections are JSON, which is hard to review, refactor and reuse.

**Follow-up they'll ask:** How do you pass data between requests in Postman? Save values with `pm.collectionVariables.set` or environment variables in a test script, then use `{{name}}` in later requests.
</details>

### Q22 `[2-4]` How do you manage auth tokens across a large API suite?
<details><summary>Answer</summary>

I get tokens in a fixture, not in each test. In Playwright I use a worker-scoped fixture or a setup project. It fetches one token per role per worker and caches it. It refreshes the token if it's close to expiring, so long runs don't start failing with 401 halfway through.

Credentials come from environment variables or CI secrets, never from the repo. Tokens are short-lived and belong to test users only.

For tests that need different users I create a separate request context per role with `request.newContext({ extraHTTPHeaders: { Authorization: ... } })`.

**Follow-up they'll ask:** And for UI tests? Log in once through the API, save `storageState`, and reuse it, so UI tests skip the login page.
</details>

### Q23 `[2-4]` When do you mock an API dependency, and with what?
<details><summary>Answer</summary>

I mock dependencies I don't own or can't control, like a payment provider, an email service or a slow partner API. I also mock to force cases that are hard to get for real: timeouts, 500s, 429s, malformed bodies.

Tool depends on the layer:

- Playwright `page.route` to stub a call in one UI test.
- MSW for front-end unit and component tests.
- WireMock as a standalone stub server for service tests in any language.
- Prism to spin up a mock straight from an OpenAPI file.
- Pact's mock server when I also want a contract recorded.

I don't mock the service under test, and I keep a few real integration tests, because mocks only encode my assumptions.

**Follow-up they'll ask:** How do you stop mocks drifting from reality? Generate them from the provider's spec or contract, and verify the contract against the real provider.
</details>

### Q24 `[4-5]` How would you design an API test framework for several teams?
<details><summary>Answer</summary>

Layers:

- A typed client per service: one place for base URLs, headers and auth, so tests call `orders.create(...)` instead of building raw requests.
- Data factories that create unique data and register cleanup.
- Fixtures for auth per role.
- Shared assertion helpers: schema validation, the error contract, and GraphQL `errors` checks.
- Environment config from one source.

Tests read as scenarios, and helpers hide HTTP details without hiding the response, which is always available for assertions.

Around it: tests run in each service's pipeline, the framework is a versioned package with an owner, and a contribution guide plus examples let teams add tests without me. I measure flake rate and run time per suite and fix the worst offenders first.

**Follow-up they'll ask:** Generated clients from OpenAPI, or hand-written? Generated for types and paths, thin hand-written wrappers for test intent. Generation keeps the client in step with the spec.
</details>

## GraphQL, async APIs and resilience

### Q25 `[0-2]` How is testing GraphQL different from REST?
<details><summary>Answer</summary>

GraphQL usually has one endpoint, and the client chooses the fields. Queries read, mutations write. The big difference: errors usually come back with HTTP 200 and an `errors` array in the body. A test that only checks the status passes even when the query failed.

So I always assert that `errors` is absent on the happy path, then check `data`. I also test partial failures, where some fields resolve and others error. And I test invalid queries, authorization per field, and query depth or cost limits.

**Follow-up they'll ask:** Can a GraphQL server return 4xx? Yes. The GraphQL-over-HTTP draft allows 4xx for some request errors with a newer media type, but many servers still return 200 for everything, so check the body regardless.
</details>

### Q26 `[2-4]` How do you test an endpoint that returns 202 Accepted and finishes the work later?
<details><summary>Answer</summary>

202 means the job was accepted, not finished. I assert the 202 and the `Location` header or job id. Then I poll the status endpoint until it reaches a terminal state, with a timeout and a clear failure message, using `expect.poll` in Playwright. Never a fixed sleep: that's either flaky or slow.

I check the final result, the output file or record. I also test the failure path, a job that ends in `failed` with a reason, and what happens when you query an unknown job id.

**Follow-up they'll ask:** How do you choose the timeout? From data: measure how long the job takes in the test environment, then set the timeout comfortably above the high percentile. Don't guess.
</details>

### Q27 `[4-5]` How do you test webhooks?
<details><summary>Answer</summary>

I run a small receiver in the test, an HTTP server on a local port or a request-capture tool in a shared environment. I register its URL, trigger the event, and wait for the delivery with polling.

Then I check:

- The payload is right.
- The signature is valid: an HMAC of the raw body with the shared secret.
- Delivery is retried when my receiver returns 500.
- Duplicates are handled, since delivery is usually at-least-once.
- Events can arrive out of order.
- Old or replayed events are rejected using the timestamp.

From the receiving side I test that our handler rejects bad signatures and is idempotent.

**Follow-up they'll ask:** Why verify the signature on the raw body? Re-serialising parsed JSON can change spacing or key order, so the HMAC won't match even for a genuine event.
</details>

### Q28 `[2-4]` What is an idempotency key and how would you test it?
<details><summary>Answer</summary>

It's a unique value the client sends, usually in an `Idempotency-Key` header, on a non-idempotent request like creating a payment. The server stores the result for that key and returns the same result for repeats, instead of doing the work twice.

Tests:

- Same key and same body: one resource and the same response.
- Same key with a different body: rejected, often 422 or 409.
- Missing key: the documented behaviour.
- Keys expire after the documented time.
- Two requests with the same key at the same moment still create one resource.

That last case needs a database constraint or lock in the real service, so it's the one most likely to fail.

**Follow-up they'll ask:** How would you send two at the same moment? `Promise.all` with two requests, repeated in a loop to raise the chance of overlap, then count the resources created.
</details>

### Q29 `[4-5]` How would you test rate limiting without hammering a shared environment?
<details><summary>Answer</summary>

First I read the design: the limit, the window, and what it's keyed on (API key, user or IP). Then I test it where I'm allowed to: a local instance, or a dedicated environment configured with a tiny limit, like 5 requests per 10 seconds, so the test is quick and harmless.

I check:

- Request N+1 gets 429.
- `Retry-After` and any rate-limit headers are present and accurate.
- The counter resets after the window.
- Separate keys have separate budgets.
- 429 responses don't use up budget or trigger side effects.

On the client side I test that our code backs off and honours `Retry-After`.

I never load-test a public or shared environment.

**Follow-up they'll ask:** Your functional suite gets 429s in CI. What now? Give test clients their own key with a higher limit in test environments, lower parallelism for that service, and seed data in bulk instead of through hundreds of API calls.
</details>

### Q30 `[4-5]` How do you test a system that is eventually consistent?
<details><summary>Answer</summary>

First I find out which reads are strongly consistent, like a GET by id from the primary store, and which are eventual: search, reporting, read replicas, caches. I assert "was it saved" on the strong read and "does it show up" on the eventual one, with polling bounded by the documented consistency window.

I measure how long consistency actually takes in the test environment and alert if it grows, because that's a product signal, not just test noise. I also test the user-facing consequence, for example that the UI shows "processing" rather than an empty list.

**Follow-up they'll ask:** What if there's no documented window? Then I measure it, propose one, and get the team to agree. Otherwise every test picks its own magic timeout.
</details>

## Scenarios

### Q31 `[0-2]` How would you test a login API?
<details><summary>Answer</summary>

Happy path: valid credentials return 200 and a token or session cookie that actually works on a protected endpoint.

Negatives:

- Wrong password, unknown user, empty fields, and very long input.
- The error message doesn't reveal whether the user exists.
- Case handling for email.
- Lockout or throttling after repeated failures, if specified.

Security: credentials only over HTTPS, the password is never echoed in the response or logs, cookies have `HttpOnly` and `Secure`, and the token expires as configured. After logout, the old session or token behaves as designed.

**Follow-up they'll ask:** What did restful-booker do with a wrong password? It returned 200 with `{"reason":"Bad credentials"}`, not 401. I'd assert the real behaviour and report it as a contract issue.
</details>

### Q32 `[0-2]` You get a 500 from an endpoint. What do you do?
<details><summary>Answer</summary>

First I reproduce it with a minimal curl command, so I'm sure it's not my test code. Then I narrow the input: which field or value triggers it. I capture the request id or timestamp so the developer can find the server log.

If the 500 comes from bad input, the bug is "server should return 4xx with a message". If it comes from valid input, it's a functional bug, and I check whether it's environment-specific: a dependency down, missing config, or bad data in that environment.

The bug report gets the curl command, the response, the request id, the environment and the build version.

**Follow-up they'll ask:** How do you tell an app 500 from a gateway error? Look at the body and headers. A gateway 502 or 504 often has an HTML body from the proxy and no app headers. An app 500 usually has the app's JSON error format and request id.
</details>

### Q33 `[2-4]` This API test fails 1 run in 10. What now?
<details><summary>Answer</summary>

I don't just add a retry. First I reproduce it with `--repeat-each=20`, once with one worker and once with many. If it only fails in parallel, it's shared data or ordering. If it fails with one worker too, it's timing, the environment, or real flakiness in the service.

I look at the failing response body and the request id. The common causes, in order:

- Tests sharing data.
- Read-after-write on an eventually consistent endpoint.
- Token expiry in long runs.
- Rate limiting.
- Time zones around midnight.

Then I fix the cause: unique data per test, polling instead of an immediate read, a token-refresh fixture.

**Follow-up they'll ask:** When is a retry acceptable? As a temporary measure with a ticket, and only when the report still shows the test as flaky. Retries that hide flakiness also hide real intermittent bugs in the service.
</details>

### Q34 `[4-5]` How would you test a checkout API that charges a card through a third-party payment provider?
<details><summary>Answer</summary>

I'd split it by layer.

- Most tests run against the payment provider's sandbox or a WireMock stub. There I cover success, decline, timeout, 500 from the provider, and a slow response.
- For each, I check our order state, what the customer sees, and that we never charge twice. That means idempotency keys on our side and on the call to the provider.
- I test retries after a timeout where the provider actually succeeded. That's the classic double-charge bug.
- I test webhook handling from the provider, including duplicates and out-of-order events.
- I validate our requests to the provider against their documented schema.

A small number of tests run end to end against the sandbox in a staging environment. Card data comes only from the provider's published test cards.

**Follow-up they'll ask:** How do you test "our request timed out but the provider charged"? Configure the stub to delay past our timeout but record the charge, then check our retry uses the same idempotency key and we end with one charge and a correct order state.
</details>

### Q35 `[2-4]` How do you validate that an API action changed the database correctly?
<details><summary>Answer</summary>

After the API call I query the database, or better, a read endpoint, and check the exact rows: one order row with the right customer and status, one row per line item with the price copied at order time, timestamps in UTC.

I also check that nothing else changed. For a failed request, there should be no partial rows, which tests the transaction boundary.

I keep DB checks to what the API doesn't expose, because DB assertions couple tests to the schema. Direct queries use a read-only test account.

**Follow-up they'll ask:** Where is this practised? See [Lab 6 in SQL and data testing](../09-sql-data-testing/labs.md#lab-6-validate-the-database-after-an-api-call), which posts an order and checks the rows, including a partial-write bug.
</details>

### Q36 `[4-5]` You join a team with 2,000 Postman requests and no other API tests. What is your plan?
<details><summary>Answer</summary>

I wouldn't rewrite everything on day one.

1. Run the collections in CI with Newman so they give a signal now, and find out which ones pass, fail or are dead.
2. Identify the critical services and endpoints by risk and usage.
3. Write those as code-based tests in the team's language, with typed clients, data factories and schema validation, starting with what breaks most often.
4. Add contract tests at the seams between teams.
5. Retire Postman requests as their coverage moves into code. Keep Postman for exploration and examples.

I'd agree the plan with developers so they own tests in their repos, and track progress by risk covered, not by request count.

**Follow-up they'll ask:** How do you prove it was worth it? Bugs caught before release, flake rate, suite time and time to diagnose failures, compared before and after.
</details>

### Q37 `[4-5]` What does an API test strategy for a microservices product look like?
<details><summary>Answer</summary>

Per service, in its own pipeline:

- Unit tests.
- API tests against the service with its real database and stubbed neighbours.
- Schema validation against its OpenAPI spec.
- Provider verification of its consumers' contracts.

Between services: consumer-driven contracts and `can-i-deploy` before every deploy.

Across the system: a handful of E2E journeys on staging for revenue-critical flows, plus synthetic checks in production.

Non-functional checks run where they make sense: auth matrix, rate limits, performance against a dedicated environment, and security scans.

The strategy also names owners, data and environment rules, and which failures block a deploy. It's reviewed when the architecture changes.

**Follow-up they'll ask:** What would you measure? Escaped defects by layer, pipeline time, flake rate, and the share of failures diagnosed without needing a developer. That last one tells you whether failures are readable.
</details>

### Q38 `[4-5]` How do you approach negative testing and fuzzing at scale?
<details><summary>Answer</summary>

For each field type I keep a shared catalogue of invalid inputs: missing, null, empty, wrong type, boundaries, formats, Unicode, injection strings, extra fields. Tests are generated per endpoint from the schema plus that catalogue, so new endpoints get coverage for free.

On top of that, a schema-based fuzzer like Schemathesis runs nightly against a test environment from the OpenAPI spec, reporting any 5xx or response that breaks the spec. Findings are deduplicated and triaged like other bugs, with a rule that any 5xx on invalid input is a real bug.

I watch noise: if the fuzzer produces findings nobody fixes, I tune it or narrow it rather than letting the team ignore it.

**Follow-up they'll ask:** What does fuzzing not find? Business logic bugs, like a discount applied twice. Those still need designed tests.
</details>

### Q39 `[4-5]` An API change caused an incident even though all tests passed. How do you respond?
<details><summary>Answer</summary>

First, help fix and contain. Then run a blameless review focused on the gap: what would have caught it, at which layer, and why it wasn't there.

Typical gaps:

- The provider updated its own tests along with the breaking change, and no consumer contract existed.
- Tests ran against data that didn't have the production edge case, like NULLs or a large volume.
- Behaviour that depends on config only in production.

The output is a specific change: add a contract for that seam, add the edge case to seed data, add a test for that config, or add a canary or synthetic check. I also add a test that reproduces the incident.

I report back on whether the change would have caught it, rather than just "added more tests".

**Follow-up they'll ask:** How do you stop it becoming a blame exercise? Talk about the system and the signals, not people, and make every action item a change to process or tooling with an owner and a date.
</details>
