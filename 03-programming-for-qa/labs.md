# Programming for QA: labs

> Ten short drills: TypeScript run with `npx tsx`, one pytest file and one Git bisect. Mostly `[0-2]` and `[2-4]`; each "Break it" step is the part interviewers ask about.

All outputs below are from real runs on Node 26, TypeScript 7.0 and tsx 4 (Lab 9 is the exception, see its note). Network labs call the public `jsonplaceholder.typicode.com` API, which returns fixed fake data.

## Shared setup (do this once)

```bash
mkdir ts-labs && cd ts-labs
npm init -y
npm i -D typescript tsx @types/node
```

Create `tsconfig.json` in `ts-labs/`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["node"]
  },
  "include": ["**/*.ts"]
}
```

`npx tsx file.ts` runs a file **without type-checking**. `npx tsc -p .` type-checks every `.ts` file in the folder. You will use both.

---

## Lab 1: Find the forgotten await

**Goal.** See what a missing `await` does: no error, wrong result, exit code 0.

**Setup.** Create `lab1-await.ts`:

```ts
// lab1-await.ts: find the forgotten await
type Order = { id: string; status: 'NEW' | 'PAID' };

const db = new Map<string, Order>();

async function createOrder(id: string): Promise<Order> {
  await new Promise((r) => setTimeout(r, 50)); // pretend this is an API call
  const order: Order = { id, status: 'NEW' };
  db.set(id, order);
  return order;
}

async function payOrder(id: string): Promise<void> {
  await new Promise((r) => setTimeout(r, 50));
  const order = db.get(id);
  if (!order) throw new Error(`order ${id} not found`);
  order.status = 'PAID';
}

async function main() {
  const order = await createOrder('A-1');
  console.log('created:', order);
  await payOrder('A-1');
  console.log('status after pay:', db.get('A-1')?.status);
}

main().catch((err) => {
  console.error('FAILED:', err.message);
  process.exitCode = 1;
});
```

**Steps.**
1. Run it: `npx tsx lab1-await.ts; echo "exit=$?"`.
2. Read `main()` and say out loud what each `await` waits for.

**Verify.**

```bash
npx tsx lab1-await.ts; echo "exit=$?"
```

```text
created: { id: 'A-1', status: 'NEW' }
status after pay: PAID
exit=0
```

**Break it.** Remove both `await` keywords inside `main()` (the ones before `createOrder` and `payOrder`) and run again:

```text
created: Promise { <pending> }
status after pay: undefined
exit=0
```

Nothing failed and the exit code is still 0. That is how a missing `await` before `expect(...)` makes a Playwright test pass while checking nothing. `tsc` does not flag this; the ESLint rule `@typescript-eslint/no-floating-promises` does.

---

## Lab 2: Types, a builder and the type checker

**Goal.** Use a union type, an interface, a generic helper and a builder; see that `tsx` does not catch type errors but `tsc` does.

**Setup.** Create `lab2-types.ts`:

```ts
// lab2-types.ts: typed test data with a builder
type Role = 'admin' | 'editor' | 'viewer';

interface User {
  id: number;
  email: string;
  role: Role;
  tags?: string[]; // optional
}

class UserBuilder {
  private user: User = { id: 1, email: 'user1@example.com', role: 'viewer' };

  withId(id: number): this {
    this.user.id = id;
    this.user.email = `user${id}@example.com`;
    return this;
  }

  withRole(role: Role): this {
    this.user.role = role;
    return this;
  }

  build(): User {
    return { ...this.user };
  }
}

// A tiny generic: works for any list, keeps the element type
function firstOrThrow<T>(items: T[], label: string): T {
  if (items.length === 0) throw new Error(`no ${label} found`);
  return items[0];
}

const users: User[] = [
  new UserBuilder().withId(7).withRole('admin').build(),
  new UserBuilder().withId(8).build(),
];

