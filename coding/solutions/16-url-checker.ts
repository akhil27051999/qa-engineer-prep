import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { isMain, readInput } from './lib/cli.ts';

export interface UrlResult {
  url: string;
  ok: boolean;
  status: number | null; // null when no HTTP response arrived (timeout, refused, bad URL)
  error?: string;
  durationMs: number;
}

export interface CheckOptions {
  timeoutMs?: number;
  /** Most requests in flight at once, so a list of 500 URLs does not open 500 sockets. */
  concurrency?: number;
  isOk?: (status: number) => boolean;
  /** Injected in tests; defaults to the global fetch (Node 18+). */
  fetchImpl?: typeof fetch;
}

async function checkOne(url: string, timeoutMs: number, isOk: (s: number) => boolean, fetchImpl: typeof fetch): Promise<UrlResult> {
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  try {
    new URL(url); // fail fast with a clear message for typos
  } catch {
    return { url, ok: false, status: null, error: 'invalid URL', durationMs: 0 };
  }
  try {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' });
    await res.body?.cancel(); // we only need the status; release the connection
    return { url, ok: isOk(res.status), status: res.status, durationMs: elapsed() };
  } catch (err) {
    const e = err as Error & { cause?: { code?: string } };
    const error = e.name === 'TimeoutError' ? `timeout after ${timeoutMs}ms` : (e.cause?.code ?? e.message);
    return { url, ok: false, status: null, error, durationMs: elapsed() };
  }
}

/** Checks every URL with a fixed-size worker pool. Results come back in input order. */
export async function checkUrls(urls: readonly string[], options: CheckOptions = {}): Promise<UrlResult[]> {
  const { timeoutMs = 3000, concurrency = 5, isOk = (s) => s >= 200 && s < 400, fetchImpl = fetch } = options;
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError('concurrency must be a positive integer');
  const results: UrlResult[] = new Array(urls.length);
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const i = next++; // safe: JS is single-threaded, no await between read and increment
      results[i] = await checkOne(urls[i], timeoutMs, isOk, fetchImpl);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  return results;
}

/** A local server with known answers, so the checker can be tested without the internet. */
export async function startDemoServer(slowMs = 2000): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const timers = new Set<NodeJS.Timeout>();
  const server: Server = createServer((req, res) => {
    switch (req.url) {
      case '/health':
        return void res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
      case '/old-health':
        return void res.writeHead(301, { location: '/health' }).end();
      case '/missing':
        return void res.writeHead(404).end('not found');
      case '/error':
        return void res.writeHead(500).end('boom');
      case '/slow': {
        const t = setTimeout(() => {
          timers.delete(t);
          res.writeHead(200).end('finally');
        }, slowMs);
        timers.add(t);
        return;
      }
      default:
        return void res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve) => {
        for (const t of timers) clearTimeout(t);
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/16-urls.txt');
  const lines = text.split('\n').map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith('#'));
  // Lines starting with "/" are paths on the built-in demo server; full URLs are used as written.
  const demo = lines.some((l) => l.startsWith('/')) ? await startDemoServer() : null;
  const urls = lines.map((l) => (l.startsWith('/') && demo ? demo.baseUrl + l : l));
  try {
    const results = await checkUrls(urls, { timeoutMs: 1000, concurrency: 3 });
    for (const r of results) {
      const shown = demo ? r.url.replace(demo.baseUrl, '<demo>') : r.url;
      console.log(`${r.ok ? 'OK  ' : 'FAIL'}  ${String(r.status ?? '-').padEnd(4)} ${shown.padEnd(30)} ${r.error ?? ''}`);
    }
    const bad = results.filter((r) => !r.ok).length;
    console.log(`${results.length - bad}/${results.length} healthy`);
    process.exitCode = bad > 0 ? 1 : 0;
  } finally {
    await demo?.close();
  }
}
