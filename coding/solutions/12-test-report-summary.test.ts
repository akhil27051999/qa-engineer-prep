import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseJUnitXml, parseJsonReport, summarise, type Attempt } from './12-test-report-summary.ts';

const at = (id: string, status: Attempt['status'], durationMs = 100): Attempt => ({ id, status, durationMs });

describe('parseJUnitXml', () => {
  test('reads passed, failed, error and skipped test cases', () => {
    const xml = `<testsuite name="cart">
      <testcase classname="cart" name="adds item" time="0.5"/>
      <testcase classname="cart" name="removes item" time="1.25"><failure message="expected 0">trace</failure></testcase>
      <testcase classname="cart" name="crashes" time="0"><error type="TypeError"/></testcase>
      <testcase classname="cart" name="later" time="0"><skipped/></testcase>
    </testsuite>`;
    assert.deepEqual(parseJUnitXml(xml), [
      { id: 'cart > adds item', status: 'passed', durationMs: 500 },
      { id: 'cart > removes item', status: 'failed', durationMs: 1250 },
      { id: 'cart > crashes', status: 'failed', durationMs: 0 },
      { id: 'cart > later', status: 'skipped', durationMs: 0 },
    ]);
  });
  test('decodes XML entities in names', () => {
    const [a] = parseJUnitXml('<testcase classname="a&amp;b" name="x &lt; y"/>');
    assert.equal(a.id, 'a&b > x < y');
  });
  test('<system-out> alone does not make a test fail', () => {
    const [a] = parseJUnitXml('<testcase name="t"><system-out>failure in log text</system-out></testcase>');
    assert.equal(a.status, 'passed');
  });
  test('missing time counts as 0 ms', () => assert.equal(parseJUnitXml('<testcase name="t"/>')[0].durationMs, 0));
  test('empty report gives no attempts', () => assert.deepEqual(parseJUnitXml('<testsuites/>'), []));
  test('testcase without a name is rejected', () => assert.throws(() => parseJUnitXml('<testcase classname="x"/>'), /without a name/));
});

describe('parseJsonReport', () => {
  test('expands attempts', () => {
    const json = JSON.stringify({ tests: [{ suite: 's', name: 'n', attempts: [{ status: 'failed', durationMs: 5 }, { status: 'passed', durationMs: 6 }] }] });
    assert.deepEqual(parseJsonReport(json), [at('s > n', 'failed', 5), at('s > n', 'passed', 6)]);
  });
  test('rejects a report without a tests array', () => assert.throws(() => parseJsonReport('{}'), /must be an array/));
});

describe('summarise', () => {
  test('classifies passed, flaky, failed and skipped', () => {
    const s = summarise([
      at('a', 'passed'),
      at('b', 'failed'), at('b', 'passed'), // flaky
      at('c', 'failed'), at('c', 'failed'), // failed after retry
      at('d', 'skipped'),
    ]);
    assert.equal(s.total, 4);
    assert.deepEqual([s.passed, s.flaky, s.failed, s.skipped], [1, 1, 1, 1]);
    assert.deepEqual(s.flakyTests, ['b']);
    assert.deepEqual(s.failedTests, ['c']);
    assert.equal(s.durationMs, 600);
  });
  test('pass rate excludes skipped tests and counts flaky as passed', () => {
    const s = summarise([at('a', 'passed'), at('b', 'failed'), at('b', 'passed'), at('c', 'failed'), at('d', 'skipped')]);
    assert.equal(s.passRate, 66.7);
  });
  test('passed then failed on a later attempt counts as failed, not flaky', () => {
    const s = summarise([at('a', 'passed'), at('a', 'failed')]);
    assert.equal(s.failed, 1);
    assert.equal(s.flaky, 0);
  });
  test('no tests: zero everything, no division by zero', () => {
    const s = summarise([]);
    assert.equal(s.total, 0);
    assert.equal(s.passRate, 0);
  });
  test('all skipped: pass rate 0, not NaN', () => assert.equal(summarise([at('a', 'skipped')]).passRate, 0));
});

describe('sample files agree with each other', () => {
  test('XML and JSON samples describe the same run', () => {
    const fromXml = summarise(parseJUnitXml(readFileSync(new URL('../samples/12-junit.xml', import.meta.url), 'utf8')));
    const fromJson = summarise(parseJsonReport(readFileSync(new URL('../samples/12-report.json', import.meta.url), 'utf8')));
    assert.deepEqual(fromJson, fromXml);
  });
});
