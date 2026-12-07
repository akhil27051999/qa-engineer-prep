# 04 Group anagrams

> Check whether two words are anagrams, then group a list of words into anagram families. The key insight is choosing a good map key. Level `[2-4]`.

## Problem

1. `isAnagram(a, b)`: true when `a` and `b` use the same letters the same number of times (case-insensitive).
2. `groupAnagrams(words)`: return groups of words that are anagrams of each other. Groups appear in the order their first word appears; words inside a group keep input order.

## Examples

```text
isAnagram("listen", "silent")  -> true
isAnagram("aab", "abb")        -> false

groupAnagrams(["eat", "tea", "tan", "ate", "nat", "bat"])
  -> [["eat", "tea", "ate"], ["tan", "nat"], ["bat"]]
```

## Constraints

- Words are non-null strings; empty strings are allowed.
- Comparison ignores case but the output keeps original spelling.
- Duplicates in the input stay in the output.

## Hints

<details><summary>Hints</summary>

- Every anagram of a word sorts to the same letters: `"listen"` and `"silent"` both sort to `"eilnst"`. Use that as a `Map` key.
- For `isAnagram`, sorting works, but counting letters with a map is O(n) instead of O(n log n). Check lengths first for a cheap early exit.
- Clarify ordering before coding. Many solutions return groups in random order; the tests then need to sort before comparing.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/04-group-anagrams.ts](solutions/04-group-anagrams.ts)

1. `anagramKey(word)` lowercases and sorts the characters.
2. Loop over the words; push each into `groups.get(key)` or create a new group. A `Map` keeps keys in first-seen order, so the group order matches the spec with no extra work.
3. `isAnagram`: return early if lengths differ, count characters of `a` up, count characters of `b` down, fail as soon as a count goes negative.

```ts
export function groupAnagrams(words: string[]): string[][] {
  const groups = new Map<string, string[]>();
  for (const word of words) {
    const key = Array.from(word.toLowerCase()).sort().join('');
    const group = groups.get(key);
    if (group) group.push(word);
    else groups.set(key, [word]);
  }
  return [...groups.values()];
}
```

</details>

## Complexity

- `groupAnagrams`: O(n · k log k) time for n words of length up to k (sorting each word), O(n · k) space.
- `isAnagram`: O(k) time, O(k) space.
- Faster key for lowercase ASCII only: a 26-slot count array joined into a string, O(k) per word. Mention it; do not start with it.

## The tests you'd write

| Case | Why |
|---|---|
| Classic `eat/tea/tan/ate/nat/bat` with exact expected order | Pins down the ordering rule from the spec |
| Empty input | Returns `[]`, not `[[]]` |
| No anagrams at all | One group per word |
| Duplicates (`ab`, `ab`, `ba`) | Duplicates are kept, not merged |
| Mixed case (`Dusty`, `study`) | Grouped together, spelling preserved |
| Every input word appears exactly once in the output | Property check: nothing lost or duplicated |
| `isAnagram` with same letters, different counts (`aab`/`abb`) | Catches "same set of letters" bugs |

From [solutions/04-group-anagrams.test.ts](solutions/04-group-anagrams.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupAnagrams, isAnagram } from './04-group-anagrams.ts';

test('false when one letter count differs', () => assert.equal(isAnagram('aab', 'abb'), false));
test('every input word appears exactly once in the output', () => {
  const input = ['stop', 'pots', 'tops', 'opts', 'post', 'spot', 'cart'];
  assert.deepEqual(groupAnagrams(input).flat().sort(), [...input].sort());
});
```

## Run it

```text
$ npx tsx solutions/04-group-anagrams.ts samples/04-words.txt
words:  ["listen","silent","enlist","google","inlets","banana","stop","pots","tops","cart","trac"]
groups:
  ["listen","silent","enlist","inlets"]
  ["google"]
  ["banana"]
  ["stop","pots","tops"]
  ["cart","trac"]
```

## Follow-ups

- **Ignore spaces and punctuation** (`"Dormitory"` vs `"dirty room"`): clean before building the key, the same way as the sentence palindrome in task [02](02-palindrome.md).
- **Very large input that does not fit in memory**: stream words, write `key<TAB>word` lines, sort the file externally, then group adjacent lines.
- **Testing angle**: this is a good place to show you avoid order-dependent assertions when the spec does not fix the order. Sort inside the test, or compare as sets.
