import { isMain, readInput } from './lib/cli.ts';

/**
 * Merges two arrays that are already sorted by `compare`. Two pointers, O(n + m).
 * Stable: when items compare equal, the one from `a` comes first.
 */
export function mergeSorted<T>(
  a: readonly T[],
  b: readonly T[],
  compare: (x: T, y: T) => number = (x, y) => (x < y ? -1 : x > y ? 1 : 0),
): T[] {
  const out: T[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (compare(b[j], a[i]) < 0) out.push(b[j++]);
    else out.push(a[i++]);
  }
  while (i < a.length) out.push(a[i++]);
  while (j < b.length) out.push(b[j++]);
  return out;
}

/** In-place variant (LeetCode style): a has room for b at the end; m and n are the real lengths. */
export function mergeInPlace(a: number[], m: number, b: readonly number[], n: number): void {
  let i = m - 1;
  let j = n - 1;
  let k = m + n - 1;
  while (j >= 0) {
    if (i >= 0 && a[i] > b[j]) a[k--] = a[i--];
    else a[k--] = b[j--];
  }
}

interface LogLine {
  ts: string;
  source: string;
  msg: string;
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/09-logs.json');
  const { api, worker } = JSON.parse(text) as { api: LogLine[]; worker: LogLine[] };
  console.log(`numbers: ${JSON.stringify(mergeSorted([1, 4, 9], [2, 3, 10, 11]))}`);
  console.log('merged log streams (sorted by ISO timestamp):');
  for (const line of mergeSorted(api, worker, (x, y) => x.ts.localeCompare(y.ts))) {
    console.log(`  ${line.ts}  ${line.source.padEnd(6)}  ${line.msg}`);
  }
}
