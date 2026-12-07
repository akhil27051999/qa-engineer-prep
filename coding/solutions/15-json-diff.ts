import { isMain, readInput } from './lib/cli.ts';

export type DiffKind = 'added' | 'removed' | 'changed';

export interface Difference {
  path: string; // e.g. "items[1].price"
  kind: DiffKind;
  expected?: unknown;
  actual?: unknown;
}

export interface DiffOptions {
  /** Key names ignored at any depth, e.g. "id", "createdAt". */
  ignoreKeys?: readonly string[];
  /** Exact paths to ignore. "[*]" matches any array index, e.g. "items[*].lineId". */
  ignorePaths?: readonly string[];
}

/** Fields that change on every call; a sensible default for comparing two API responses. */
export const VOLATILE_KEYS = ['id', 'requestId', 'createdAt', 'updatedAt', 'timestamp', 'etag'] as const;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const kindOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

function pathMatcher(patterns: readonly string[]): (path: string) => boolean {
  const regexes = patterns.map((p) => new RegExp(`^${p.replace(/[.+?^${}()|\\]/g, '\\$&').replace(/\[\*\]/g, '\\[\\d+\\]').replace(/\[(\d+)\]/g, '\\[$1\\]')}$`));
  return (path) => regexes.some((r) => r.test(path));
}

/**
 * Structural diff of two JSON values. Arrays are compared index by index (order matters).
 * A type change (number vs string, object vs array) is reported as one "changed" entry
 * at that path rather than as many nested differences.
 */
export function diffJson(expected: Json, actual: Json, options: DiffOptions = {}): Difference[] {
  const ignoreKeys = new Set(options.ignoreKeys ?? []);
  const isIgnoredPath = pathMatcher(options.ignorePaths ?? []);
  const out: Difference[] = [];

  const walk = (a: Json | undefined, b: Json | undefined, path: string): void => {
    if (path && isIgnoredPath(path)) return;
    if (a === undefined) return void out.push({ path, kind: 'added', actual: b });
    if (b === undefined) return void out.push({ path, kind: 'removed', expected: a });
    const ka = kindOf(a);
    if (ka !== kindOf(b)) return void out.push({ path, kind: 'changed', expected: a, actual: b });

    if (ka === 'array') {
      const x = a as Json[];
      const y = b as Json[];
      for (let i = 0; i < Math.max(x.length, y.length); i++) walk(x[i], y[i], `${path}[${i}]`);
    } else if (ka === 'object') {
      const x = a as Record<string, Json>;
      const y = b as Record<string, Json>;
      const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
      for (const key of keys) {
        if (ignoreKeys.has(key)) continue;
        walk(Object.hasOwn(x, key) ? x[key] : undefined, Object.hasOwn(y, key) ? y[key] : undefined, path ? `${path}.${key}` : key);
      }
    } else if (!Object.is(a, b)) {
      out.push({ path, kind: 'changed', expected: a, actual: b });
    }
  };

  walk(expected, actual, '');
  return out;
}

export function formatDiff(diffs: readonly Difference[]): string {
  if (diffs.length === 0) return 'no differences';
  return diffs
    .map((d) => {
      const where = d.path || '(root)';
      if (d.kind === 'added') return `+ ${where}: ${JSON.stringify(d.actual)}`;
      if (d.kind === 'removed') return `- ${where}: ${JSON.stringify(d.expected)}`;
      return `~ ${where}: ${JSON.stringify(d.expected)} -> ${JSON.stringify(d.actual)}`;
    })
    .join('\n');
}

if (isMain(import.meta.url)) {
  const expected = JSON.parse(readInput('samples/15-expected.json', 2).text) as Json;
  const actual = JSON.parse(readInput('samples/15-actual.json', 3).text) as Json;
  const diffs = diffJson(expected, actual, { ignoreKeys: VOLATILE_KEYS, ignorePaths: ['meta.serverRegion'] });
  console.log(`ignoring keys: ${VOLATILE_KEYS.join(', ')}; paths: meta.serverRegion`);
  console.log(formatDiff(diffs));
  process.exitCode = diffs.length > 0 ? 1 : 0;
}