const admin = firstOrThrow(users.filter((u) => u.role === 'admin'), 'admin');
console.log(admin.email, admin.role);
console.log('tag count:', admin.tags?.length ?? 0);
```

**Steps.**
1. Run it with `npx tsx lab2-types.ts`.
2. Type-check with `npx tsc -p .`.
3. Hover over `admin` in your editor: its type is `User`, carried through the generic.

**Verify.**

```bash
npx tsx lab2-types.ts && npx tsc -p . && echo "types ok"
```

```text
user7@example.com admin
tag count: 0
types ok
```

**Break it.** Change `withRole('admin')` to `withRole('superuser')`.
- `npx tsx lab2-types.ts` still runs and fails at runtime with `Error: no admin found`, a message that hides the real mistake.
- `npx tsc -p .` points straight at it:

```text
lab2-types.ts(37,40): error TS2345: Argument of type '"superuser"' is not assignable to parameter of type 'Role'.
```

Lesson: run `tsc --noEmit` in CI, because neither tsx nor Playwright type-checks.

---

## Lab 3: Array and object methods on a real API response

**Goal.** Use `filter`, `map`, `reduce`, `every`, `some`, `find`, `Set` and `sort` to check a JSON response.

**Setup.** Create `lab3-arrays.ts`:

```ts
// lab3-arrays.ts: shape and check an API response with array/object methods
type Todo = { userId: number; id: number; title: string; completed: boolean };

async function main() {
  const res = await fetch('https://jsonplaceholder.typicode.com/todos');
  if (!res.ok) throw new Error(`GET /todos failed: ${res.status}`);
  const todos = (await res.json()) as Todo[];

  // 1. count
  console.log('total:', todos.length);

  // 2. filter + map
  const doneByUser1 = todos.filter((t) => t.userId === 1 && t.completed).map((t) => t.id);
  console.log('user 1 done ids:', doneByUser1.slice(0, 5));

  // 3. reduce into a lookup object: userId -> completed count
  const doneCount = todos.reduce<Record<number, number>>((acc, t) => {
    if (t.completed) acc[t.userId] = (acc[t.userId] ?? 0) + 1;
    return acc;
  }, {});
  console.log('done per user (1..3):', doneCount[1], doneCount[2], doneCount[3]);

  // 4. every / some / find
  console.log('all have titles:', todos.every((t) => t.title.trim().length > 0));
  console.log('any id > 200:', todos.some((t) => t.id > 200));
  console.log('first open todo id:', todos.find((t) => !t.completed)?.id);

  // 5. uniqueness check with a Set
  const ids = todos.map((t) => t.id);
  console.log('ids unique:', new Set(ids).size === ids.length);

  // 6. sort a COPY, numbers need a compare function
  const topUsers = Object.entries(doneCount)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3);
  console.log('top 3 users by done:', topUsers);
}

main().catch((err) => {
  console.error('FAILED:', err.message);
  process.exitCode = 1;
});
```

**Steps.** Run `npx tsx lab3-arrays.ts`. Then add one more check of your own: "no title is longer than 100 characters".

**Verify.**

```bash
npx tsx lab3-arrays.ts
```

```text
total: 200
user 1 done ids: [ 4, 8, 10, 11, 12 ]
done per user (1..3): 11 8 7
all have titles: true
any id > 200: false
first open todo id: 1
ids unique: true
top 3 users by done: [ [ '5', 12 ], [ '10', 12 ], [ '1', 11 ] ]
```

Note the keys `'5'` and `'10'` are strings: object keys always are.

**Break it.** Replace the sort with `.sort()` (no compare function) on a plain number list and print it: `console.log([10, 9, 1, 100].sort())` prints `[ 1, 10, 100, 9 ]`. Default sort compares as strings. An assertion like "prices are sorted ascending" written this way passes on wrong data.

---

## Lab 4: JSON config files and environment variables

**Goal.** Load per-environment config, let an env var override it, mask secrets, and fail fast with a helpful message.

**Setup.** Create `config/staging.json`:

```json
{ "baseUrl": "https://staging.shoplite.example.com", "timeoutMs": 15000, "features": { "newCheckout": true } }
```

Create `config/prod.json`:

```json
{ "baseUrl": "https://shoplite.example.com", "timeoutMs": 30000, "features": { "newCheckout": false } }
```

Create `lab4-config.ts`:

```ts
// lab4-config.ts: load per-environment config from JSON + env vars, fail fast
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

