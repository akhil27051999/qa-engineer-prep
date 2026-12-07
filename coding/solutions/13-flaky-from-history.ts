import { isMain, readInput } from './lib/cli.ts';

export interface HistoryRow {
  runId: string;
  commit: string;
  test: string;
  status: 'pass' | 'fail' | 'skip';
}

export interface FlakyTest {
  test: string;
  flakyCommits: string[]; // commits where this test both passed and failed
  passes: number; // across all commits
  fails: number;
  failRate: number; // fails / (passes + fails), 0..100, one decimal
}

const REQUIRED = ['run_id', 'commit', 'test', 'status'] as const;
const STATUSES = new Set(['pass', 'fail', 'skip']);

/**
 * Parses a simple CSV export (no quoted fields, no commas inside values).
 * Columns are found by header name, so their order does not matter. Bad rows fail loudly
 * with a line number, because silently dropping rows would hide flaky tests.
 */
export function parseHistoryCsv(text: string): HistoryRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const col: Record<string, number> = {};
  for (const name of REQUIRED) {
    const index = header.indexOf(name);
    if (index === -1) throw new Error(`missing column "${name}" in header: ${lines[0]}`);
    col[name] = index;
  }
  return lines.slice(1).map((line, i) => {
    const cells = line.split(',').map((c) => c.trim());
    const status = cells[col.status]?.toLowerCase();
    if (cells.length !== header.length || !STATUSES.has(status)) {
      throw new Error(`line ${i + 2}: expected ${header.length} cells and status pass|fail|skip, got: ${line}`);
    }
    return { runId: cells[col.run_id], commit: cells[col.commit], test: cells[col.test], status: status as HistoryRow['status'] };
  });
}

/** A test is flaky on a commit when, for that same code, it has at least one pass and one fail. */
export function findFlakyTests(rows: readonly HistoryRow[]): FlakyTest[] {
  const perCommit = new Map<string, { pass: boolean; fail: boolean }>(); // key: test \u0000 commit
  const totals = new Map<string, { passes: number; fails: number }>();

  for (const r of rows) {
    if (r.status === 'skip') continue;
    const key = `${r.test}\u0000${r.commit}`;
    const seen = perCommit.get(key) ?? { pass: false, fail: false };
    seen[r.status] = true;
    perCommit.set(key, seen);
    const t = totals.get(r.test) ?? { passes: 0, fails: 0 };
    if (r.status === 'pass') t.passes++;
    else t.fails++;
    totals.set(r.test, t);
  }

  const flaky = new Map<string, string[]>();
  for (const [key, seen] of perCommit) {
    if (!(seen.pass && seen.fail)) continue;
    const [test, commit] = key.split('\u0000');
    flaky.set(test, [...(flaky.get(test) ?? []), commit]);
  }

  return [...flaky]
    .map(([test, flakyCommits]) => {
      const { passes, fails } = totals.get(test) as { passes: number; fails: number };
      return { test, flakyCommits, passes, fails, failRate: Math.round((fails / (passes + fails)) * 1000) / 10 };
    })
    .sort((a, b) => b.flakyCommits.length - a.flakyCommits.length || b.failRate - a.failRate || a.test.localeCompare(b.test));
}

if (isMain(import.meta.url)) {
  const { path, text } = readInput('samples/13-history.csv');
  const rows = parseHistoryCsv(text);
  const flaky = findFlakyTests(rows);
  console.log(`${rows.length} rows from ${path}, ${flaky.length} flaky test(s):`);
  for (const f of flaky) {
    console.log(`  ${f.test.padEnd(34)} flaky on ${f.flakyCommits.join(', ')}  (pass ${f.passes} / fail ${f.fails}, fail rate ${f.failRate}%)`);
  }
}
