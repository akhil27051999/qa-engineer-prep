import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { backoffDelay, retry, RetryError } from './14-retry-backoff.ts';

/** A fake async function that fails `failures` times, then returns 'ok'. Records how often it was called. */
function failsTimes(failures: number, error: unknown = new Error('boom')) {
  let calls = 0;
  const fn = async () => {
    calls++;
    if (calls <= failures) throw error;
    return 'ok';
  };
  return { fn, calls: () => calls };
}

/** Records requested delays instead of waiting. */
function fakeSleep() {
  const delays: number[] = [];
  return { sleep: async (ms: number) => void delays.push(ms), delays };
}

describe('backoffDelay', () => {
  test('doubles from the base', () => {
    assert.deepEqual([1, 2, 3, 4].map((r) => backoffDelay(r, { baseDelayMs: 100 })), [100, 200, 400, 800]);
  });
  test('is capped at maxDelayMs', () => assert.equal(backoffDelay(10, { baseDelayMs: 100, maxDelayMs: 1000 }), 1000));
  test('custom factor', () => assert.equal(backoffDelay(3, { baseDelayMs: 100, factor: 3 }), 900));
  test('full jitter scales by random()', () => {
    assert.equal(backoffDelay(2, { baseDelayMs: 100, jitter: true, random: () => 0.5 }), 100);
    assert.equal(backoffDelay(2, { baseDelayMs: 100, jitter: true, random: () => 0 }), 0);
  });
});

describe('retry', () => {
  test('first-try success: one call, no sleep', async () => {
    const f = failsTimes(0);
    const s = fakeSleep();
    assert.equal(await retry(f.fn, { sleep: s.sleep }), 'ok');
    assert.equal(f.calls(), 1);
    assert.deepEqual(s.delays, []);
  });

  test('succeeds after two failures with exponential delays', async () => {
    const f = failsTimes(2);
    const s = fakeSleep();
    assert.equal(await retry(f.fn, { retries: 3, baseDelayMs: 100, sleep: s.sleep }), 'ok');
    assert.equal(f.calls(), 3);
    assert.deepEqual(s.delays, [100, 200]);
  });

  test('gives up after retries + 1 calls and keeps the last error as cause', async () => {
    const original = new Error('still down');
    const f = failsTimes(99, original);
    const s = fakeSleep();
    await assert.rejects(retry(f.fn, { retries: 2, baseDelayMs: 50, sleep: s.sleep }), (err: unknown) => {
      assert.ok(err instanceof RetryError);
      assert.equal(err.attempts, 3);
      assert.equal(err.cause, original);
      return true;
    });
    assert.equal(f.calls(), 3);
    assert.deepEqual(s.delays, [50, 100]);
  });

  test('retries: 0 means exactly one call', async () => {
    const f = failsTimes(1);
    await assert.rejects(retry(f.fn, { retries: 0, sleep: fakeSleep().sleep }), RetryError);
    assert.equal(f.calls(), 1);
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

  test('onRetry is told the attempt number and delay', async () => {
    const seen: Array<[number, number]> = [];
    await retry(failsTimes(2).fn, {
      baseDelayMs: 10,
      sleep: fakeSleep().sleep,
      onRetry: ({ attempt, delayMs }) => seen.push([attempt, delayMs]),
    });
    assert.deepEqual(seen, [[1, 10], [2, 20]]);
  });

  test('fn receives the attempt number', async () => {
    const attempts: number[] = [];
    await retry(async (n) => {
      attempts.push(n);
      if (n < 3) throw new Error('x');
    }, { sleep: fakeSleep().sleep });
    assert.deepEqual(attempts, [1, 2, 3]);
  });

  test('a thrown non-Error value is still handled', async () => {
    await assert.rejects(retry(failsTimes(9, 'plain string').fn, { retries: 1, sleep: fakeSleep().sleep }), /plain string/);
  });

  test('invalid retries rejected', async () => {
    await assert.rejects(retry(async () => 1, { retries: -1 }), RangeError);
  });

  test('real sleep actually waits (small delays)', async () => {
    const start = performance.now();
    await retry(failsTimes(2).fn, { baseDelayMs: 20 });
    assert.ok(performance.now() - start >= 55, 'expected roughly 20 + 40 ms of waiting');
  });
});
