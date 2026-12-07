# 03 Character frequency and first non-repeating character

> Count how often each character appears, then use the counts to find the first character that appears once. Level `[0-2]`.

## Problem

1. `charFrequency(s, options)` returns a count per character. Options: `ignoreCase`, `ignoreWhitespace`.
2. `firstNonRepeating(s, options)` returns the first character (in reading order) that appears exactly once, or `null`.
3. Bonus: `topN(s, n)` returns the `n` most frequent characters.

## Examples

| Input | `firstNonRepeating` | Notes |
|---|---|---|
| `"swiss"` | `"w"` | `s` appears 3 times, `w` is the first unique |
| `"aabcb"` | `"c"` | `b` repeats later, so it does not count |
| `"aabb"` | `null` | nothing is unique |
| `""` | `null` | |

## Constraints

- Count by code point, so an emoji counts as one character.
- Ties in `topN` keep first-seen order.

## Hints

<details><summary>Hints</summary>

- A `Map` remembers insertion order. If you count into a `Map`, iterating it later walks characters in first-seen order, which is exactly what `firstNonRepeating` needs.
- Two passes: count everything, then scan for the first count of 1. Trying to do it in one pass with nested loops is O(n²).
- `Array.prototype.sort` is stable in modern JavaScript, so sorting by count keeps ties in their original order.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/03-char-frequency.ts](solutions/03-char-frequency.ts)

1. Normalise once (lowercase if `ignoreCase`), loop with `for...of` (code points), skip whitespace if asked, and `counts.set(ch, (counts.get(ch) ?? 0) + 1)`.
2. `firstNonRepeating` iterates the map and returns the first entry whose count is 1.
3. `topN` spreads the map into `[char, count]` pairs, sorts by count descending, slices.

```ts
export function firstNonRepeating(s: string, options: FrequencyOptions = {}): string | null {
  for (const [ch, count] of charFrequency(s, options)) {
    if (count === 1) return ch;
  }
  return null;
}
```

</details>

## Complexity

- Counting: O(n) time, O(k) space where k is the number of distinct characters.
- `firstNonRepeating`: O(n) time (count pass plus a pass over at most k entries).
- `topN`: O(n + k log k).

## The tests you'd write

| Case | Why |
|---|---|
| `"hello"` counts | Baseline |
| Empty string | Empty map, `null` result |
| `"Aa"` with and without `ignoreCase` | Option actually works, default is case-sensitive |
| Spaces, tabs, newlines with `ignoreWhitespace` | All whitespace kinds, not just `' '` |
| Emoji repeated | Counted as one character, not two halves |
| Unique character at the very end (`"aabbc"`) | Off-by-one in the scan |
| `"aabcb"` | First unique, not first character seen once so far |
| Sum of counts equals number of code points | Property check: nothing lost or double-counted |

From [solutions/03-char-frequency.test.ts](solutions/03-char-frequency.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { charFrequency, firstNonRepeating } from './03-char-frequency.ts';

test('answer is the first unique, not just any unique', () => assert.equal(firstNonRepeating('aabcb'), 'c'));
test('all repeat gives null', () => assert.equal(firstNonRepeating('aabb'), null));
test('total of counts equals number of code points', () => {
  const input = 'checkout-api';
  const total = [...charFrequency(input).values()].reduce((a, b) => a + b, 0);
  assert.equal(total, Array.from(input).length);
});
```

## Run it

```text
$ npx tsx solutions/03-char-frequency.ts samples/03-text.txt
input: "swiss"
  frequency:          {"s":3,"w":1,"i":1}
  firstNonRepeating:  "w"
  top 2:              [["s",3],["w",1]]
input: "Login Failed"
  frequency:          {"l":2,"o":1,"g":1,"i":2,"n":1,"f":1,"a":1,"e":1,"d":1}
  firstNonRepeating:  "o"
  top 2:              [["l",2],["i",2]]
input: "aabbcc"
  frequency:          {"a":2,"b":2,"c":2}
  firstNonRepeating:  null
  top 2:              [["a",2],["b",2]]
```

## Follow-ups

- **Word frequency in a log file**: same pattern with `split(/\s+/)`; for big files read line by line with `readline` instead of loading it all.
- **Streaming first-unique**: characters arrive one at a time and you must answer after each. Keep counts plus an insertion-ordered set of current uniques; delete from the set when a count reaches 2.
- **Where SDETs use this**: counting error codes in logs, counting status values in a test report (task [12](12-test-report-summary.md)).
