# 14 Retry helper with exponential backoff

> Write `retry(fn, options)` for async functions: exponential delays, a cap, optional jitter, and a way to stop retrying errors that will never succeed. Then test it without real waiting. Level `[2-4]`.

## Problem

`retry(fn, options)` calls the async function `fn(attempt)` until it resolves, and returns its value.

- `retries` (default 3): extra attempts after the first, so 3 means at most 4 calls.
- Delay before retry number `r` (1-based): `baseDelayMs * factor^(r - 1)`, capped at `maxDelayMs`. Defaults: 200 ms, factor 2, cap 5000 ms.
- `jitter` (default off): "full jitter", wait a random time between 0 and the computed delay.
- `shouldRetry(error, attempt)`: return `false` for errors that will never succeed on retry (HTTP 400, 401, validation errors). Those are rethrown **unchanged** and immediately.
- When retries run out, throw a `RetryError` whose `attempts` is the number of calls made and whose `cause` is the last error.
- `onRetry` callback for logging; `sleep` and `random` can be injected for tests.

## Examples

```text
fn fails twice, then succeeds; retries=3, base=100ms
  attempt 1 fails -> wait 100ms
  attempt 2 fails -> wait 200ms
  attempt 3 succeeds -> returns the value

fn always fails; retries=2, base=50ms
  waits 50ms, 100ms, then throws RetryError (attempts=3, cause=last error)
```

## Constraints

- `retries` must be an integer `>= 0`; otherwise reject with `RangeError`.
- Tests must not take seconds to run.

## Hints

<details><summary>Hints</summary>

- A `for (let attempt = 1; ; attempt++)` loop with `try { return await fn(attempt) } catch (error) { ... }` is easier to read than recursion.
- Decide the order inside `catch`: first "is this retryable?", then "do I have attempts left?", then wait.
- Make time injectable. If the function takes `sleep` as an option, tests can pass a fake that records the requested delays and resolves immediately.
- Jitter matters when many clients retry at the same time: without it they all hit the recovering service at the same moments.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/14-retry-backoff.ts](solutions/14-retry-backoff.ts)

1. `backoffDelay(retry, opts)` is a pure function, so the delay maths can be tested on its own.
2. `retry` validates `retries`, then loops. Non-retryable errors are rethrown as they are, so callers can still check `err.status`.
3. On exhaustion, `RetryError` uses the standard `cause` option of `Error` (ES2022), which keeps the original stack available for debugging.
4. The default `sleep` uses `setTimeout` from `node:timers/promises`.

```ts
export async function retry<T>(fn: (attempt: number) => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { retries = 3, shouldRetry = () => true, onRetry, sleep = (ms: number) => sleepMs(ms).then(() => undefined) } = options;
  if (!Number.isInteger(retries) || retries < 0) throw new RangeError('retries must be an integer >= 0');

  for (let attempt = 1; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      if (!shouldRetry(error, attempt)) throw error;
      if (attempt > retries) throw new RetryError(attempt, error);
      const delayMs = backoffDelay(attempt, options);
      onRetry?.({ attempt, delayMs, error });
      await sleep(delayMs);
    }
  }
}
```

</details>

## Complexity

O(retries) calls. Worst-case waiting time without jitter is the sum of the delays, for example 100 + 200 + 400 = 700 ms for 3 retries at a 100 ms base. With a cap, total wait grows at most linearly after the cap is reached.

## The tests you'd write

| Case | Why |
|---|---|
| Succeeds first time | One call, no sleep |
| Fails twice then succeeds | Exact delays `[100, 200]` via fake sleep |
| Always fails | `RetryError`, `attempts`, `cause` is the original error, exact delays |
| `retries: 0` | Exactly one call |
| Non-retryable error (`status: 400`) | Rethrown unchanged, no retry, no sleep |
| `onRetry` arguments | Logging hook gets attempt and delay |
| `fn` receives the attempt number | Contract |
| Thrown value is a string, not an `Error` | Still handled |
| `retries: -1` | Rejected |
| Delay cap, custom factor, jitter with fixed `random` | `backoffDelay` maths |
| One small real-sleep test | The default sleep really waits |

From [solutions/14-retry-backoff.test.ts](solutions/14-retry-backoff.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { retry, RetryError } from './14-retry-backoff.ts';

function failsTimes(failures: number, error: unknown = new Error('boom')) {
  let calls = 0;
  const fn = async () => {
    calls++;
    if (calls <= failures) throw error;
    return 'ok';
  };
  return { fn, calls: () => calls };
}

function fakeSleep() {
  const delays: number[] = [];
  return { sleep: async (ms: number) => void delays.push(ms), delays };
}

test('succeeds after two failures with exponential delays', async () => {
  const f = failsTimes(2);
  const s = fakeSleep();
  assert.equal(await retry(f.fn, { retries: 3, baseDelayMs: 100, sleep: s.sleep }), 'ok');
  assert.equal(f.calls(), 3);
  assert.deepEqual(s.delays, [100, 200]);
});

test('non-retryable error is rethrown unchanged with no retry', async () => {
  const badRequest = Object.assign(new Error('400 Bad Request'), { status: 400 });
  const f = failsTimes(99, badRequest);
  const s = fakeSleep();
  const shouldRetry = (e: unknown) => ((e as { status?: number }).status ?? 500) >= 500;
  await assert.rejects(retry(f.fn, { shouldRetry, sleep: s.sleep }), (err) => err === badRequest);
  assert.equal(f.calls(), 1);
  assert.deepEqual(s.delays, []);
});

test('gives up after retries + 1 calls', async () => {
  await assert.rejects(retry(failsTimes(99).fn, { retries: 2, sleep: fakeSleep().sleep }), RetryError);
});
```

## Run it

The sample defines two scenarios against a fake `inventory-api` call that fails a set number of times. Jitter is off so the delays are predictable.

```text
$ npx tsx solutions/14-retry-backoff.ts samples/14-retry.json
scenario: recovers on third attempt (fails 2x, retries=3, base=100ms)
  attempt 1 failed (ECONNRESET on attempt 1), waiting 100ms
  attempt 2 failed (ECONNRESET on attempt 2), waiting 200ms
  result: 200 OK on attempt 3
scenario: outage longer than the retry budget (fails 5x, retries=2, base=50ms)
  attempt 1 failed (ECONNRESET on attempt 1), waiting 50ms
  attempt 2 failed (ECONNRESET on attempt 2), waiting 100ms
  RetryError: gave up after 3 attempt(s): ECONNRESET on attempt 3
```

## Follow-ups

- **Honour `Retry-After`**: when a 429 or 503 response says how long to wait, use that instead of the computed delay (still capped).
- **Overall deadline**: stop retrying when total elapsed time would exceed a budget, not just after N attempts. Pass an `AbortSignal` so callers can cancel.
- **Idempotency**: only retry operations that are safe to repeat. Retrying a `POST /payments` after a timeout can charge twice unless the API supports an idempotency key.
- **Retries in tests vs in test code.** A retry helper inside test utilities (polling an eventually-consistent API) is fine. Blanket test-level retries in the runner hide flaky tests; report them as flaky (task [12](12-test-report-summary.md)) rather than letting them pass silently.
- **Testing with fake timers**: `node:test` has `mock.timers` (check the docs for the Node version you use) as an alternative to injecting `sleep`.
