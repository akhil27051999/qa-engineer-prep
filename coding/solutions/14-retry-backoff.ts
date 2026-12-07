import { setTimeout as sleepMs } from 'node:timers/promises';
import { isMain, readInput } from './lib/cli.ts';

export interface RetryOptions {
  /** Extra attempts after the first one. 3 means up to 4 calls in total. */
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  factor?: number;
  /** Full jitter: wait a random time between 0 and the computed delay, so many clients do not retry in lockstep. */
  jitter?: boolean;
  /** Return false for errors that will never succeed on retry (400, 401, validation errors). */
  shouldRetry?: (error: unknown, attempt: number) => boolean;
  onRetry?: (info: { attempt: number; delayMs: number; error: unknown }) => void;
  /** Injected so tests do not really wait. */
  sleep?: (ms: number) => Promise<void>;
  /** Injected so jitter is deterministic in tests. Must return a number in [0, 1). */
  random?: () => number;
}

export class RetryError extends Error {
  readonly attempts: number;
  constructor(attempts: number, cause: unknown) {
    super(`gave up after ${attempts} attempt(s): ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
    this.name = 'RetryError';
    this.attempts = attempts;
  }
}

/** Delay before retry number `retry` (1-based): base * factor^(retry-1), capped at maxDelayMs, optionally jittered. */
export function backoffDelay(retry: number, opts: Pick<RetryOptions, 'baseDelayMs' | 'maxDelayMs' | 'factor' | 'jitter' | 'random'> = {}): number {
  const { baseDelayMs = 200, maxDelayMs = 5000, factor = 2, jitter = false, random = Math.random } = opts;
  const capped = Math.min(maxDelayMs, baseDelayMs * factor ** (retry - 1));
  return jitter ? Math.floor(random() * capped) : capped;
}

/**
 * Calls fn until it resolves or the retry budget runs out.
 * - Non-retryable errors (shouldRetry returns false) are rethrown unchanged, straight away.
 * - When retries run out, throws RetryError with the last error as `cause`.
 */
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

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/14-retry.json');
  const scenarios = JSON.parse(text) as Array<{ name: string; failTimes: number; retries: number; baseDelayMs: number }>;
  for (const s of scenarios) {
    console.log(`scenario: ${s.name} (fails ${s.failTimes}x, retries=${s.retries}, base=${s.baseDelayMs}ms)`);
    // A fake call to "inventory-api" that fails the first `failTimes` attempts.
    const flakyCall = async (attempt: number): Promise<string> => {
      if (attempt <= s.failTimes) throw new Error(`ECONNRESET on attempt ${attempt}`);
      return `200 OK on attempt ${attempt}`;
    };
    try {
      const result = await retry(flakyCall, {
        retries: s.retries,
        baseDelayMs: s.baseDelayMs,
        onRetry: ({ attempt, delayMs, error }) => console.log(`  attempt ${attempt} failed (${(error as Error).message}), waiting ${delayMs}ms`),
      });
      console.log(`  result: ${result}`);
    } catch (error) {
      console.log(`  ${(error as Error).name}: ${(error as Error).message}`);
    }
  }
}
