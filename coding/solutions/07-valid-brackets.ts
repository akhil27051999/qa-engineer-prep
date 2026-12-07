import { isMain, readInput } from './lib/cli.ts';

const PAIRS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
const OPENERS = new Set(Object.values(PAIRS));

export interface BracketResult {
  valid: boolean;
  /** Index (in UTF-16 units) of the first problem, or null when valid. */
  errorAt: number | null;
}

/**
 * Stack-based check. Other characters are ignored, so it works on code or JSON-like text.
 * Reports where it broke: an unexpected closer, or the earliest opener that was never closed.
 */
export function checkBrackets(s: string): BracketResult {
  const stack: Array<{ ch: string; index: number }> = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (OPENERS.has(ch)) {
      stack.push({ ch, index: i });
    } else if (ch in PAIRS) {
      const top = stack.pop();
      if (!top || top.ch !== PAIRS[ch]) return { valid: false, errorAt: i };
    }
  }
  if (stack.length > 0) return { valid: false, errorAt: stack[0].index };
  return { valid: true, errorAt: null };
}

export function isBalanced(s: string): boolean {
  return checkBrackets(s).valid;
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/07-brackets.txt');
  for (const line of text.split('\n').filter((l) => l.length > 0)) {
    const { valid, errorAt } = checkBrackets(line);
    const where = errorAt === null ? '' : `  error at index ${errorAt} ('${line[errorAt]}')`;
    console.log(`${line.padEnd(28)} valid=${valid}${where}`);
  }
}
