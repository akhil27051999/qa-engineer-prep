import { isMain, readInput } from './lib/cli.ts';

/** Two strings are anagrams when they use the same letters the same number of times (case-insensitive). */
export function isAnagram(a: string, b: string): boolean {
  const x = Array.from(a.toLowerCase());
  const y = Array.from(b.toLowerCase());
  if (x.length !== y.length) return false;
  const counts = new Map<string, number>();
  for (const ch of x) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  for (const ch of y) {
    const left = (counts.get(ch) ?? 0) - 1;
    if (left < 0) return false;
    counts.set(ch, left);
  }
  return true;
}

/** Sorted letters make a key that every anagram shares, e.g. "listen" and "silent" -> "eilnst". */
function anagramKey(word: string): string {
  return Array.from(word.toLowerCase()).sort().join('');
}

/** Groups words that are anagrams of each other. Groups and words keep first-seen order. */
export function groupAnagrams(words: string[]): string[][] {
  const groups = new Map<string, string[]>();
  for (const word of words) {
    const key = anagramKey(word);
    const group = groups.get(key);
    if (group) group.push(word);
    else groups.set(key, [word]);
  }
  return [...groups.values()];
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/04-words.txt');
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  console.log(`words:  ${JSON.stringify(words)}`);
  console.log('groups:');
  for (const group of groupAnagrams(words)) console.log(`  ${JSON.stringify(group)}`);
}
