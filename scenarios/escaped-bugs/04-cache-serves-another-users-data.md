# 04 Cache served another user's data

> A caching change meant to speed up the product catalogue made the CDN store personalised account responses and serve them to other users. Covers HTTP caching headers, multi-user testing, environment parity and privacy incidents. Targets `[4-5]` most.

## The bug report

ShopLite's web app sits behind a CDN (content delivery network: a shared cache close to users). The account page calls `GET /api/account/summary`, which returns the signed-in user's name, email, shipping city, the last four digits of their saved card and their last three orders.

- **2026-06-16 13:00 UTC**: the platform team deploys a change to reduce load on the catalogue API: a shared middleware now sets `Cache-Control: public, max-age=60` on **every** `GET` under `/api/`.
- **2026-06-16 13:40 UTC**: a customer posts in the help chat:
  > "My account page shows someone else's name and their orders. I refreshed and now it's a different stranger."
- More reports follow within minutes. Logs later show **3,412** account-summary responses served from the CDN cache to a user other than the owner, exposing data from **1,977** accounts, between 13:00 and 15:25 UTC.
- No passwords or full card numbers were exposed. The incident is treated as a personal-data breach and handed to the privacy team.

## Before you open the answers: how would testing have caught this?

1. What decides whether a CDN may store a response and give it to someone else?
2. Which response headers would you check on an endpoint that returns personal data?
3. Why does a test with one user never catch this kind of bug?
4. Did the test environment have the same caching layer as production?
5. What should a "performance change" be tested for besides speed?

<details><summary>Investigation</summary>

