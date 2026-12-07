# API testing: cheatsheet

> One page of commands, snippets and checklists for API testing with curl, Playwright, ajv, pytest, Pact and Newman. For every level, used most at `[2-4]`.

## curl

| Task | Command |
|---|---|
| Status line + headers + body | `curl -sS -i <url>` |
| Status code only | `curl -sS -o /dev/null -w '%{http_code}\n' <url>` |
| Full request/response debug, TLS | `curl -sS -v <url>` |
| JSON POST | `curl -sS -X POST <url> -H 'Content-Type: application/json' -d '{"a":1}'` |
| Bearer auth | `curl -sS <url> -H 'Authorization: Bearer <token>'` |
| Basic auth | `curl -sS -u user:pass <url>` |
| Cookie | `curl -sS <url> -H 'Cookie: token=<token>'` |
| Conditional GET | `curl -sS -o /dev/null -w '%{http_code}\n' -H 'If-None-Match: <etag>' <url>` |
| CORS preflight | `curl -sS -i -X OPTIONS <url> -H 'Origin: https://app.example.com' -H 'Access-Control-Request-Method: POST'` |
| Timing | `curl -sS -o /dev/null -w 'connect=%{time_connect} ttfb=%{time_starttransfer} total=%{time_total}\n' <url>` |
| Follow redirects | `curl -sS -L <url>` |
| Pretty JSON / pick a field | `curl -sS <url> \| jq '.items[0].id'` |

Remember: `-d` without a `Content-Type` sends `application/x-www-form-urlencoded`.

## Status codes to assert

```
200 OK            read/update with body      400 bad input           409 conflict / duplicate
201 Created       + Location header          401 not authenticated   412 precondition failed (ETag)
202 Accepted      async, poll Location       403 not allowed         415 wrong Content-Type
204 No Content    delete/update, no body     404 not found           422 valid JSON, invalid meaning
304 Not Modified  use cached copy            405 method not allowed  429 rate limited (+ Retry-After)
                                             406 can't produce Accept   5xx on bad input = BUG
```

Safe: GET HEAD OPTIONS. Idempotent: GET HEAD OPTIONS PUT DELETE. Not idempotent: POST, PATCH (by default).

## Playwright `request`

```ts
import { test, expect } from '@playwright/test';

test.use({ baseURL: 'https://restful-booker.herokuapp.com' });

test('shape of a request test', async ({ request }) => {
  const res = await request.post('/booking', {
    data: { firstname: 'Ada' },                 // JSON body
    // form: { a: '1' },                        // x-www-form-urlencoded
    // multipart: { file: { name, mimeType, buffer } },
    params: { dryRun: 'true' },                 // query string
    headers: { 'X-Request-Id': 'lab-1' },
    timeout: 10_000,
    // failOnStatusCode: true,                  // throw on 4xx/5xx
  });
  expect(res.status()).toBe(500);               // assert exact codes
  expect(res.headers()['content-type']).toContain('text/plain');
  // const body = await res.json();             // or res.text(), res.body()
});
```

| Need | Snippet |
|---|---|
| Any 2xx | `await expect(res).toBeOK()` |
| Partial object match | `expect(body).toMatchObject({ id: 1 })` |
| Exact object | `expect(body).toEqual({...})` |
| Poll until | `await expect.poll(async () => (await (await request.get(url)).json()).status, { timeout: 10_000 }).toBe('done')` |
| Separate context (per role) | `const ctx = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Authorization: 'Bearer <token>' } })` then `await ctx.dispose()` |
| Share cookies with UI | `page.request.get('/api/me')` |
| Run one file, repeat, one worker | `npx playwright test tests/x.spec.ts --repeat-each=20 --workers=1` |
| Override TZ | `TZ=UTC npx playwright test` |

Base URL rule: `new URL(path, baseURL)`. A path starting with `/` drops any path in `baseURL`. Keep a trailing slash on `baseURL` and use relative paths if it has a path part.

## Schema validation

```ts
import Ajv from 'ajv';
const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile({
  type: 'object',
  required: ['id', 'title'],
  additionalProperties: false,
  properties: { id: { type: 'integer' }, title: { type: 'string', minLength: 1 } },
});
expect(validate(body), ajv.errorsText(validate.errors)).toBe(true);
```