interface EnvConfig {
  baseUrl: string;
  timeoutMs: number;
  features: Record<string, boolean>;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}. Example: ${name}=staging npx tsx lab4-config.ts`);
  return value;
}

function loadConfig(): EnvConfig {
  const env = requireEnv('TEST_ENV');
  const file = join(process.cwd(), 'config', `${env}.json`);
  if (!existsSync(file)) throw new Error(`No config file for TEST_ENV=${env} at ${file}`);

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`Bad JSON in ${file}: ${(err as Error).message}`);
  }

  const cfg = parsed as EnvConfig;
  if (typeof cfg.baseUrl !== 'string' || typeof cfg.timeoutMs !== 'number') {
    throw new Error(`Config ${file} is missing baseUrl or timeoutMs`);
  }
  // env var overrides file value, and env vars are always strings
  if (process.env.TIMEOUT_MS) cfg.timeoutMs = Number(process.env.TIMEOUT_MS);
  return cfg;
}

try {
  const cfg = loadConfig();
  console.log(JSON.stringify({ ...cfg, apiToken: process.env.API_TOKEN ? '***' : '(not set)' }, null, 2));
} catch (err) {
  console.error('CONFIG ERROR:', (err as Error).message);
  process.exitCode = 1;
}
```

**Steps.** Run it from the `ts-labs` folder (the path is built from the current directory) with different variables.

**Verify.**

```bash
TEST_ENV=staging TIMEOUT_MS=5000 API_TOKEN=abc npx tsx lab4-config.ts
```

```text
{
  "baseUrl": "https://staging.shoplite.example.com",
  "timeoutMs": 5000,
  "features": {
    "newCheckout": true
  },
  "apiToken": "***"
}
```

```bash
npx tsx lab4-config.ts; echo "exit=$?"
```

```text
CONFIG ERROR: Missing env var TEST_ENV. Example: TEST_ENV=staging npx tsx lab4-config.ts
exit=1
```

**Break it.** Create `config/broken.json` containing `{ "baseUrl": "x", }` (trailing comma) and run `TEST_ENV=broken npx tsx lab4-config.ts`. You get `CONFIG ERROR: Bad JSON in .../config/broken.json: Expected double-quoted property name in JSON at position 18 (line 1 column 19)` (the exact wording comes from your Node version). Then run with `TEST_ENV=qa` and read the "No config file" message. Both fail in the first second, which is the point.

---

## Lab 5: Classes, OOP pillars, custom errors and a generic retry

**Goal.** Build a small API client hierarchy, a custom error, and a retry helper that retries only 5xx errors. See why `return await` matters inside `try`.

**Setup.** Create `lab5-oop.ts`:

```ts
// lab5-oop.ts: classes, the four OOP pillars, custom errors and a generic retry
class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

// Abstraction: callers only see get(); how the request is made is hidden
abstract class ApiClient {
  // Encapsulation: the base URL cannot be changed from outside
  constructor(private readonly baseUrl: string) {}

  protected abstract headers(): Record<string, string>;

  async get<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, { headers: this.headers() });
    if (!res.ok) throw new HttpError(res.status, `GET ${path} -> ${res.status}`);
    return (await res.json()) as T;
  }
}

// Inheritance: PublicClient reuses get() from ApiClient
class PublicClient extends ApiClient {
  // Polymorphism: each subclass decides its own headers
  protected headers() {
    return { Accept: 'application/json' };
  }
}

class TokenClient extends ApiClient {
  constructor(baseUrl: string, private readonly token: string) {
    super(baseUrl);
  }
  protected headers() {
    return { Accept: 'application/json', Authorization: `Bearer ${this.token}` };
  }
}

// Generic retry: retries only errors we decide are retryable
async function retry<T>(fn: () => Promise<T>, attempts: number, isRetryable: (e: unknown) => boolean): Promise<T> {
  let lastError: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn(); // without this await, the catch below never sees the rejection
    } catch (err) {
      lastError = err;
      console.log(`attempt ${i} failed: ${(err as Error).message}`);
      if (!isRetryable(err)) break;
    }
  }
  throw lastError;
}

type Post = { id: number; title: string };

async function main() {
  const base = 'https://jsonplaceholder.typicode.com';
  const clients: ApiClient[] = [new PublicClient(base), new TokenClient(base, 'demo-token')];

  for (const client of clients) {
    const post = await client.get<Post>('/posts/1');
    console.log(client.constructor.name, '->', post.id);
  }

  // A fake dependency that fails twice with 503, then works
  let calls = 0;
  const flaky = async () => {
    calls++;
    if (calls < 3) throw new HttpError(503, `flaky call ${calls} -> 503`);
    return 'ok on call ' + calls;
  };
  const is5xx = (e: unknown) => e instanceof HttpError && e.status >= 500;
  console.log(await retry(flaky, 3, is5xx));

  try {
    await retry(() => clients[0].get<Post>('/posts/99999'), 3, is5xx);
  } catch (err) {
    if (err instanceof HttpError) console.log('gave up with status', err.status, '(4xx is not retried)');
    else throw err;
  }
}

main().catch((err) => {
  console.error('FAILED:', err);
  process.exitCode = 1;
});
```