1. **Stop the bleeding first.** On-call purges the CDN cache for `/api/account/*` and adds an edge rule to bypass cache for that path. Reports stop.
2. **Check the response headers.** `curl -sI` against production shows `Cache-Control: public, max-age=60` and a CDN header such as `Age: 37` (seconds the response has been in cache). The `Age` header proves the user got a stored copy.
3. **Check the cache key.** The CDN's default cache key is the URL. Every user requests the same URL, `/api/account/summary`. The session cookie and `Authorization` header are not part of the key.
4. **Find the change.** The deploy at 13:00 added the middleware. Before that, the endpoint sent no `Cache-Control` header and the CDN was configured not to cache responses without one.
5. **Size the exposure.** Join CDN logs (cache status `HIT`, path, client session) with app logs (which user's data was in the stored response) to list every exposed account. This list goes to the privacy team.

</details>

<details><summary>Root cause</summary>

`Cache-Control: public` tells every cache, including shared ones like a CDN, that it may store the response and reuse it for other requests. The HTTP caching standard (RFC 9111) normally stops shared caches from storing responses to requests that carry an `Authorization` header, **but `public` explicitly overrides that protection**. Requests authenticated only by a cookie have no such protection at all.

So the chain was:

1. A blanket rule ("cache all API GETs") was applied without a list of which GETs are personalised.
2. The account endpoint inherited `public, max-age=60`.
3. The CDN keyed on URL only, so the first user's response was served to everyone for 60 seconds, then the next user's, and so on.

The correct headers for personalised data are `Cache-Control: private` (only the user's own browser may store it) or `Cache-Control: no-store` (nobody stores it). `Vary: Cookie` or `Vary: Authorization` tells caches to key on that header, but CDN support for `Vary` differs between products and settings, so it is a second layer, not the main fix.

</details>

<details><summary>Why tests missed it</summary>

- **No CDN in the test environment.** Staging served requests straight from the app servers, so a `public` header had no effect there. This is the main gap: an environment-parity problem.
- **Every test used one user at a time.** A test that logs in as user A and checks A's data passes even if the server would hand A's data to B.
- **Nobody asserted on headers.** API tests checked status codes and body fields, not `Cache-Control`.
- **The change was reviewed as a performance change.** The review checked that catalogue load dropped. Nobody asked "which responses are now cacheable that were not before?"

</details>

<details><summary>The test(s) that would have caught it</summary>

**1. Header contract test on every personalised endpoint.** Fast, runs on every PR, does not need a CDN. Targets the scenario app; tokens come from CI secrets.

```ts
import { test, expect } from '@playwright/test';

const personalised = ['/api/account/summary', '/api/orders', '/api/cart', '/api/addresses'];

for (const path of personalised) {
  test(`${path} must not be stored by shared caches`, async ({ request }) => {
    const res = await request.get(path, {
      headers: { Authorization: `Bearer ${process.env.USER_A_TOKEN}` },
    });
    expect(res.ok()).toBeTruthy();
    const cacheControl = res.headers()['cache-control'] ?? '';
    expect(cacheControl).toMatch(/\b(private|no-store)\b/);
    expect(cacheControl).not.toMatch(/\bpublic\b/);
    expect(cacheControl).not.toMatch(/s-maxage/);
  });
}
```

Better still, generate the list from the OpenAPI spec (every operation with a security requirement) so a new endpoint is covered automatically.

**2. Two-user test through the real edge.** Runs against a pre-production environment that goes through the same CDN configuration as production.

```ts
import { test, expect, request as playwrightRequest } from '@playwright/test';

test('two users requesting the same URL each get their own data', async () => {
  const baseURL = process.env.EDGE_URL; // pre-prod URL that goes through the CDN
  const asUser = (token: string | undefined) =>
    playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Authorization: `Bearer ${token}` } });

  const userA = await asUser(process.env.USER_A_TOKEN);
  const userB = await asUser(process.env.USER_B_TOKEN);

  const a = await (await userA.get('/api/account/summary')).json();
  const b = await (await userB.get('/api/account/summary')).json();

  expect(a.email).toBe('qa-user-a@example.com');
  expect(b.email).toBe('qa-user-b@example.com');

  await userA.dispose();
  await userB.dispose();
});
```

**3. Exploratory charter for any caching change:** "Log in as two different users in two browsers. Load every page with personal data in both, alternating. Check the `Age` and `Cache-Control` headers in dev tools."

</details>

<details><summary>Postmortem</summary>

### Postmortem: CDN served account data to the wrong users

**Date of incident:** 2026-06-16  
**Status:** Final  
**Severity:** SEV1 (personal data exposed)  
**Author role:** QA lead

#### Summary

A middleware change set `Cache-Control: public, max-age=60` on all API GET responses. The CDN stored personalised account summaries and served them to other users for 2 hours 25 minutes. The cache was purged, the change rolled back, and personalised endpoints now send `Cache-Control: private, no-store`.

#### User impact

- 3,412 responses showed one customer's account summary to a different customer.
- 1,977 accounts had name, email, shipping city, last four card digits and recent order items exposed.
- No passwords, full card numbers or payment ability exposed.
- The privacy team handled the breach assessment and customer notifications.

#### Detection

A customer report via help chat, 40 minutes after deploy. No automated check compared response owner with requester.

#### Timeline

| Time (UTC) | Event |
|---|---|
| 2026-06-16 13:00 | Caching middleware deployed |
| 2026-06-16 13:40 | First customer report |
| 2026-06-16 13:58 | Incident declared SEV1 |
| 2026-06-16 14:20 | Edge rule added to bypass cache for `/api/account/*`; cache purged |
| 2026-06-16 15:25 | Middleware rolled back; all API paths purged; exposure ends |
| 2026-06-17 18:00 | Exposure list delivered to privacy team |
| 2026-06-23 10:00 | Allow-list based caching (only named public endpoints cacheable) deployed |

The 14:20 edge rule covered only `/api/account/*`; other personalised paths stayed cacheable until the 15:25 rollback.

#### Root cause

A blanket caching rule made personalised responses `public`. `public` lets shared caches store responses even for authenticated requests. The CDN keyed on URL only, so stored personal data was served to anyone requesting that URL.

#### Why testing missed it

- The test environment had no CDN, so caching headers had no visible effect.
- All tests used a single user.
- No test asserted on `Cache-Control` for personalised endpoints.
- The change was reviewed only for its performance goal.

#### What went well

- On-call found the header and cache hits within minutes.
- CDN and app logs were detailed enough to list every exposed account.

#### What went poorly

- The first mitigation covered one path, not all personalised paths.
- The design was deny-list ("cache everything") instead of allow-list ("cache only these").
- A customer found it.

#### Action items

| # | Action | Type | Owner role | Priority |
|---|---|---|---|---|
| 1 | Header contract test for every authenticated endpoint, generated from the OpenAPI spec | Test gap | SDET | P1 |
| 2 | Two-user test suite through a CDN-fronted pre-prod environment | Test gap | QA engineer | P1 |
| 3 | Put pre-prod behind the same CDN configuration as production | Tooling | Platform engineer | P1 |
| 4 | Caching is allow-list only: endpoints must opt in to `public` | Process | Platform lead | P1 |
| 5 | Production synthetic check: two canary users, alert if one sees the other's data | Tooling | SRE | P2 |
| 6 | Security review required for changes to caching, auth or CDN rules | Process | Engineering manager | P2 |

#### Lessons for the wider team

Personal data must be `private` or `no-store`. Test with two users, through the same caching layers production has.

</details>

<details><summary>What interviewers listen for</summary>

- `[0-2]`: You suggest logging in as two different users and checking each sees only their own data. You know a cache can serve stored copies and that headers control it.
- `[2-4]`: You name `Cache-Control: private`/`no-store` versus `public`, write an API test that asserts headers on every personalised endpoint, and point out the test environment had no CDN.
- `[4-5]`: You treat it as a security and privacy incident first (contain, purge, size the exposure, involve the privacy team), push for allow-list caching and environment parity, add a production synthetic two-user canary, and explain why `Vary` alone is not a safe fix.

</details>
