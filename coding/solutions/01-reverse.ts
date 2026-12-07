import { isMain, readInput } from './lib/cli.ts';

/** Reverses by code point, so an emoji like "😀" (two UTF-16 units) stays whole. */
export function reverseString(s: string): string {
  return Array.from(s).reverse().join('');
}

/** The "without using reverse()" version interviewers often ask for: two pointers swapping inward. */
export function reverseStringTwoPointer(s: string): string {
  const chars = Array.from(s);
  let left = 0;
  let right = chars.length - 1;
  while (left < right) {
    const tmp = chars[left];
    chars[left] = chars[right];
    chars[right] = tmp;
    left++;
    right--;
  }
  return chars.join('');
}

/** Reverses user-perceived characters (graphemes), so "e" + combining accent or a family emoji stays whole. */
export function reverseGraphemes(s: string): string {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return Array.from(segmenter.segment(s), (part) => part.segment).reverse().join('');
}

/** Reverses word order, collapsing runs of whitespace and trimming the ends. */
export function reverseWords(s: string): string {
  return s.split(/\s+/).filter((w) => w.length > 0).reverse().join(' ');
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/01-strings.txt');
  for (const line of text.split('\n').filter((l) => l.length > 0)) {
    console.log(`input:          ${JSON.stringify(line)}`);
    console.log(`reverseString:  ${JSON.stringify(reverseString(line))}`);
    console.log(`reverseWords:   ${JSON.stringify(reverseWords(line))}`);
    console.log('');
  }
}
