# 02 Palindrome check

> Check whether text reads the same backwards, first strictly and then ignoring case and punctuation. Level `[0-2]`.

## Problem

Write two functions:

1. `isStrictPalindrome(s)`: true when `s` is exactly the same reversed. Case, spaces and punctuation all count.
2. `isPalindrome(s)`: the "sentence" version. Ignore case and every character that is not a letter or digit.

## Examples

| Input | strict | sentence |
|---|---|---|
| `"level"` | true | true |
| `"Level"` | false | true |
| `"A man, a plan, a canal: Panama"` | false | true |
| `"checkout"` | false | false |
| `""` | true | true |

## Constraints

- Any string, including empty and non-Latin text.
- Decide (and say out loud) what the empty string returns. Here it is `true`: it reads the same both ways.

## Hints

<details><summary>Hints</summary>

- `s === reverse(s)` works but builds a second string. Two pointers moving inward compare in place and can stop at the first mismatch.
- For the sentence version, clean first: lowercase, then keep only letters and digits. `/[\p{L}\p{N}]/u` matches letters and digits in any script, so Cyrillic or Greek text is not stripped by mistake (which `/[a-z0-9]/` would do).

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/02-palindrome.ts](solutions/02-palindrome.ts)

1. Strict: convert to an array of code points, put `left` at 0 and `right` at the end, compare, move inward. Return `false` on the first mismatch, `true` if the pointers meet.
2. Sentence: lowercase, filter to letters and digits, then reuse the strict check. Reusing the strict function means there is one comparison loop to test, not two.
3. Mention the alternative of skipping non-alphanumerics with the pointers (no cleaned copy, O(1) extra space) if the interviewer asks about memory.

```ts
export function isPalindrome(s: string): boolean {
  const cleaned = Array.from(s.toLowerCase()).filter((ch) => /[\p{L}\p{N}]/u.test(ch)).join('');
  return isStrictPalindrome(cleaned);
}
```

</details>

## Complexity

O(n) time. O(n) extra space for the character array and the cleaned copy; the skip-in-place variant is O(1) extra space.

## The tests you'd write

| Case | Why |
|---|---|
| Odd length (`level`) and even length (`abba`) | The middle character is handled differently by the loop |
| Mismatch only in the middle pair (`abcxba`) | Catches loops that stop one step early |
| Empty string, single character | Boundary; documents the chosen answer |
| Mixed case in strict vs sentence mode | Shows the two modes really differ |
| Only punctuation (`"!!, ."`) | Cleans to empty; must not crash |
| Non-Latin letters (`Ана`) | Catches an ASCII-only regex that strips them |
| Digits (`12321`) and mixed `1a2` | Digits must count |

From [solutions/02-palindrome.test.ts](solutions/02-palindrome.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPalindrome, isStrictPalindrome } from './02-palindrome.ts';

test('differs only in the middle pair', () => assert.equal(isStrictPalindrome('abcxba'), false));
test('ignores case, spaces and punctuation', () => {
  assert.equal(isPalindrome('A man, a plan, a canal: Panama'), true);
});
test('non-Latin letters are kept, not stripped', () => {
  assert.equal(isPalindrome('Ана'), true);
  assert.equal(isPalindrome('Ано'), false);
});
```

## Run it

```text
$ npx tsx solutions/02-palindrome.ts samples/02-palindromes.txt
"level"                            strict=true  sentence=true
"Level"                            strict=false  sentence=true
"A man, a plan, a canal: Panama"   strict=false  sentence=true
"checkout"                         strict=false  sentence=false
"12321"                            strict=true  sentence=true
"Was it a car or a cat I saw?"     strict=false  sentence=true
```

## Follow-ups

- **Number palindrome without converting to a string**: reverse the digits with `% 10` and integer division, compare. Negative numbers are not palindromes.
- **Longest palindromic substring**: expand around each centre, O(n²). Rare in SDET rounds, but know that it exists.
- **Can you make it a palindrome by removing one character?** Two pointers; on the first mismatch, try skipping the left or the right character once.
