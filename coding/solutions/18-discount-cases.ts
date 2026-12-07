import { isMain } from './lib/cli.ts';
import { applyDiscount as buggy } from './18-discount-buggy.ts';
import { applyDiscount as fixed } from './18-discount-fixed.ts';

export type Impl = (subtotal: number, code: string | null, isMember: boolean) => number;

export interface Case {
  name: string;
  subtotal: number;
  code: string | null;
  member: boolean;
  /** A number, or the name of the error class the spec says must be thrown. */
  expected: number | 'RangeError' | 'Error';
}

/** The test table an SDET would write from the spec: one row per rule, plus edges around each rule. */
export const CASES: readonly Case[] = [
  { name: 'no code, not a member', subtotal: 50, code: null, member: false, expected: 50 },
  { name: 'empty code means no code', subtotal: 50, code: '', member: false, expected: 50 },
  { name: 'SAVE10 takes 10% off', subtotal: 50, code: 'SAVE10', member: false, expected: 45 },
  { name: 'codes are case-insensitive', subtotal: 50, code: 'save10', member: false, expected: 45 },
  { name: 'surrounding spaces in code are ignored', subtotal: 50, code: ' SAVE10 ', member: false, expected: 45 },
  { name: 'SAVE10 rounds to the cent', subtotal: 33.33, code: 'SAVE10', member: false, expected: 30 },
  { name: 'FLAT20 above threshold', subtotal: 150, code: 'FLAT20', member: false, expected: 130 },
  { name: 'FLAT20 at exactly 100', subtotal: 100, code: 'FLAT20', member: false, expected: 80 },
  { name: 'FLAT20 just below 100 is ignored', subtotal: 99.99, code: 'FLAT20', member: false, expected: 99.99 },
  { name: 'member only: 5% off', subtotal: 200, code: null, member: true, expected: 190 },
  { name: 'member + SAVE10 stack on the discounted price', subtotal: 100, code: 'SAVE10', member: true, expected: 85.5 },
  { name: 'member + FLAT20 at exactly 100', subtotal: 100, code: 'FLAT20', member: true, expected: 76 },
  { name: 'zero subtotal', subtotal: 0, code: 'SAVE10', member: true, expected: 0 },
  { name: 'unknown code is rejected', subtotal: 50, code: 'FREEBIE', member: false, expected: 'Error' },
  { name: 'negative subtotal is rejected', subtotal: -10, code: null, member: false, expected: 'RangeError' },
  { name: 'NaN subtotal is rejected', subtotal: NaN, code: null, member: false, expected: 'RangeError' },
];

export interface CaseResult {
  name: string;
  pass: boolean;
  expected: string;
  actual: string;
}

export function runCase(impl: Impl, c: Case): CaseResult {
  let actual: string;
  try {
    actual = String(impl(c.subtotal, c.code, c.member));
  } catch (err) {
    actual = (err as Error).name;
  }
  const expected = String(c.expected);
  return { name: c.name, pass: actual === expected, expected, actual };
}

if (isMain(import.meta.url)) {
  for (const [label, impl] of [['buggy', buggy], ['fixed', fixed]] as const) {
    const results = CASES.map((c) => runCase(impl, c));
    console.log(`${label}: ${results.filter((r) => r.pass).length}/${results.length} cases pass`);
    for (const r of results.filter((x) => !x.pass)) {
      console.log(`  FAIL  ${r.name.padEnd(46)} expected ${r.expected}, got ${r.actual}`);
    }
  }
}