**Steps.** Run it. Then point to the line that shows each OOP pillar.

**Verify.**

```bash
npx tsx lab5-oop.ts
```

```text
PublicClient -> 1
TokenClient -> 1
attempt 1 failed: flaky call 1 -> 503
attempt 2 failed: flaky call 2 -> 503
ok on call 3
attempt 1 failed: GET /posts/99999 -> 404
gave up with status 404 (4xx is not retried)
```

**Break it.** Change `return await fn();` to `return fn();` and run again. The retry never happens:

```text
PublicClient -> 1
TokenClient -> 1
FAILED: HttpError: flaky call 1 -> 503
```

Without `await`, the rejected promise is returned straight out of the `try`, so the `catch` never runs. Same bug class as Lab 1, harder to spot.

---

## Lab 6: Regular expressions a tester uses

**Goal.** Extract values, validate formats, find all matches, escape user text, and see two classic regex traps.

**Setup.** Create `lab6-regex.ts`:

```ts
// lab6-regex.ts: regular expressions a tester actually uses
import assert from 'node:assert/strict';

// 1. Pull an order number out of a confirmation message
const msg = 'Thanks! Your order ORD-2024-000123 ships in 2 days.';
const orderMatch = msg.match(/ORD-(\d{4})-(\d{6})/);
assert.ok(orderMatch, 'order number not found');
console.log('order:', orderMatch[0], 'year:', orderMatch[1]);

// 2. Named groups read better than [1], [2]
const price = 'Total: $1,249.50 (incl. tax)'.match(/\$(?<amount>[\d,]+\.\d{2})/);
const amount = Number(price?.groups?.amount.replace(/,/g, ''));
assert.equal(amount, 1249.5);
console.log('amount:', amount);

// 3. Validate formats. ^ and $ anchor the whole string
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
assert.ok(uuid.test('3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43'));
assert.ok(!uuid.test('id=3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43')); // anchors reject the prefix

// 4. Find ALL matches: the g flag + matchAll
const log = 'ERROR 500 /cart\nINFO 200 /home\nERROR 502 /pay';
const errors = [...log.matchAll(/^ERROR (\d{3}) (\S+)$/gm)].map((m) => `${m[1]} ${m[2]}`);
assert.deepEqual(errors, ['500 /cart', '502 /pay']);
console.log('errors:', errors);

// 5. Escape user text before putting it in a regex
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const search = 'C++ (beta)';
assert.ok(new RegExp(escape(search)).test('Course: C++ (beta) starts Monday'));

// 6. Greedy vs lazy
const html = '<b>one</b><b>two</b>';
assert.equal(html.match(/<b>.*<\/b>/)?.[0], '<b>one</b><b>two</b>'); // greedy eats both
assert.equal(html.match(/<b>.*?<\/b>/)?.[0], '<b>one</b>'); // lazy stops at the first

// 7. The g flag makes .test() stateful (lastIndex). A classic flaky-check bug
const re = /ok/g;
console.log('stateful test():', re.test('ok'), re.test('ok'));

console.log('all regex checks passed');
```

**Steps.** Run it. Then write one more check: a regex that matches a date like `2025-03-01` and rejects `2025-3-1`.

**Verify.**

```bash
npx tsx lab6-regex.ts
```

