import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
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

/** A port that was free a moment ago and now has nothing listening: connection refused. */
async function closedPortUrl(): Promise<string> {
  const srv = createServer();
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address() as { port: number };
  await new Promise<void>((r) => srv.close(() => r()));
  return `http://127.0.0.1:${port}/`;
}

describe('checkUrls against a local server', () => {
  test('200 is ok', async () => {
    const [r] = await checkUrls([`${base}/health`]);
    assert.equal(r.ok, true);
    assert.equal(r.status, 200);
  });
  test('redirect is followed to its 200', async () => {
    const [r] = await checkUrls([`${base}/old-health`]);
    assert.deepEqual([r.ok, r.status], [true, 200]);
  });
  test('404 and 500 are not ok but have a status', async () => {
    const results = await checkUrls([`${base}/missing`, `${base}/error`]);
    assert.deepEqual(results.map((r) => [r.ok, r.status]), [[false, 404], [false, 500]]);
  });
  test('slow endpoint times out with status null', async () => {
    const [r] = await checkUrls([`${base}/slow`], { timeoutMs: 100 });
    assert.equal(r.ok, false);
    assert.equal(r.status, null);
    assert.equal(r.error, 'timeout after 100ms');
    assert.ok(r.durationMs < 900, `took ${r.durationMs}ms, timeout did not cut it short`);
  });
  test('connection refused is reported, not thrown', async () => {
    const [r] = await checkUrls([await closedPortUrl()]);
    assert.equal(r.ok, false);
    assert.equal(r.status, null);
    assert.equal(r.error, 'ECONNREFUSED');
  });
  test('invalid URL is reported without a request', async () => {
    const [r] = await checkUrls(['not a url']);
    assert.deepEqual([r.ok, r.status, r.error], [false, null, 'invalid URL']);
  });
  test('custom isOk can treat 404 as expected', async () => {
    const [r] = await checkUrls([`${base}/missing`], { isOk: (s) => s === 404 });
    assert.equal(r.ok, true);
  });
  test('results keep input order even when the first URL is slowest', async () => {
    const urls = [`${base}/slow`, `${base}/health`, `${base}/missing`];
    const results = await checkUrls(urls, { timeoutMs: 100, concurrency: 3 });
    assert.deepEqual(results.map((r) => r.url), urls);
  });
  test('empty list returns empty results', async () => assert.deepEqual(await checkUrls([]), []));
});

describe('checkUrls concurrency (fake fetch)', () => {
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
    const results = await checkUrls(urls, { concurrency: 3, fetchImpl: fakeFetch });
    assert.equal(peak, 3);
    assert.equal(results.length, 12);
    assert.ok(results.every((r) => r.ok && r.status === 204));
  });
  test('invalid concurrency rejected', async () => {
    await assert.rejects(checkUrls(['http://example.com'], { concurrency: 0 }), RangeError);
  });
});
