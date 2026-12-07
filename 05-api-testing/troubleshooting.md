# API testing: troubleshooting

> Twelve real problems QA engineers hit with API tests, each with first checks, ranked causes, a fix and a way to prevent it. Targets `[2-4]` most; the Prevent sections lean `[4-5]`.

Commands use `curl`, `jq` (a JSON command-line tool) and `npx playwright`. Replace `<base-url>` and `<token>` with your own values.

---

## 1. 401 vs 403: "the test says Forbidden but the token is fine"

**Symptom:** a test that passed yesterday now fails with `Expected: 200, Received: 403` (or `401`). The developer says "your token is wrong", you say "the token works in Postman".

**First checks**

- `curl -sS -i <base-url>/orders/42 -H "Authorization: Bearer <token>" | sed -n '1,20p'`: shows the status *and* headers. A `WWW-Authenticate` header (for example `error="invalid_token"`) tells you it is an authentication failure.
- `echo '<token>' | cut -d. -f2 | tr '_-' '/+' | base64 -d 2>/dev/null; echo`: decodes the JWT payload (it may need `=` padding added to decode fully). Check `exp`, `aud`, `scope`/`roles`.
- `date -u +%s`: current Unix time to compare with `exp`.
- Compare the same call with an admin token. If admin works, it is authorization (403), not authentication.
- Check which user the test data belongs to: `curl ... /orders/42` with the owner's token vs another user's token.

**Likely causes**

1. Token expired (`exp` passed) because it was created once at suite start and the suite now runs longer.
2. Token is valid but for the wrong audience or missing a scope after a permissions change.
3. The test reads a resource owned by another user (shared test data).
4. The API returns `403` where the standard says `401` (restful-booker does this for a missing token), so the code misleads you.
5. Header lost on redirect: some clients drop `Authorization` when following a redirect to another host.

**Fix:** quick: fetch a fresh token in a fixture right before the test. Real: get tokens per test or per worker with a refresh margin (refresh if fewer than 60 seconds remain), and create data as the user who will read it.

**Prevent:** an auth fixture that checks `exp` and refreshes; an authorization matrix test (role x endpoint) so permission changes fail one clear test; ask the API team to follow 401 = who are you, 403 = not allowed, with a machine-readable error code.

---

## 2. Flaky API test because of shared data

**Symptom:** `GET /bookings?lastname=Smith` sometimes returns 3 rows, sometimes 5. Fails 1 run in 10, mostly in CI where tests run in parallel.

**First checks**

- `npx playwright test tests/bookings.spec.ts --workers=1 --repeat-each=10`: if it passes every time with one worker, parallel tests are interfering.
- `npx playwright test tests/bookings.spec.ts --workers=4 --repeat-each=10`: reproduces the flake.
- `grep -rn "Smith\|test@example.com\|id: 1" tests/`: finds hard-coded shared values.
- Log the full response body on failure and look for rows your test did not create.

**Likely causes**

1. Tests share fixed data (same name, email, id) and create, change or delete each other's rows.
2. A test asserts on a global count ("exactly 3 bookings") in a shared environment.
3. Other people or jobs use the same environment (very likely on public practice APIs).
4. Cleanup from a previous failed run left rows behind.

**Fix:** quick: filter assertions to rows your test created (by id). Real: each test creates its own data with a unique marker (`lastname: Lab-${Date.now()}-${workerIndex}` or a UUID), asserts only on that, and deletes it in `afterEach`.

**Prevent:** a data factory that always adds a run id; a lint/review rule against hard-coded ids; a nightly sweep that deletes data with the test prefix older than a day.

---

## 3. All API tests pass but the release broke a consumer

**Symptom:** the provider's suite is green. After deploy, the mobile app shows blank prices. The provider renamed `price` to `unitPrice` and updated their own tests.

**First checks**

- `curl -sS <base-url>/products/10 | jq 'keys'`: shows the fields the provider sends now.
- `git log -p --since="1 week ago" -- openapi.yaml`: was the spec changed, and was the change reviewed as breaking?
- Search the consumer code for the old field: `grep -rn "\.price\b" src/`.
- If you use Pact: check the broker or run provider verification locally against the consumer's latest pact.

**Likely causes**

