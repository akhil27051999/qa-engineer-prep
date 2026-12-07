import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { findFlakyTests, parseHistoryCsv, type HistoryRow } from './13-flaky-from-history.ts';

const row = (commit: string, testName: string, status: HistoryRow['status'], runId = 'r'): HistoryRow => ({ runId, commit, test: testName, status });

describe('parseHistoryCsv', () => {
  test('reads rows by header name, any column order', () => {
    const rows = parseHistoryCsv('status,test,commit,run_id\nPASS,login,abc,1\n');
    assert.deepEqual(rows, [{ runId: '1', commit: 'abc', test: 'login', status: 'pass' }]);
  });
  test('handles Windows line endings and blank lines', () => {
    assert.equal(parseHistoryCsv('run_id,commit,test,status\r\n1,a,t,pass\r\n\r\n2,a,t,fail\r\n').length, 2);
  });
  test('empty file gives no rows', () => assert.deepEqual(parseHistoryCsv(''), []));
  test('missing column is reported', () => assert.throws(() => parseHistoryCsv('run_id,commit,status\n'), /missing column "test"/));
  test('unknown status is reported with its line number', () => {
    assert.throws(() => parseHistoryCsv('run_id,commit,test,status\n1,a,t,pass\n2,a,t,passed\n'), /line 3/);
  });
  test('wrong number of cells is reported', () => assert.throws(() => parseHistoryCsv('run_id,commit,test,status\n1,a,pass\n'), /line 2/));
});

describe('findFlakyTests', () => {
  test('pass and fail on the same commit is flaky', () => {
    const result = findFlakyTests([row('c1', 'cart', 'pass'), row('c1', 'cart', 'fail')]);
    assert.deepEqual(result, [{ test: 'cart', flakyCommits: ['c1'], passes: 1, fails: 1, failRate: 50 }]);
  });
  test('fail on one commit and pass on the next is NOT flaky (the code changed)', () => {
    assert.deepEqual(findFlakyTests([row('c1', 'cart', 'fail'), row('c2', 'cart', 'pass')]), []);
  });
  test('always failing is a real failure, not flaky', () => {
    assert.deepEqual(findFlakyTests([row('c1', 'tax', 'fail'), row('c1', 'tax', 'fail')]), []);
  });
  test('skips are ignored', () => assert.deepEqual(findFlakyTests([row('c1', 'mail', 'skip'), row('c1', 'mail', 'pass')]), []));
  test('same test name on different commits is tracked separately', () => {
    const [f] = findFlakyTests([
      row('c1', 'search', 'pass'), row('c1', 'search', 'fail'),
      row('c2', 'search', 'pass'),
      row('c3', 'search', 'fail'), row('c3', 'search', 'pass'),
    ]);
    assert.deepEqual(f.flakyCommits, ['c1', 'c3']);
    assert.equal(f.failRate, 40);
  });
  test('sorted by number of flaky commits, then fail rate', () => {
    const result = findFlakyTests([
      row('c1', 'a', 'pass'), row('c1', 'a', 'fail'),
      row('c1', 'b', 'pass'), row('c1', 'b', 'fail'), row('c2', 'b', 'pass'), row('c2', 'b', 'fail'),
      row('c1', 'c', 'fail'), row('c1', 'c', 'fail'), row('c1', 'c', 'pass'),
    ]);
    assert.deepEqual(result.map((r) => r.test), ['b', 'c', 'a']);
  });
  test('no rows gives no flaky tests', () => assert.deepEqual(findFlakyTests([]), []));
});