```text
order: ORD-2024-000123 year: 2024
amount: 1249.5
errors: [ '500 /cart', '502 /pay' ]
stateful test(): true false
all regex checks passed
```

The `true false` line is the trap: the same regex, the same input, two different answers, because `/g` remembers `lastIndex`.

**Break it.** Remove the `^` and `$` from the `uuid` regex. The second `assert.ok` now throws `AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value`, because an unanchored pattern accepts any string that *contains* a UUID.

---

## Lab 7: Coding-round warm-ups

**Goal.** Solve the most common SDET coding-round questions in O(n) or O(n log n) and test them with edge cases using `node:assert`.

**Setup.** Create `lab7-coding.ts`:

```ts
// lab7-coding.ts: typical SDET coding-round warm-ups, checked with node:assert
import assert from 'node:assert/strict';

// O(n): reverse a string (spread handles most emoji better than split(''))
const reverse = (s: string) => [...s].reverse().join('');

// O(n): palindrome, ignoring case and non-letters
function isPalindrome(s: string): boolean {
  const clean = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  let i = 0;
  let j = clean.length - 1;
  while (i < j) if (clean[i++] !== clean[j--]) return false;
  return true;
}

// O(n): count characters with a Map
function charCount(s: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const ch of s) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return counts;
}

// O(n): first non-repeating character (Map keeps insertion order)
function firstUnique(s: string): string | null {
  for (const [ch, n] of charCount(s)) if (n === 1) return ch;
  return null;
}

// O(n log n) by sorting, or O(n) with counts
const isAnagram = (a: string, b: string) => [...a].sort().join('') === [...b].sort().join('');

// O(n): two-sum with a Map from value -> index
function twoSum(nums: number[], target: number): [number, number] | null {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need)!, i];
    seen.set(nums[i], i);
  }
  return null;
}

// O(n): remove duplicates, keep first-seen order
const dedupe = <T>(xs: T[]) => [...new Set(xs)];

// O(n): find duplicates
function duplicates<T>(xs: T[]): T[] {
  const seen = new Set<T>();
  const dups = new Set<T>();
  for (const x of xs) (seen.has(x) ? dups : seen).add(x);
  return [...dups];
}

// O(n): second largest distinct number
function secondLargest(nums: number[]): number | null {
  let first = -Infinity;
  let second = -Infinity;
  for (const n of nums) {
    if (n > first) [first, second] = [n, first];
    else if (n > second && n < first) second = n;
  }
  return second === -Infinity ? null : second;
}

// O(n): is the list sorted? (a real check: "results are sorted by price")
const isSortedAsc = (xs: number[]) => xs.every((x, i) => i === 0 || xs[i - 1] <= x);

// Edge cases first: empty, one item, duplicates, negatives
assert.equal(reverse('abc'), 'cba');
assert.equal(reverse(''), '');
assert.ok(isPalindrome('A man, a plan, a canal: Panama'));
assert.ok(!isPalindrome('ShopLite'));
assert.equal(firstUnique('swiss'), 'w');
assert.equal(firstUnique('aabb'), null);
assert.ok(isAnagram('listen', 'silent'));
assert.deepEqual(twoSum([2, 7, 11, 15], 9), [0, 1]);
assert.equal(twoSum([1, 2], 10), null);
assert.deepEqual(dedupe([3, 1, 3, 2, 1]), [3, 1, 2]);
assert.deepEqual(duplicates(['a', 'b', 'a', 'c', 'b', 'a']), ['a', 'b']);
assert.equal(secondLargest([5, 1, 5, 3]), 3);
assert.equal(secondLargest([4]), null);
assert.ok(isSortedAsc([1, 2, 2, 9]));
assert.ok(!isSortedAsc([1, 3, 2]));
console.log('all coding checks passed');
```

**Steps.**
1. Before reading each solution, write your own version and run the asserts against it.
2. Add three asserts of your own for negatives and empty arrays (`secondLargest([])`, `twoSum([-3, 4, 1], 1)`).
3. Say the Big-O of each function out loud.

**Verify.**

```bash
npx tsx lab7-coding.ts
```

```text
all coding checks passed
```

**Break it.** In `secondLargest`, drop the `&& n < first` condition. `secondLargest([5, 1, 5, 3])` now returns `5`, and the assert fails with `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:` followed by `5 !== 3`. Duplicates are the edge case interviewers look for.

