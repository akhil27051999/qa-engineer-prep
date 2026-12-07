# 16 Check URLs concurrently with a timeout

> Check a list of URLs with a limit on parallel requests and a per-request timeout, report status or error for each, and test it against a local server instead of the internet. Level `[4-5]`.

## Problem

`checkUrls(urls, options)` returns one result per URL, **in input order**:

```ts
{ url, ok: boolean, status: number | null, error?: string, durationMs }
```

- `timeoutMs` (default 3000): abort a request that takes longer and report `timeout after <n>ms`.
- `concurrency` (default 5): at most this many requests in flight at once.
- `isOk(status)` (default: 200 to 399): which statuses count as healthy. Redirects are followed.
- No request may throw out of `checkUrls`. Network errors (connection refused, DNS failure) and invalid URLs become results with `status: null` and an `error`.

Also write `startDemoServer()`, a local HTTP server with known answers (`/health` 200, `/old-health` 301 to `/health`, `/missing` 404, `/error` 500, `/slow` responds after a delay), so the checker can be tested offline.

## Examples

```text
/health      -> ok   200
/old-health  -> ok   200  (redirect followed)
/missing     -> FAIL 404
/error       -> FAIL 500
/slow        -> FAIL null "timeout after 1000ms"
not-a-url    -> FAIL null "invalid URL"
```

## Constraints

- Node 18 or newer (global `fetch`, `AbortSignal.timeout`). Verified here on Node 26.
- Do not test against public websites: they are slow, rate-limited, and change without notice. Use a local server.
- `concurrency` must be a positive integer.

## Hints

<details><summary>Hints</summary>

- `Promise.all(urls.map(fetch))` has no concurrency limit and fails as a whole on the first rejection. Use a **worker pool**: start `concurrency` async workers that each take the next index from a shared counter until the list is empty. Write each result into `results[i]` to keep input order.
- `AbortSignal.timeout(ms)` gives a signal that aborts the request; the rejection's `name` is `TimeoutError`.
- After reading the status, cancel the body (`res.body?.cancel()`) so the connection is released.
- Node's `fetch` reports network failures as `TypeError: fetch failed` with the real reason in `error.cause.code` (for example `ECONNREFUSED`).
- Make `fetch` injectable. A fake `fetch` that counts in-flight calls is the simplest way to prove the concurrency limit.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/16-url-checker.ts](solutions/16-url-checker.ts)

1. `checkOne` validates the URL with `new URL()`, calls `fetch` with `AbortSignal.timeout`, and converts every outcome into a `UrlResult`.
2. `checkUrls` runs `min(concurrency, urls.length)` workers. Reading and incrementing `next` happens with no `await` in between, so two workers can never take the same index (JavaScript runs one piece of code at a time).
3. `startDemoServer` listens on port 0 (the OS picks a free port) on `127.0.0.1`, tracks the timers of slow responses, and `close()` clears them and calls `closeAllConnections()` so tests and the CLI exit promptly.
4. In the CLI, lines in the sample that start with `/` are paths on the demo server; full URLs are used as written.

```ts
export async function checkUrls(urls: readonly string[], options: CheckOptions = {}): Promise<UrlResult[]> {
  const { timeoutMs = 3000, concurrency = 5, isOk = (s) => s >= 200 && s < 400, fetchImpl = fetch } = options;
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError('concurrency must be a positive integer');
  const results: UrlResult[] = new Array(urls.length);
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const i = next++;
      results[i] = await checkOne(urls[i], timeoutMs, isOk, fetchImpl);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  return results;
}
```

</details>

## Complexity

O(n) requests and O(n) memory for results. Wall-clock time is roughly `ceil(n / concurrency) × typical response time`, and never more than `ceil(n / concurrency) × timeoutMs` for the requests themselves.

## The tests you'd write

| Case | Why |
|---|---|
| 200 | Baseline |
| 301 to 200 | Redirects followed |
| 404 and 500 | Not ok, but status is reported |
| Slow endpoint with a 100 ms timeout | `status: null`, timeout message, and the call really returns early |
| Port with nothing listening | `ECONNREFUSED` reported, not thrown |
| Invalid URL | No request made, clear error |
| Custom `isOk` (404 expected) | Option works |
| Slowest URL first | Results still in input order |
| Empty list | Returns `[]` |
| Fake `fetch` with 12 URLs, concurrency 3 | Peak in-flight is exactly 3 |
| Concurrency `0` | Rejected |

From [solutions/16-url-checker.test.ts](solutions/16-url-checker.test.ts):

```ts
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkUrls, startDemoServer } from './16-url-checker.ts';

let base = '';
let close: () => Promise<void> = async () => {};
before(async () => {
  const demo = await startDemoServer(1000);
  base = demo.baseUrl;
  close = demo.close;
});
after(() => close());

test('slow endpoint times out with status null', async () => {
  const [r] = await checkUrls([`${base}/slow`], { timeoutMs: 100 });
  assert.equal(r.ok, false);
  assert.equal(r.status, null);
  assert.equal(r.error, 'timeout after 100ms');
});

test('never more than `concurrency` requests in flight', async () => {
  let inFlight = 0;
  let peak = 0;
  const fakeFetch = (async () => {
    inFlight++;
    peak = Math.max(peak, inFlight);
    await sleep(10);
    inFlight--;
    return new Response(null, { status: 204 });
  }) as unknown as typeof fetch;
  const urls = Array.from({ length: 12 }, (_, i) => `http://checkout-api.example.com/item/${i}`);
  await checkUrls(urls, { concurrency: 3, fetchImpl: fakeFetch });
  assert.equal(peak, 3);
});
```

## Run it

The sample lists paths, so the CLI starts the demo server on a random local port and prints it as `<demo>`. Timeout is 1000 ms and concurrency 3 in the CLI.

```text
$ npx tsx solutions/16-url-checker.ts samples/16-urls.txt; echo "exit=$?"
OK    200  <demo>/health                  
OK    200  <demo>/old-health              
FAIL  404  <demo>/missing                 
FAIL  500  <demo>/error                   
FAIL  -    <demo>/slow                    timeout after 1000ms
FAIL  -    not-a-valid-url                invalid URL
2/6 healthy
exit=1
```

## Follow-ups

- **HEAD vs GET**: HEAD is cheaper, but some servers answer HEAD with 405 or a different status. Try HEAD and fall back to GET on 405.
- **Retry transient failures**: wrap `checkOne` with the retry helper from task [14](14-retry-with-backoff.md), but only for timeouts, connection errors and 5xx, never for 404.
- **Per-host limits**: 50 URLs on one host and 50 on others need a limit per host, not only a global one, to avoid hammering a single server. This is also why you never point such a tool at someone else's production site at high concurrency.
- **Where SDETs use it**: post-deploy smoke checks, broken-link checks over a sitemap, and checking every URL in API documentation still responds.
