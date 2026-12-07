import { isMain, readInput } from './lib/cli.ts';

export type Status = 'passed' | 'failed' | 'skipped';

/** One attempt of one test. A test retried twice appears three times. */
export interface Attempt {
  id: string; // "suite > name", unique per test
  status: Status;
  durationMs: number;
}

export interface Summary {
  total: number; // unique tests
  passed: number; // passed on the first attempt
  flaky: number; // failed at least once, then passed on a retry
  failed: number; // last attempt failed
  skipped: number;
  passRate: number; // (passed + flaky) / (total - skipped), 0..100, one decimal
  durationMs: number; // sum of every attempt
  failedTests: string[];
  flakyTests: string[];
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s: string): string => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name]);

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of raw.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) attrs[m[1]] = decode(m[2]);
  return attrs;
}

/**
 * Reads <testcase> elements from a JUnit-style XML report. A tiny regex reader is fine for a
 * known, machine-written report in an interview; in a real framework use an XML parser library.
 */
export function parseJUnitXml(xml: string): Attempt[] {
  const attempts: Attempt[] = [];
  const testcase = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  for (const m of xml.matchAll(testcase)) {
    const attrs = parseAttributes(m[1]);
    const body = m[2] ?? '';
    if (!attrs.name) throw new Error(`<testcase> without a name attribute: ${m[0].slice(0, 80)}`);
    const status: Status = /<(failure|error)\b/.test(body) ? 'failed' : /<skipped\b/.test(body) ? 'skipped' : 'passed';
    const seconds = Number(attrs.time ?? 0);
    attempts.push({
      id: attrs.classname ? `${attrs.classname} > ${attrs.name}` : attrs.name,
      status,
      durationMs: Number.isFinite(seconds) ? Math.round(seconds * 1000) : 0,
    });
  }
  return attempts;
}

/** Shape of the simple JSON report used here (an example format, not a specific tool's schema). */
export interface JsonReport {
  tests: Array<{ suite: string; name: string; attempts: Array<{ status: Status; durationMs: number }> }>;
}

export function parseJsonReport(json: string): Attempt[] {
  const report = JSON.parse(json) as JsonReport;
  if (!Array.isArray(report.tests)) throw new Error('report.tests must be an array');
  return report.tests.flatMap((t) =>
    t.attempts.map((a) => ({ id: `${t.suite} > ${t.name}`, status: a.status, durationMs: a.durationMs })),
  );
}

export function summarise(attempts: readonly Attempt[]): Summary {
  const byTest = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const list = byTest.get(a.id);
    if (list) list.push(a);
    else byTest.set(a.id, [a]);
  }

  const s: Summary = { total: byTest.size, passed: 0, flaky: 0, failed: 0, skipped: 0, passRate: 0, durationMs: 0, failedTests: [], flakyTests: [] };
  for (const [id, runs] of byTest) {
    const last = runs[runs.length - 1].status;
    if (last === 'skipped') s.skipped++;
    else if (last === 'failed') {
      s.failed++;
      s.failedTests.push(id);
    } else if (runs.some((r) => r.status === 'failed')) {
      s.flaky++;
      s.flakyTests.push(id);
    } else s.passed++;
  }
  s.durationMs = attempts.reduce((sum, a) => sum + a.durationMs, 0);
  const executed = s.total - s.skipped;
  s.passRate = executed === 0 ? 0 : Math.round(((s.passed + s.flaky) / executed) * 1000) / 10;
  return s;
}

export function formatSummary(s: Summary): string {
  const lines = [
    `total=${s.total} passed=${s.passed} flaky=${s.flaky} failed=${s.failed} skipped=${s.skipped}`,
    `pass rate=${s.passRate}%  time=${(s.durationMs / 1000).toFixed(2)}s`,
  ];
  for (const t of s.failedTests) lines.push(`  FAILED  ${t}`);
  for (const t of s.flakyTests) lines.push(`  FLAKY   ${t}`);
  return lines.join('\n');
}

if (isMain(import.meta.url)) {
  const { path, text } = readInput('samples/12-junit.xml');
  const attempts = path.endsWith('.json') ? parseJsonReport(text) : parseJUnitXml(text);
  const summary = summarise(attempts);
  console.log(`report: ${path}`);
  console.log(formatSummary(summary));
  process.exitCode = summary.failed > 0 ? 1 : 0; // a CI gate: non-zero when anything really failed
}