1. Provider tests were updated with the code, so they test the new shape. Nothing checks what consumers actually use.
2. No contract tests, or contract verification is not a required pipeline step.
3. Schema validation used a schema generated from the new code, so it agreed with itself.

**Fix:** quick: add `price` back alongside `unitPrice` (expand), redeploy. Real: consumer-driven contracts with provider verification and `can-i-deploy` in the provider pipeline.

**Prevent:** an "expand, migrate, contract" rule for renames (add new field, move consumers, remove old one later); OpenAPI diff in CI that flags breaking changes; Pact verification as a merge requirement ([Lab 9](labs.md#lab-9-consumer-driven-contract-with-pact)).

---

## 4. Timestamps and time zones

**Symptom:** `expect(order.createdAt).toBe('2027-01-10')` passes on a laptop in India and fails in CI (UTC), or fails every night between 00:00 and 05:30.

**First checks**

- `curl -sS <base-url>/orders/42 | jq '.createdAt'`: is it `2027-01-10T18:30:00Z` (UTC), `+05:30` (offset), or no zone at all?
- `node -e "console.log(Intl.DateTimeFormat().resolvedOptions().timeZone, new Date().toString())"`: the test runner's time zone.
- `TZ=UTC npx playwright test tests/orders.spec.ts` then `TZ=America/New_York npx playwright test tests/orders.spec.ts`: if results differ, the test depends on local time.
- Check whether the server stores local time without a zone (a database `timestamp` column instead of `timestamptz`).

**Likely causes**

1. The test builds the expected value with local time (`new Date().toDateString()`) while the API returns UTC.
2. The API returns a time without a zone, so each client guesses.
3. Date-only fields ("delivery date") converted through a time zone and shifted by a day.
4. Daylight-saving transitions (a day with 23 or 25 hours).

**Fix:** quick: compare in UTC on both sides (`new Date(value).toISOString()`). Real: the API always returns ISO-8601 with `Z` or an offset; date-only values are plain `YYYY-MM-DD` strings with no conversion.

**Prevent:** run CI in a non-UTC zone at least once a week (`TZ=Pacific/Auckland`) to flush out hidden local-time assumptions; freeze or inject "now" in tests; add boundary cases (23:59, 00:00, DST change days).

---

## 5. Pagination off-by-one

**Symptom:** the UI shows the same 10 products on page 1 and page 2, or the last item never appears. API tests checked "page 2 returns 10 items" and passed.

**First checks**

- `for p in 0 1 2; do curl -sS "<base-url>/products?page=$p&limit=10" | jq -c '[.[].id]'; done`: shows whether paging is 0- or 1-based and if pages repeat.
- `curl -sS -i "<base-url>/products?page=1&limit=10" | grep -iE 'x-total-count|link'`: total and next links.
- Fetch the last page: `total / limit` rounded up. Is the last partial page there?
- Check sort order: is there a unique tie-breaker (`ORDER BY created_at, id`)?

**Likely causes**

1. Client and server disagree on 0- vs 1-based pages (jsonplaceholder treats `_page=0` as page 1).
2. Server computes offset as `page * limit` with 1-based pages, skipping the first page.
3. Sorting by a non-unique column, so rows with equal values move between pages.
4. Data inserted during the walk shifts offsets.

**Fix:** quick: align the client with the documented base. Real: add a unique tie-breaker to the sort and consider cursor pagination for changing data.

**Prevent:** a test that walks *all* pages and checks the set of ids equals the full set with no repeats ([Lab 5](labs.md#lab-5-pagination-filtering-and-sorting)); boundary tests for first, last, one-past-last and size 0.

---

## 6. Read-after-write returns 404 or old data (eventual consistency)

**Symptom:** `POST /products` returns `201`, the very next `GET /search?q=<name>` returns nothing. Passes on rerun.

**First checks**

- Add timing: log the time of the write and of each read. Does the item appear after 200 ms? 2 s?
- `for i in $(seq 1 10); do curl -sS -o /dev/null -w "%{http_code} " "<base-url>/search?q=MugLab"; sleep 0.5; done; echo`: how long until it shows.
- Ask or read the design: is search backed by an index updated asynchronously? Are reads served by a replica?
- Check whether `GET /products/<id>` (by id, usually primary store) is consistent while search is not.

**Likely causes**

1. Asynchronous indexing or a message queue between write and read model.
2. Reads go to a read replica with replication lag.
3. A cache in front of the read endpoint still holds the old value.

**Fix:** quick: replace the immediate read with polling: `await expect.poll(() => search(name), { timeout: 10_000 }).toContain(id)`. Real: poll with a timeout based on the system's documented consistency window, not a fixed `sleep`.

**Prevent:** a shared `waitForConsistency` helper with clear failure messages; asserting on the strongly consistent endpoint for "was it saved?" and on the eventual one only for "is it searchable?"; tracking how long consistency takes so the timeout is evidence-based.

---

## 7. Tests hit the wrong environment

**Symptom:** tests pass locally and fail in CI with `404` on a new endpoint, or, worse, test data appears in staging when you meant to use a local server.

**First checks**

- `grep -n "baseURL" playwright.config.ts`: what the config sets. Then add `console.log(test.info().project.use.baseURL)` to the failing test: what the run actually used.
- `env | grep -iE 'base_url|api_url|env'`: environment variables that override config.
- Log `res.url()` in the failing test: the full URL actually called.
- `curl -sS <base-url>/health` or `/version`: which build is deployed there.

**Likely causes**

1. `BASE_URL` set in the CI job, an `.env` file, or a shell profile, overriding the config.
2. Hard-coded URLs in some tests that bypass `baseURL`.
3. The new endpoint is not deployed to that environment yet.
4. A slash difference. Playwright resolves paths like the browser's `new URL(path, baseURL)`. With `baseURL: 'https://x/api/'` (trailing slash), `'orders'` goes to `https://x/api/orders` but `'/orders'` goes to `https://x/orders`. Without the trailing slash, even `'orders'` goes to `https://x/orders`. Check with `node -e "console.log(new URL('orders', 'https://x/api').href)"`.

**Fix:** quick: print and set the URL explicitly for the run. Real: one config source for environments (`ENV=staging` maps to a known URL set), no URLs in test files.

**Prevent:** log the base URL and the deployed version at the start of every run; a guard that refuses to run destructive tests against anything that looks like production; ban absolute URLs in tests with a lint rule.

---

## 8. SSL / TLS errors

**Symptom:** `Error: self-signed certificate in certificate chain`, `unable to get local issuer certificate`, or `CERT_HAS_EXPIRED` from Node or Python, while the browser opens the same URL.

**First checks**

- `curl -sS -v https://<host>/ -o /dev/null 2>&1 | grep -iE 'subject|issuer|expire|SSL'`: shows the certificate chain and expiry.
- `openssl s_client -connect <host>:443 -servername <host> </dev/null 2>/dev/null | openssl x509 -noout -issuer -dates`: issuer and validity dates.
- `curl -k https://<host>/`: if it works with `-k` (skip verification), the problem is trust, not the network.
- Check for a corporate proxy that re-signs HTTPS traffic with its own certificate.

**Likely causes**

1. Test environment uses a self-signed or internal CA certificate that Node/Python do not trust.
2. Corporate proxy intercepting TLS.
3. Certificate expired on the test environment.
4. Wrong hostname (certificate for `staging.example.com`, you called an IP address).

**Fix:** quick, test environments only: `ignoreHTTPSErrors: true` in the Playwright config or context. Real: trust the internal CA: `NODE_EXTRA_CA_CERTS=/path/to/ca.pem` for Node, `REQUESTS_CA_BUNDLE=/path/to/ca.pem` for Python requests.

**Prevent:** never disable verification for production-like targets; monitor certificate expiry on test environments; keep the internal CA file in the CI image.

---

## 9. 429 Too Many Requests in CI

**Symptom:** the suite passes locally with 2 workers and fails in CI with 8 workers, with random `429` responses.

**First checks**

- `curl -sS -i <base-url>/products | grep -iE 'x-ratelimit|ratelimit|retry-after'`: the limit and remaining budget.
- Count calls per run: add a counter in a request wrapper or check the HTML report's network data.
- Check what the limit is keyed on: one shared API key for all CI jobs? CI egress IP shared with other teams?

**Likely causes**

1. More workers means more requests per second than the limit allows.
2. All CI jobs share one API key or IP, so parallel pipelines share one budget.
3. Setup creates data through the API in loops instead of a seed.
4. Retries without backoff make it worse.

**Fix:** quick: lower workers for that project, or honour `Retry-After` in a wrapper. Real: a separate, higher limit (or a bypass) for test clients in test environments, and seed data in bulk.

**Prevent:** a dedicated API key per pipeline in test environments; a test that checks the limit itself works (exceed it on purpose against a local or dedicated environment, never a public site).

---

## 10. 400 / 415 because of the wrong Content-Type

**Symptom:** the same body works in Postman and fails from the test with `400 Bad Request`, `415 Unsupported Media Type`, or a `500`.

**First checks**

- `curl -sS -v <base-url>/login -d '{"a":1}' 2>&1 | grep -i '^> content-type'`: curl's `-d` sends `application/x-www-form-urlencoded` unless you set the header.
- See exactly what your test sends: start a local echo server with `node -e "require('http').createServer((q,s)=>{console.log(q.method,q.url,q.headers['content-type']);s.end('{}')}).listen(9999)"`, point the test's `baseURL` at `http://localhost:9999`, and read the printed `Content-Type`.
- Compare against Postman's generated code (Code button) for the working request.

**Likely causes**

1. Using `form:` instead of `data:` in Playwright (or `data=` instead of `json=` in Python requests).
2. Manually `JSON.stringify`-ing the body and also passing an object, or sending a string without a `Content-Type`.
3. The endpoint expects `multipart/form-data` for uploads.

**Fix:** quick: send `Content-Type: application/json` and a JSON body (`data:` in Playwright, `json=` in requests). Real: one API client helper that sets headers once.

**Prevent:** an API client wrapper per service; a negative test that sends the wrong type and expects `415`, so a server returning `500` gets caught ([Lab 1](labs.md#lab-1-http-by-hand-with-curl) shows restful-booker returning `500` here).

---

## 11. Works in Postman, CORS error in the browser

**Symptom:** UI test fails; browser console shows `blocked by CORS policy: No 'Access-Control-Allow-Origin' header`. The same API call works in Postman and in Playwright `request` tests.

**First checks**

- `curl -sS -i -X OPTIONS <base-url>/orders -H 'Origin: https://<frontend-host>' -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type'`: shows what the preflight returns.
- Check the exact origin the UI runs on (scheme, host and port all count: `http://localhost:3000` is not `http://localhost:5173`).
- In Playwright: `page.on('console', m => console.log(m.text()))` or open the trace to see the failed preflight.

**Likely causes**

1. The front-end origin is not in the API's allowed list for this environment.
2. A new custom header (for example `X-Request-Id`) is not in `Access-Control-Allow-Headers`.
3. `Access-Control-Allow-Origin: *` combined with credentials (cookies), which browsers reject.
4. An error response (500, 401) from a gateway that does not add CORS headers, so the real error is hidden.

**Fix:** quick: add the origin or header to the API's CORS config for that environment. Real: CORS config per environment in code, reviewed like any other config.

**Prevent:** an API test that sends the preflight for each front-end origin and asserts the headers; remember `request`-fixture tests never exercise CORS, so at least one browser test must call the real API.

---

## 12. GraphQL test passes but the feature is broken

**Symptom:** a GraphQL test asserts `status 200` and passes. The UI shows an error toast for the same query.

**First checks**

- `curl -sS <base-url>/graphql -H 'Content-Type: application/json' -d '{"query":"{ product(id: \"1\") { id name } }"}' | jq '.errors'`: any errors in the body?
- Check for partial data: `jq '.data'` may be partly `null` with the error's `path` pointing at the broken field.
- Compare the test's query with the one the UI sends (copy it from browser dev tools).

**Likely causes**

1. The test only checks HTTP status, and GraphQL returns 200 with `errors`.
2. The test queries fewer fields than the UI, so it never touches the failing resolver.
3. Field-level authorization denies one field for the UI's user.

**Fix:** quick: assert `body.errors` is undefined before anything else. Real: a `gql()` helper that fails on unexpected `errors` and returns `data`.

**Prevent:** contract or snapshot tests using the UI's real queries (persisted queries help); schema diff checks in CI ([Lab 7](labs.md#lab-7-graphql-errors-inside-a-200)).