---

## Lab 8: Floating point, timezones and ordering traps

**Goal.** Reproduce the three traps behind many "flaky" data assertions: float math, date parsing across timezones, and key/collection order.

**Setup.** Create `lab8-traps.ts`:

```ts
// lab8-traps.ts: floating point, dates and ordering traps that make checks flaky
import assert from 'node:assert/strict';

// 1. Floating point: 0.1 + 0.2 is not 0.3
console.log('0.1 + 0.2 =', 0.1 + 0.2);
const closeTo = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;
assert.ok(closeTo(0.1 + 0.2, 0.3));

// Money: work in integer cents, format only at the edge
const cartCents = [1999, 2999, 5].reduce((a, b) => a + b, 0);
assert.equal(cartCents, 5003);
console.log('cart total:', (cartCents / 100).toFixed(2));

// toFixed rounds the binary value, not the decimal you see
console.log('(1.005).toFixed(2) =', (1.005).toFixed(2));

// 2. Dates: a date-only string is parsed as UTC, a date-time string without Z as LOCAL time
const dateOnly = new Date('2025-03-01');
const localTime = new Date('2025-03-01T00:00:00');
console.log('TZ =', process.env.TZ ?? '(system default)');
console.log('date-only  ->', dateOnly.toISOString(), 'local day:', dateOnly.getDate());
console.log('local time ->', localTime.toISOString());

// Safe: compare in UTC, or use full ISO strings with Z
assert.equal(new Date('2025-03-01T00:00:00Z').getUTCDate(), 1);

// Month is 0-based in the Date constructor
assert.equal(new Date(Date.UTC(2025, 0, 31)).toISOString().slice(0, 10), '2025-01-31');

// 3. Ordering: object keys that look like integers come first, in numeric order
const sizes = { L: 3, '10': 1, M: 2, '2': 0 };
console.log('object key order:', Object.keys(sizes));

// Compare collections without depending on order
const fromApi = ['blue', 'red', 'green'];
assert.deepEqual([...fromApi].sort(), ['blue', 'green', 'red']);
assert.deepEqual(new Set(fromApi), new Set(['green', 'red', 'blue'])); // Set compare ignores order

console.log('all trap checks passed');
```

**Steps.** Run it twice with different timezones. `TZ` is an environment variable Node reads on macOS and Linux.

**Verify.**

```bash
TZ=UTC npx tsx lab8-traps.ts
```

```text
0.1 + 0.2 = 0.30000000000000004
cart total: 50.03
(1.005).toFixed(2) = 1.00
TZ = UTC
date-only  -> 2025-03-01T00:00:00.000Z local day: 1
local time -> 2025-03-01T00:00:00.000Z
object key order: [ '2', '10', 'L', 'M' ]
all trap checks passed
```

```bash
TZ=America/New_York npx tsx lab8-traps.ts | grep -E 'date-only|local time'
```

```text
date-only  -> 2025-03-01T00:00:00.000Z local day: 28
local time -> 2025-03-01T05:00:00.000Z
```

Same code, same input: in New York, `2025-03-01` is "the 28th" locally. This is the classic "test passes on my laptop, fails on the CI runner in UTC" bug.

**Break it.** Add `assert.equal(dateOnly.getDate(), 1);` and run it with `TZ=America/New_York`. It fails. Fix it by using `getUTCDate()`, or set `TZ=UTC` for the whole test run so every machine agrees.

---

## Lab 9: A pytest + requests API check

**Goal.** Read and write a basic pytest file: a session fixture, parametrize, and status/body assertions.

> Note: this file was syntax-checked with `python3 -m py_compile` and every API response it asserts was confirmed with `curl` (200 for posts 1/50/100, 404 for 99999, 201 with `id: 101` for the POST). The pytest run itself was not executed in the authoring environment, so the output below is the expected pytest format, not a captured run.

**Setup.**

```bash
mkdir py-labs && cd py-labs
python3 -m venv .venv
source .venv/bin/activate
pip install pytest requests
```

Create `test_posts_api.py`:

