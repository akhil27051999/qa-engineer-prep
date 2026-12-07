import { isMain, readInput } from './lib/cli.ts';

export interface FrequencyOptions {
  ignoreCase?: boolean;
  ignoreWhitespace?: boolean;
}

/** Counts each character (by code point). A Map keeps first-seen order, which the next function relies on. */
export function charFrequency(s: string, options: FrequencyOptions = {}): Map<string, number> {
  const { ignoreCase = false, ignoreWhitespace = false } = options;
  const counts = new Map<string, number>();
  const input = ignoreCase ? s.toLowerCase() : s;
  for (const ch of input) {
    if (ignoreWhitespace && /\s/.test(ch)) continue;
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  return counts;
}

/** First character that appears exactly once, or null. Two passes: count, then scan in order. */
export function firstNonRepeating(s: string, options: FrequencyOptions = {}): string | null {
  for (const [ch, count] of charFrequency(s, options)) {
    if (count === 1) return ch;
  }
  return null;
}

/** The n most frequent characters; ties keep first-seen order because Array.prototype.sort is stable. */
export function topN(s: string, n: number, options: FrequencyOptions = {}): Array<[string, number]> {
  return [...charFrequency(s, options)].sort((a, b) => b[1] - a[1]).slice(0, n);
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/03-text.txt');
  for (const line of text.split('\n').filter((l) => l.length > 0)) {
    const opts = { ignoreCase: true, ignoreWhitespace: true };
    console.log(`input: ${JSON.stringify(line)}`);
    console.log(`  frequency:          ${JSON.stringify(Object.fromEntries(charFrequency(line, opts)))}`);
    console.log(`  firstNonRepeating:  ${JSON.stringify(firstNonRepeating(line, opts))}`);
    console.log(`  top 2:              ${JSON.stringify(topN(line, 2, opts))}`);
  }
}
