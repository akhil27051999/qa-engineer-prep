# 07 Valid brackets

> Decide whether `()`, `[]` and `{}` are balanced and correctly nested, and report where the first problem is. The standard stack question. Level `[0-2]`.

## Problem

`checkBrackets(s)` returns `{ valid, errorAt }`:

- `valid` is true when every opener has a matching closer of the same type, in the right order.
- `errorAt` is the index of the first problem: an unexpected closer, or the earliest opener that was never closed. `null` when valid.

Characters that are not brackets are ignored, so the function works on code snippets or JSON-like text. `isBalanced(s)` is the boolean shortcut.

## Examples

| Input | valid | errorAt |
|---|---|---|
| `"{[()]}"` | true | null |
| `"([)]"` | false | 2 (the `)` closes `[`) |
| `"(("` | false | 0 (first unclosed opener) |
| `"{\"items\": [1, 2, 3]}"` | true | null |
| `""` | true | null |

## Constraints

- Input length up to 10⁵ or more. Do not use recursion that grows with nesting depth.

## Hints

<details><summary>Hints</summary>

- Push openers on a stack. On a closer, pop and check that the popped opener matches.
- Two failure modes: a closer with an empty stack (or the wrong opener on top), and openers left on the stack at the end.
- A `Record` mapping closer to opener (`')' -> '('`) keeps the matching logic to one line.

</details>

## Solution walkthrough

<details><summary>Walkthrough</summary>

Full code: [solutions/07-valid-brackets.ts](solutions/07-valid-brackets.ts)

1. Store `{ ch, index }` on the stack, not just the character, so you can report where an unclosed opener was.
2. On a closer, `stack.pop()`; if nothing was there or it does not match, return `{ valid: false, errorAt: i }`.
3. After the loop, if the stack is not empty, the earliest unclosed opener is `stack[0]`.
4. The loop is iterative, so deep nesting (100,000 levels in the test) cannot overflow the call stack.

```ts
const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
const OPENERS = new Set(Object.values(PAIRS));

export function isBalanced(s: string): boolean {
  const stack: string[] = [];
  for (const ch of s) {
    if (OPENERS.has(ch)) stack.push(ch);
    else if (ch in PAIRS && stack.pop() !== PAIRS[ch]) return false;
  }
  return stack.length === 0;
}
```

(The snippet is the minimal boolean version; the solution file adds the error position.)

</details>

## Complexity

O(n) time, O(n) space in the worst case (all openers).

## The tests you'd write

| Case | Why |
|---|---|
| `""`, text with no brackets | Valid by definition |
| `()`, `()[]{}`, `{[()]}` | Sequential and nested |
| `(`, `)` alone | Leftover opener; closer on empty stack |
| `(]` | Wrong type |
| `([)]` | Crossed pairs: counting alone would say "balanced", the stack catches it |
| `(()` and `())` | Off by one in either direction |
| `}{` | Right counts, wrong order |
| 100,000-deep nesting | No stack overflow |
| Error index for each failure type | The extra field is tested too |

From [solutions/07-valid-brackets.test.ts](solutions/07-valid-brackets.test.ts):

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBrackets, isBalanced } from './07-valid-brackets.ts';

for (const bad of ['(', ')', '(]', '([)]', '(()', '())', '}{']) {
  test(`invalid: ${JSON.stringify(bad)}`, () => assert.equal(isBalanced(bad), false));
}
test('crossed pair points at the first wrong closer', () => assert.equal(checkBrackets('([)]').errorAt, 2));
test('deep nesting does not overflow (iterative, not recursive)', () => {
  const deep = '('.repeat(100_000) + ')'.repeat(100_000);
  assert.equal(isBalanced(deep), true);
});
```

## Run it

```text
$ npx tsx solutions/07-valid-brackets.ts samples/07-brackets.txt
{[()]}                       valid=true
([)]                         valid=false  error at index 2 (')')
{"items": [1, 2, 3]}         valid=true
if (x > 0) { run([1, 2) }    valid=false  error at index 22 (')')
((                           valid=false  error at index 0 ('(')
```

## Follow-ups

- **Brackets inside strings**: `"("` inside a JSON string should not count. Track whether you are inside quotes (and handle escaped quotes) before treating a character as a bracket.
- **Minimum insertions to make it valid**: count unmatched closers plus leftover openers.
- **HTML/XML tags**: same stack idea with tag names instead of single characters; useful when sanity-checking generated report files.
