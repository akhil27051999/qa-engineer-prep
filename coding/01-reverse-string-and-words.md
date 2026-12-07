# 01 Reverse a string and reverse words

> The most common SDET warm-up: reverse characters, then reverse word order, and show you know where strings get tricky (emoji, extra spaces). Level `[0-2]`.

## Problem

Write two functions:

1. `reverseString(s)` returns the characters of `s` in reverse order.
2. `reverseWords(s)` returns the words of `s` in reverse order, separated by a single space, with no leading or trailing spaces.

The interviewer may add: "Do it without the built-in `reverse()`."

## Examples

| Input | `reverseString` | `reverseWords` |
|---|---|---|
| `"ShopLite"` | `"etiLpohS"` | `"ShopLite"` |
| `"add item to cart"` | `"trac ot meti dda"` | `"cart to item add"` |
| `"  login   page  "` | `"  egap   nigol  "` | `"page login"` |
| `""` | `""` | `""` |

## Constraints

- Input is any JavaScript string, including empty, whitespace-only and non-ASCII text.
- A "word" is a run of non-whitespace characters. Tabs and newlines count as whitespace.
- Do not mutate anything; return new strings.

## Hints

<details><summary>Hints</summary>

- JavaScript strings are UTF-16. `"😀".length` is 2. `s.split('')` splits an emoji into two broken halves. `Array.from(s)` and `for...of` split by code point instead.
- For words, `split(/\s+/)` and then drop empty strings handles leading, trailing and repeated spaces in one go.
- "Without `reverse()`": two pointers, one at each end, swap and move inward until they meet.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/01-reverse.ts](solutions/01-reverse.ts)

1. Say the naive version first: `s.split('').reverse().join('')`. Then point out the emoji problem and switch to `Array.from(s)`, which splits by code point.
2. Two-pointer version for "no built-ins": convert to an array of characters, swap `chars[left]` and `chars[right]`, move both pointers inward, stop when they meet.
3. Words: `s.split(/\s+/).filter((w) => w.length > 0).reverse().join(' ')`. The filter removes the empty strings that leading or trailing spaces produce.
4. Senior extra: even code points are not always "characters". `"e"` plus a combining accent is two code points that render as one letter. `Intl.Segmenter` with `granularity: 'grapheme'` splits by what a user sees; the solution includes `reverseGraphemes` to show it.

```ts
export function reverseWords(s: string): string {
  return s.split(/\s+/).filter((w) => w.length > 0).reverse().join(' ');
}
```

</details>

## Complexity

- `reverseString`: O(n) time, O(n) extra space for the character array (strings are immutable, so you cannot do better than O(n) space for the result).
- `reverseWords`: O(n) time and space.

## The tests you'd write

| Case | Why |
|---|---|
| Normal word, normal sentence | Baseline |
| Empty string, single character, single word | Smallest inputs, off-by-one in the two-pointer loop |
| Leading, trailing and repeated spaces; tabs and newlines | Whitespace handling is where `reverseWords` usually breaks |
| Emoji like `ab😀` | Catches `split('')` corrupting surrogate pairs |
| Combining accent (`cafe` + U+0301) | Shows you know code points are not graphemes |
| Reverse twice returns the input | A cheap property test that catches many mistakes |

From [solutions/01-reverse.test.ts](solutions/01-reverse.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reverseString, reverseWords } from './01-reverse.ts';

test('emoji outside the BMP stays whole', () => assert.equal(reverseString('ab😀'), '😀ba'));
test('collapses extra and leading/trailing spaces', () => assert.equal(reverseWords('  hello   world  '), 'world hello'));
test('empty and whitespace-only input give empty string', () => {
  assert.equal(reverseWords(''), '');
  assert.equal(reverseWords('   '), '');
});
test('reversing twice gives the input back', () => {
  const input = 'checkout-api 2.0';
  assert.equal(reverseString(reverseString(input)), input);
});
```

## Run it

```text
$ npx tsx solutions/01-reverse.ts samples/01-strings.txt
input:          "ShopLite"
reverseString:  "etiLpohS"
reverseWords:   "ShopLite"

input:          "add item to cart"
reverseString:  "trac ot meti dda"
reverseWords:   "cart to item add"

input:          "  login   page   loads  "
reverseString:  "  sdaol   egap   nigol  "
reverseWords:   "loads page login"

input:          "ab😀"
reverseString:  "😀ba"
reverseWords:   "ab😀"
```

```bash
npx tsx --test solutions/01-reverse.test.ts
```

## Follow-ups

- **Reverse each word in place but keep word order** (`"add item"` to `"dda meti"`): split on spaces, reverse each word, join.
- **Keep the original spacing** while reversing word order: split with a capturing group, `s.split(/(\s+)/)`, so separators stay in the array.
- **Why does this matter for testing?** UI tests that type and read back text (names, addresses) break on exactly these Unicode cases. Mention that you would add non-ASCII names to test data.
