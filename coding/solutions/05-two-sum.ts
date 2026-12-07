import { isMain, readInput } from './lib/cli.ts';

/**
 * Indices [i, j] (i < j) of the first pair that adds up to target, or null.
 * One pass: for each number, check whether its complement was already seen.
 */
export function twoSum(nums: number[], target: number): [number, number] | null {
  const seen = new Map<number, number>(); // value -> index
  for (let j = 0; j < nums.length; j++) {
    const i = seen.get(target - nums[j]);
    if (i !== undefined) return [i, j];
    if (!seen.has(nums[j])) seen.set(nums[j], j); // keep the earliest index for duplicates
  }
  return null;
}

/** Brute force, O(n^2). Useful as a test oracle for the fast version. */
export function twoSumBrute(nums: number[], target: number): [number, number] | null {
  for (let j = 1; j < nums.length; j++) {
    for (let i = 0; i < j; i++) {
      if (nums[i] + nums[j] === target) return [i, j];
    }
  }
  return null;
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/05-two-sum.json');
  const cases = JSON.parse(text) as Array<{ nums: number[]; target: number }>;
  for (const { nums, target } of cases) {
    console.log(`nums=${JSON.stringify(nums)} target=${target} -> ${JSON.stringify(twoSum(nums, target))}`);
  }
}
