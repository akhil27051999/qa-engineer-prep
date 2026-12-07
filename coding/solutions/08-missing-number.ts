import { isMain, readInput } from './lib/cli.ts';

/**
 * nums holds n distinct numbers from 0..n with exactly one missing.
 * Expected sum minus actual sum is the missing one. O(n) time, O(1) space.
 */
export function missingNumber(nums: readonly number[]): number {
  const n = nums.length;
  let expected = (n * (n + 1)) / 2;
  for (const x of nums) expected -= x;
  return expected;
}

/** XOR version: no large intermediate sum, same complexity. a ^ a = 0, so only the missing value survives. */
export function missingNumberXor(nums: readonly number[]): number {
  let acc = nums.length;
  for (let i = 0; i < nums.length; i++) acc ^= i ^ nums[i];
  return acc;
}

/**
 * Practical version: all values in [lo, hi] that are absent from the input, ascending.
 * Input may be unsorted, contain duplicates, or contain values outside the range.
 */
export function findMissingInRange(nums: readonly number[], lo: number, hi: number): number[] {
  if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo > hi) {
    throw new RangeError(`invalid range [${lo}, ${hi}]`);
  }
  const present = new Set(nums);
  const missing: number[] = [];
  for (let x = lo; x <= hi; x++) if (!present.has(x)) missing.push(x);
  return missing;
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/08-builds.json');
  const { classic, buildNumbers, from, to } = JSON.parse(text) as {
    classic: number[];
    buildNumbers: number[];
    from: number;
    to: number;
  };
  console.log(`classic ${JSON.stringify(classic)} -> missing ${missingNumber(classic)} (xor: ${missingNumberXor(classic)})`);
  console.log(`builds with reports: ${JSON.stringify(buildNumbers)}`);
  console.log(`builds ${from}..${to} with no report: ${JSON.stringify(findMissingInRange(buildNumbers, from, to))}`);
}
