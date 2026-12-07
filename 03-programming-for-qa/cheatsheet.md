# Programming for QA: cheatsheet

> One page of TypeScript, async, npm, data, regex, Python and Git syntax for test code. `[0-2]` to `[2-4]`.

## Run and check

| Task | Command |
|---|---|
| Run a TS file (no type check) | `npx tsx file.ts` |
| Type-check the project | `npx tsc -p . --noEmit` |
| Show effective tsconfig | `npx tsc --showConfig` |
| Clean install from lockfile (CI) | `npm ci` |
| Add a dev tool | `npm i -D @playwright/test typescript tsx @types/node` |
| Why is this package here? | `npm ls <pkg>` |
| Run a script | `npm run typecheck` |
| Force timezone for a run | `TZ=UTC npx playwright test` |
| Load a .env file (Node 20.6+) | `node --env-file=.env script.js` |

## TypeScript types

```ts
type Role = 'admin' | 'viewer';                 // union
interface User { id: number; email: string; role: Role; tags?: string[] }
const patch: Partial<User> = { role: 'admin' }; // all fields optional
type Login = Pick<User, 'email'>;               // subset
type NoId = Omit<User, 'id'>;                   // all but id
const byId: Record<number, User> = {};          // lookup map
function first<T>(xs: T[]): T | undefined { return xs[0]; } // generic
user.tags?.length ?? 0                           // optional chaining + default
if (err instanceof HttpError) { err.status }     // narrowing
```

## Async rules

```ts
await page.getByRole('button', { name: 'Pay' }).click();       // await every action
await expect(page.getByText('Paid')).toBeVisible();           // await web-first assertions
for (const id of ids) await api.delete(id);                   // sequential
await Promise.all(ids.map((id) => api.delete(id)));           // parallel, fail fast
await Promise.allSettled(ids.map((id) => api.delete(id)));    // parallel, never abandons
const resP = page.waitForResponse('**/api/orders'); await btn.click(); const res = await resP;
try { return await fn(); } catch (e) { /* sees the rejection */ }
async function main() { /* top-level code */ } main().catch((e) => { console.error(e); process.exitCode = 1; });
```

Never: `forEach(async ...)`, `waitForTimeout(n)` as a fix, `catch {}`.

## Arrays, objects, strings, JSON

| Need | Code |
|---|---|
| Field list | `items.map((i) => i.id)` |
| Subset | `items.filter((i) => i.price > 0)` |
| First match | `items.find((i) => i.sku === 'MUG-1')` |
| Any / all | `items.some(...)`, `items.every(...)` (empty list => `every` is `true`) |
| Count by key | `xs.reduce<Record<string, number>>((a, x) => ({ ...a, [x.k]: (a[x.k] ?? 0) + 1 }), {})` |
| Numeric sort (copy) | `[...nums].sort((a, b) => a - b)` |
| Unique | `[...new Set(xs)]` |
| Order-free compare | `expect([...a].sort()).toEqual([...b].sort())` or `expect.arrayContaining` |
| Object pairs | `Object.entries(o)`, `Object.fromEntries(pairs)` (keys become strings) |
| Strings | `s.trim()`, `s.toLowerCase()`, `s.split(',')`, `s.includes('x')`, `s.padStart(3, '0')` |
| JSON | `JSON.parse(text)` (throws), `JSON.stringify(obj, null, 2)` |
| Deep copy of plain data | `structuredClone(obj)` |

## Files, env vars, errors

```ts
import { readFileSync } from 'node:fs';
const cfg = JSON.parse(readFileSync('config/staging.json', 'utf8'));
const url = process.env.BASE_URL ?? 'http://localhost:3000';    // string | undefined
const headless = process.env.HEADLESS !== 'false';               // 'false' is truthy!
const timeout = Number(process.env.TIMEOUT_MS ?? 15000);
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); this.name = 'HttpError'; } }
```

## Traps

| Trap | Safe version |
|---|---|
| `0.1 + 0.2 !== 0.3` | integer cents, or `toBeCloseTo(x, 2)` |
| `new Date('2025-03-01')` is UTC, `'2025-03-01T00:00:00'` is local | full ISO with `Z`, `getUTC*`, `TZ=UTC`, `timezoneId` |
| `new Date(2025, 1, 1)` is February | month index is 0-based |
| integer-like object keys reorder | don't assert key order |
| `/x/g.test()` twice gives `true, false` | no `g` for yes/no checks |

## Regex

`\d` digit · `\w` word · `\s` space · `+` 1+ · `*` 0+ · `?` 0-1 · `{2,4}` · `*?` lazy · `^ $` anchors · `(?<name>...)` named group · flags `i g m`

```ts
await expect(locator).toHaveText(/ORD-\d{4}-\d{6}/);
const id = text.match(/ORD-(?<year>\d{4})-\d{6}/)?.groups?.year;
const all = [...log.matchAll(/^ERROR (\d{3})/gm)].map((m) => m[1]);
const safe = userText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
```

## Python: pytest + requests

```bash
python3 -m venv .venv && source .venv/bin/activate && pip install pytest requests
pytest -v                    # verbose
pytest -k "login and not slow"   # by name expression
pytest -m smoke              # by marker
pytest -x --lf               # stop on first failure, rerun last failures
pytest --durations=10        # slowest tests
```

```python
@pytest.fixture(scope="session")
def api():
    with requests.Session() as s:
        yield s                                  # teardown after yield

@pytest.mark.parametrize("pid", [1, 50])
def test_post(api, pid):
    r = api.get(f"{BASE}/posts/{pid}", timeout=10)   # ALWAYS a timeout
    assert r.status_code == 200
```

## Git for testers

| Task | Command |
|---|---|
| New branch | `git switch -c test/<topic>` |
| Review before commit | `git diff`, `git add -p`, `git diff --staged` |
| Update branch | `git fetch origin && git rebase origin/main` |
| History of a file | `git log -p -- tests/cart.spec.ts` |
| Who changed a line | `git blame -L 40,60 tests/cart.spec.ts` |
| Find breaking commit | `git bisect start HEAD <good>` then `git bisect run npx playwright test tests/cart.spec.ts`, then `git bisect reset` |
| Undo a pushed commit | `git revert <sha>` |
| Park work | `git stash push -m wip`, `git stash pop` |
| Case-only rename on macOS | `git mv A.ts tmp.ts && git mv tmp.ts a.ts` |

`.gitignore` for test repos: `node_modules/`, `test-results/`, `playwright-report/`, `blob-report/`, `.auth/`, `.env`.

## Coding round checklist

1. Restate the problem and ask about inputs.
2. List edge cases: empty, one item, duplicates, negatives, case, Unicode.
3. Simple correct solution first; say its Big-O.
4. Test out loud with the edge cases.
5. Improve (usually a `Map` or `Set` turns O(n^2) into O(n)).

| Big-O | Example |
|---|---|
| O(1) | `map.get(k)` |
| O(log n) | binary search |
| O(n) | one pass with a Map |
| O(n log n) | sort |
| O(n^2) | nested loop over the same list |

## Clean test code

- One behaviour per test; the name says the behaviour.
- Arrange, Act, Assert; the assertion stays in the test.
- Extract mechanics into fixtures and page objects; keep intent in the test (DAMP over DRY).
- No `if`, no hard waits, no shared mutable state, no `test.only` in commits.