```ts
import { z } from 'zod';
const Post = z.object({ id: z.number().int(), title: z.string().min(1) }).strict();
const parsed = Post.safeParse(body);
expect(parsed.success).toBe(true);
```

## pytest + requests

```python
r = requests.post(url, json=body, headers={"Accept": "application/json"}, timeout=15)
assert r.status_code == 201, r.text
assert r.json()["id"]
```

| Need | Snippet |
|---|---|
| Table-driven cases | `@pytest.mark.parametrize("field", ["name", "price"])` |
| Known bug, flips when fixed | `@pytest.mark.xfail(strict=True, reason="BUG-123")` |
| Setup + teardown | fixture with `yield` |
| Run quietly / by name | `pytest -q -k missing_field` |

## JWT quick look

```bash
# Decode the payload (middle part). Add '=' padding if base64 complains.
echo '<token>' | cut -d. -f2 | tr '_-' '/+' | base64 -d; echo
date -u +%s     # compare with "exp"
```

Test: expired, not-yet-valid, wrong `aud`, tampered payload, `alg: none`, missing scope, after logout.

## GraphQL

```bash
curl -sS <url>/graphql -H 'Content-Type: application/json' \
  -d '{"query":"query($id: ID!){ product(id:$id){ id name } }","variables":{"id":"1"}}' | jq '.errors, .data'
```

Always assert `errors` is absent before checking `data`. Status 200 proves nothing.

## Pact (JS)

| Step | Command / code |
|---|---|
| Consumer test | `new PactV3({ consumer, provider, dir: 'pacts' })` → `.given().uponReceiving().withRequest().willRespondWith()` → `executeTest(mock => ...)` |
| Matchers | `MatchersV3.integer(10)`, `string('Mug')`, `decimal(8.5)`, `eachLike({...})`, `regex(/\d+/, '42')` |
| Provider verify | `new Verifier({ provider, providerBaseUrl, pactUrls, stateHandlers }).verifyProvider()` |
| Turn off usage tracking | `export PACT_DO_NOT_TRACK=true` |
| Gate a deploy (with a broker) | `pact-broker can-i-deploy --pacticipant <name> --version <sha> --to-environment production` (Pact Broker CLI) |

## Newman

```bash
npx newman run collection.json -e env.json --reporters cli,junit --reporter-junit-export results/newman.xml
npx newman run collection.json -e env.json -n 3 --bail     # 3 iterations, stop on first failure
npx newman run collection.json -d data.csv                 # data-driven iterations
```

Postman test script: `pm.test('status 201', () => pm.response.to.have.status(201));` and `pm.collectionVariables.set('id', pm.response.json().id);`

## Mock servers

| Tool | Start |
|---|---|
| Prism from OpenAPI | `npx @stoplight/prism-cli mock openapi.yaml` (port 4010 by default) |
| WireMock in Docker | `docker run -p 8080:8080 wiremock/wiremock` then stub via `POST /__admin/mappings` |
| Playwright UI stub | `await page.route('**/api/products', r => r.fulfill({ status: 500 }))` |

## Endpoint checklist

- [ ] Happy path: exact status, headers, full body values
- [ ] Schema: whole response validated, `required` and `additionalProperties` set
- [ ] Auth: none → 401, wrong role → 403, another user's id → 403/404
- [ ] Validation: missing, null, wrong type, boundaries, too long, extra fields → 4xx with message, never 5xx
- [ ] Nothing written on failure
- [ ] Idempotency: repeat PUT/DELETE; POST with idempotency key; concurrent repeat
- [ ] Lists: pagination walk (no gaps/repeats), filters, sort with ties, empty list
- [ ] Error contract: same shape everywhere, no stack traces
- [ ] Caching headers on reads; no caching of private data
- [ ] Time fields: ISO-8601 with zone
- [ ] Async: 202 + poll with timeout, failure path, webhook signature, duplicates
- [ ] Rate limit: 429 + `Retry-After` (on a dedicated environment only)
- [ ] Request id logged on every failure
