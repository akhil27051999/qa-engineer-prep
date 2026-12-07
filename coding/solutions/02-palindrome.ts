import { isMain, readInput } from './lib/cli.ts';

/** Exact check: every character counts, including case, spaces and punctuation. */
export function isStrictPalindrome(s: string): boolean {
  const chars = Array.from(s);
  let left = 0;
  let right = chars.length - 1;
  while (left < right) {
    if (chars[left] !== chars[right]) return false;
    left++;
    right--;
  }
  return true;
}

/** Sentence check: ignores case and anything that is not a letter or digit (in any script). */
export function isPalindrome(s: string): boolean {
  const cleaned = Array.from(s.toLowerCase()).filter((ch) => /[\p{L}\p{N}]/u.test(ch)).join('');
  return isStrictPalindrome(cleaned);
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/02-palindromes.txt');
  for (const line of text.split('\n').filter((l) => l.length > 0)) {
    console.log(`${JSON.stringify(line).padEnd(34)} strict=${isStrictPalindrome(line)}  sentence=${isPalindrome(line)}`);
  }
}
