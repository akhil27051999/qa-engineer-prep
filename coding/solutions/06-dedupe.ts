import { isMain, readInput } from './lib/cli.ts';

/** Removes duplicates, keeping the first occurrence. Set uses SameValueZero, so NaN equals NaN. */
export function dedupe<T>(items: readonly T[]): T[] {
  return [...new Set(items)];
}

/** The same without Set, as some interviewers ask: a seen-object lookup only works for string keys. */
export function dedupeStrings(items: readonly string[]): string[] {
  const seen: Record<string, true> = Object.create(null);
  const out: string[] = [];
  for (const item of items) {
    if (!seen[item]) {
      seen[item] = true;
      out.push(item);
    }
  }
  return out;
}

/** Objects are compared by reference, so dedupe them by a key you choose (e.g. normalised email). */
export function dedupeBy<T, K>(items: readonly T[], keyOf: (item: T) => K): T[] {
  const seen = new Set<K>();
  const out: T[] = [];
  for (const item of items) {
    const key = keyOf(item);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

if (isMain(import.meta.url)) {
  const { text } = readInput('samples/06-users.json');
  const users = JSON.parse(text) as Array<{ id: number; email: string }>;
  console.log(`emails as given:   ${JSON.stringify(users.map((u) => u.email))}`);
  console.log(`dedupe (exact):    ${JSON.stringify(dedupe(users.map((u) => u.email)))}`);
  const unique = dedupeBy(users, (u) => u.email.trim().toLowerCase());
  console.log(`dedupeBy (normalised email) keeps ids: ${JSON.stringify(unique.map((u) => u.id))}`);
}