```python
# test_posts_api.py: pytest + requests checks against a public fake API
import pytest
import requests

BASE_URL = "https://jsonplaceholder.typicode.com"


@pytest.fixture(scope="session")
def api():
    """One HTTP session for the whole run: reuses connections, sets shared headers."""
    with requests.Session() as session:
        session.headers.update({"Accept": "application/json"})
        yield session


def test_get_post_returns_expected_shape(api):
    resp = api.get(f"{BASE_URL}/posts/1", timeout=10)
    assert resp.status_code == 200
    body = resp.json()
    assert body["id"] == 1
    assert set(body) == {"userId", "id", "title", "body"}


@pytest.mark.parametrize("post_id", [1, 50, 100])
def test_existing_posts(api, post_id):
    resp = api.get(f"{BASE_URL}/posts/{post_id}", timeout=10)
    assert resp.status_code == 200
    assert resp.json()["id"] == post_id


def test_missing_post_is_404(api):
    resp = api.get(f"{BASE_URL}/posts/99999", timeout=10)
    assert resp.status_code == 404


def test_create_post_echoes_payload(api):
    payload = {"title": "ShopLite release notes", "body": "v2", "userId": 1}
    resp = api.post(f"{BASE_URL}/posts", json=payload, timeout=10)
    assert resp.status_code == 201
    assert resp.json() == {**payload, "id": 101}
```

**Steps.**
1. Run `pytest -v`.
2. Run only the parametrized test: `pytest -v -k existing_posts`.

**Verify.**

```bash
pytest -v
```

Expected: six test items, all `PASSED`, three of them parametrized (`test_existing_posts[1]`, `[50]`, `[100]`), and a final line ending in `6 passed`.

**Break it.** Change `[1, 50, 100]` to `[1, 50, 101]`. Only `test_existing_posts[101]` fails, with `assert 404 == 200`. pytest's assert rewriting shows both values without any custom message, and parametrize tells you exactly which case broke.

---

## Lab 10: Find the breaking commit with git bisect

**Goal.** Use `git bisect run` with a test as the oracle to find the commit that broke it.

**Setup.** Inside `ts-labs` (so `npx tsx` is available), create a throwaway repo with eight commits. Commit 6 changes the tax rate from 10 to 11.

```bash
mkdir bisect-lab && cd bisect-lab
git init -q -b main
git config user.email "you@example.com"
git config user.name "Lab User"
for i in 1 2 3 4 5 6 7 8; do
  if [ "$i" -lt 6 ]; then rate=10; else rate=11; fi
  printf 'export const taxRatePercent = %s;\n// change %s\n' "$rate" "$i" > tax.ts
  git add tax.ts
  git commit -q -m "change $i"
done
```

Create the check `check.ts` (leave it untracked so it stays in place while bisect checks out old commits):

```ts
import { taxRatePercent } from './tax';
if (taxRatePercent !== 10) {
  console.error(`expected 10, got ${taxRatePercent}`);
  process.exit(1);
}
console.log('tax check passed');
```

**Steps.**
1. Confirm the check fails now: `npx tsx check.ts; echo "exit=$?"`.
2. Mark `HEAD` bad and 7 commits back good, then let Git drive: exit code 0 means good, 1 means bad.

```bash
git bisect start HEAD HEAD~7
git bisect run npx tsx check.ts
git bisect reset
```

**Verify.** The bisect run ends with (hashes differ on your machine):

```text
17ea9b07d52281c85951379581909ec2ff4b43f9 is the first bad commit
commit 17ea9b07d52281c85951379581909ec2ff4b43f9
Author: Lab User <you@example.com>
Date:   Mon Dec 7 13:14:56 2026 +0530

    change 6

 tax.ts | 4 ++--
 1 file changed, 2 insertions(+), 2 deletions(-)
bisect found first bad commit
```

Eight commits needed only three test runs. On 1,000 commits it would be about ten.

**Break it.** Make the check itself flaky: replace the `if` condition with `Math.random() < 0.5`. Run bisect again a few times and watch it blame different commits. A flaky test is useless as a bisect oracle, which is one more reason to fix flakiness first.

---

## Where to go next

- Concepts behind these drills: [concepts.md](./concepts.md)
- The same skills inside a Playwright framework: [06 framework design labs](../06-framework-design/labs.md)
