# Framework design: labs

> Eight drills that build a small Playwright + TypeScript framework: page objects through fixtures, worker-scoped fixtures, `storageState` auth reuse, data builders with API seeding, isolation, tags and sharding, reporting artifacts and per-environment config. Mostly `[2-4]`, with `[4-5]` discussion in each "Break it".

Everything runs locally and free. UI labs use the public `https://demo.playwright.dev/todomvc`; auth and data labs use **ShopLite**, a tiny dependency-free Node server you create below, so no real credentials are ever needed. All outputs were captured from real runs on Playwright 1.65, Node 26 and TypeScript 7.0. Timings and random IDs will differ on your machine.

For a larger, finished framework see [examples/playwright-ts](../examples/playwright-ts/).

## Shared setup (do this once)

```bash
mkdir shoplite-tests && cd shoplite-tests
npm init -y
npm i -D @playwright/test typescript @types/node
npx playwright install chromium
mkdir -p app tests pages fixtures data
```

Replace `package.json` with:

```json
{
  "name": "shoplite-tests",
  "private": true,
  "scripts": {
    "test": "playwright test",
    "test:smoke": "playwright test --grep @smoke",
    "typecheck": "tsc -p .",
    "report": "playwright show-report"
  },
  "devDependencies": {
    "@playwright/test": "^1.65.2",
    "@types/node": "^26.6.11",
    "typescript": "^7.0.2"
  }
}
```

Keep whatever versions `npm i` actually installed in `devDependencies`; the ones above are what this lab was run with.

Create `tsconfig.json`:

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

Create `.gitignore`:

```text
node_modules/
test-results/
playwright-report/
blob-report/
results/
.auth/
.env
```

Create the local app `app/server.mjs`:

```js
// app/server.mjs: "ShopLite", a tiny local app for the framework labs. No dependencies.
import http from 'node:http';

const PORT = Number(process.env.PORT ?? 3210);
const PASSWORD = 'lab-pass-123'; // local test value for this lab app only
const items = new Map(); // id -> { id, name, priceCents, owner }
let nextId = 1;

const sessionUser = (req) => {
  const raw = /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
  return raw ? decodeURIComponent(raw) : undefined;
};

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => (data += chunk));
    req.on('end', () => resolve(data));
  });
}

function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string';
  res.writeHead(status, { 'Content-Type': isJson ? 'application/json' : 'text/html', ...headers });
  res.end(isJson ? JSON.stringify(body) : body);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const user = sessionUser(req);

  if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { ok: true });

  if (req.method === 'GET' && url.pathname === '/login') {
    return send(res, 200, `<form method="post" action="/login">
      <label>Username <input name="username"></label>
      <label>Password <input name="password" type="password"></label>
      <button type="submit">Sign in</button></form>`);
  }

  if (req.method === 'POST' && url.pathname === '/login') {
    const form = new URLSearchParams(await readBody(req));
    const name = form.get('username') ?? '';
    if (name && form.get('password') === PASSWORD) {
      const cookie = `session=${encodeURIComponent(name)}; Path=/; HttpOnly`;
      return send(res, 302, '', { 'Set-Cookie': cookie, Location: '/account' });
    }
    return send(res, 401, '<p role="alert">Invalid username or password</p>');
  }

  if (req.method === 'GET' && url.pathname === '/account') {
    if (!user) return send(res, 302, '', { Location: '/login' });
    const mine = [...items.values()].filter((i) => i.owner === user);
    const rows = mine
      .map((i) => `<li data-testid="item">${i.name} - $${(i.priceCents / 100).toFixed(2)}</li>`)
      .join('');
    return send(res, 200, `<h1>Welcome, ${user}</h1><ul>${rows}</ul>`);
  }

  // JSON API: every call needs the session cookie
  if (url.pathname.startsWith('/api/items')) {
    if (!user) return send(res, 401, { error: 'not signed in' });
    if (req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      if (!body.name || !Number.isInteger(body.priceCents)) {
        return send(res, 400, { error: 'name and integer priceCents required' });
      }
      const item = { id: nextId++, name: body.name, priceCents: body.priceCents, owner: user };
      items.set(item.id, item);
      return send(res, 201, item);
    }
    if (req.method === 'GET') return send(res, 200, [...items.values()].filter((i) => i.owner === user));
    const id = Number(url.pathname.split('/')[3]);
    if (req.method === 'DELETE' && items.get(id)?.owner === user) {
      items.delete(id);
      return send(res, 204, '');
    }
    return send(res, 404, { error: 'not found' });
  }

  send(res, 404, '<h1>Not found</h1>');
});

server.listen(PORT, () => console.log(`ShopLite listening on http://localhost:${PORT}`));
```

Create `playwright.config.ts`. It defines three projects: `todo` (public demo, no login), `setup` (logs in once) and `shoplite` (reuses the saved session). `webServer` starts ShopLite for local runs.

```ts
import { defineConfig, devices } from '@playwright/test';

// One place that knows about environments. TEST_ENV picks the ShopLite URL.
const envs: Record<string, string> = {
  local: 'http://localhost:3210',
  staging: 'https://staging.shoplite.example.com',
};
const TEST_ENV = process.env.TEST_ENV ?? 'local';
const shopliteURL = envs[TEST_ENV];
if (!shopliteURL) throw new Error(`Unknown TEST_ENV "${TEST_ENV}". Use one of: ${Object.keys(envs).join(', ')}`);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI, // a stray test.only fails the CI run
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['junit', { outputFile: 'results/junit.xml' }],
  ],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    // Public demo app, no login needed
    {
      name: 'todo',
      testMatch: /todo\..*spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: 'https://demo.playwright.dev' },
    },
    // Logs in once and saves the session to a file
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
      use: { baseURL: shopliteURL },
    },
    // Reuses the saved session; runs only after setup passed
    {
      name: 'shoplite',
      testMatch: /shop\..*spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: shopliteURL, storageState: '.auth/user.json' },
    },
  ],
  webServer: TEST_ENV === 'local'
    ? {
        command: 'node app/server.mjs',
        url: 'http://localhost:3210/api/health',
        reuseExistingServer: !process.env.CI,
      }
    : undefined,
});
```

Final layout after all labs:

```text
shoplite-tests/
  app/server.mjs            local app under test
  playwright.config.ts      projects, reporters, webServer, env selection
  tsconfig.json
  pages/todo-page.ts        page object
  fixtures/test.ts          custom test with fixtures (the framework's public API)
  data/builders.ts          test data builders
  tests/
    todo.spec.ts            UI tests via page-object fixture
    todo.order.spec.ts      isolation drill
    auth.setup.ts           logs in once, saves storageState
    shop.items.spec.ts      API seeding + data-driven tests
```

---

## Lab 1: Page object delivered through a custom fixture

**Goal.** Build a thin page object and expose it as a fixture with `test.extend`, so tests ask for `todoPage` instead of constructing it.

**Setup.** Create `pages/todo-page.ts`:

```ts
import { expect, type Locator, type Page } from '@playwright/test';

// A page object: locators and user-level actions. No assertions about business rules here.
export class TodoPage {
  readonly newTodo: Locator;
  readonly items: Locator;
  readonly counter: Locator;

  constructor(private readonly page: Page) {
    this.newTodo = page.getByPlaceholder('What needs to be done?');
    this.items = page.getByTestId('todo-item');
    this.counter = page.getByTestId('todo-count');
  }

  async goto() {
    await this.page.goto('/todomvc/');
    await expect(this.newTodo).toBeVisible();
  }

  async add(...titles: string[]) {
    for (const title of titles) {
      await this.newTodo.fill(title);
      await this.newTodo.press('Enter');
    }
  }

  async complete(title: string) {
    await this.items.filter({ hasText: title }).getByRole('checkbox').check();
  }

  async filter(name: 'All' | 'Active' | 'Completed') {
    await this.page.getByRole('link', { name }).click();
  }
}
```

Create `data/builders.ts` (used from Lab 4, but the fixture file imports it now):

```ts
// Test data builders: sensible defaults, override only what the test cares about.
export interface NewItem {
  name: string;
  priceCents: number;
}

let counter = 0;

// Unique per worker AND per call, so parallel tests never collide on names
export function uniqueName(prefix: string): string {
  counter += 1;
  const worker = process.env.TEST_WORKER_INDEX ?? '0';
  return `${prefix}-w${worker}-${Date.now().toString(36)}-${counter}`;
}

export function anItem(overrides: Partial<NewItem> = {}): NewItem {
  return { name: uniqueName('item'), priceCents: 1999, ...overrides };
}
```

Create `fixtures/test.ts`. This is the framework's public API: every spec imports `test` and `expect` from here.

```ts
import { test as base, expect } from '@playwright/test';
import { TodoPage } from '../pages/todo-page';
import { anItem, type NewItem } from '../data/builders';

type Item = NewItem & { id: number };

// Test-scoped fixtures: a fresh one for every test
type TestFixtures = {
  todoPage: TodoPage;
  seedItem: (overrides?: Partial<NewItem>) => Promise<Item>;
};

// Worker-scoped fixtures: created once per worker process, shared by its tests
type WorkerFixtures = {
  runId: string;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  runId: [
    async ({}, use, workerInfo) => {
      const id = `run-${workerInfo.workerIndex}-${Date.now().toString(36)}`;
      console.log(`[worker ${workerInfo.workerIndex}] runId setup: ${id}`);
      await use(id);
      console.log(`[worker ${workerInfo.workerIndex}] runId teardown`);
    },
    { scope: 'worker' },
  ],

  todoPage: async ({ page }, use) => {
    const todoPage = new TodoPage(page);
    await todoPage.goto();
    await use(todoPage);
  },

  // Seeds data through the API (fast), then deletes it after the test, even if the test failed
  seedItem: async ({ request }, use) => {
    const created: number[] = [];
    await use(async (overrides = {}) => {
      const res = await request.post('/api/items', { data: anItem(overrides) });
      expect(res.status(), await res.text()).toBe(201);
      const item = (await res.json()) as Item;
      created.push(item.id);
      return item;
    });
    for (const id of created) {
      const res = await request.delete(`/api/items/${id}`);
      expect([204, 404]).toContain(res.status());
    }
  },
});

export { expect };
```

Create `tests/todo.spec.ts`:

```ts
import { test, expect } from '../fixtures/test';

test.describe('todo list', () => {
  test('adds items and shows the counter', { tag: '@smoke' }, async ({ todoPage }) => {
    await todoPage.add('Buy milk', 'Write tests');
    await expect(todoPage.items).toHaveCount(2);
    await expect(todoPage.counter).toHaveText('2 items left');
  });

  test('completed filter shows only done items', async ({ todoPage }) => {
    await todoPage.add('Buy milk', 'Write tests');
    await todoPage.complete('Buy milk');
    await todoPage.filter('Completed');
    await expect(todoPage.items).toHaveText(['Buy milk']);
  });
});
```

**Steps.**
1. Run `npx playwright test --project=todo`.
2. Run `npm run typecheck`. Playwright does not type-check, so this is a separate step.

**Verify.**

```bash
npx playwright test --project=todo
```

```text
Running 2 tests using 2 workers

  ✓  2 [todo] › tests/todo.spec.ts:4:3 › todo list › adds items and shows the counter @smoke (1.9s)
  ✓  1 [todo] › tests/todo.spec.ts:10:3 › todo list › completed filter shows only done items (2.1s)

  2 passed (3.0s)
```

**Break it.** Change the placeholder in the page object to `'What must be done?'` (simulating a UI copy change) and run again. Both tests fail in the fixture's `goto()`, with one cause in one place:

```text
  ✘  1 [todo] › tests/todo.spec.ts:10:3 › todo list › completed filter shows only done items (7.1s)
  ✘  2 [todo] › tests/todo.spec.ts:4:3 › todo list › adds items and shows the counter @smoke (7.1s)
    Error: expect(locator).toBeVisible() failed
    Locator: getByPlaceholder('What must be done?')
    Error: element(s) not found
```

Fix the one line and both pass. That is the value of a page object: a UI change costs one edit, not one per test. Ask yourself: what would a `BasePage` add here? (Usually nothing yet.)

---

## Lab 2: Worker-scoped vs test-scoped fixtures

**Goal.** See when a fixture is created: once per worker process, or once per test.

**Setup.** Add these tests inside the `describe` block in `tests/todo.spec.ts`, after the second test:

```ts
  for (const n of [1, 2, 3]) {
    test(`worker fixture demo ${n}`, async ({ runId }, testInfo) => {
      console.log(`[worker ${testInfo.workerIndex}] ${testInfo.title} uses ${runId}`);
      expect(runId).toMatch(/^run-\d+-/);
    });
  }
```

**Steps.** Run the demo tests with one worker, then with three.

**Verify.**

```bash
npx playwright test --grep "worker fixture" --workers=1
```

```text
[worker 0] runId setup: run-0-mxcywwo4
[worker 0] worker fixture demo 1 uses run-0-mxcywwo4
[worker 0] worker fixture demo 2 uses run-0-mxcywwo4
[worker 0] worker fixture demo 3 uses run-0-mxcywwo4
[worker 0] runId teardown
  3 passed (579ms)
```

```bash
npx playwright test --grep "worker fixture" --workers=3
```

```text
[worker 1] runId setup: run-1-mxcywxme
[worker 0] runId setup: run-0-mxcywxme
[worker 1] worker fixture demo 2 uses run-1-mxcywxme
[worker 0] worker fixture demo 1 uses run-0-mxcywxme
[worker 2] runId setup: run-2-mxcywxmf
[worker 2] worker fixture demo 3 uses run-2-mxcywxmf
[worker 1] runId teardown
[worker 2] runId teardown
[worker 0] runId teardown
  3 passed (534ms)
```

One setup per worker, shared by that worker's tests. This is where you put expensive things that are safe to share: a per-worker test account, a database connection.

**Break it.** In `fixtures/test.ts`, change `{ scope: 'worker' }` to `{ scope: 'test' }` and rerun with `--workers=1`. Setup and teardown now happen around every test:

```text
[worker 0] runId setup: run-0-mxd0xe8v
[worker 0] worker fixture demo 1 uses run-0-mxd0xe8v
[worker 0] runId teardown
[worker 0] runId setup: run-0-mxd0xe97
[worker 0] worker fixture demo 2 uses run-0-mxd0xe97
[worker 0] runId teardown
[worker 0] runId setup: run-0-mxd0xe9g
[worker 0] worker fixture demo 3 uses run-0-mxd0xe9g
[worker 0] runId teardown
  3 passed (602ms)
```

If that fixture created a user account through a slow API, you just multiplied suite time by the test count. Put the scope back to `'worker'`. Discussion: what would go wrong if a worker-scoped account is *modified* by tests (password change, settings)?

---

## Lab 3: Log in once with a setup project and `storageState`

**Goal.** Sign in through the UI once, save cookies to `.auth/user.json`, and start every ShopLite test already signed in.

**Setup.** Create `tests/auth.setup.ts`:

```ts
import { test as setup, expect } from '@playwright/test';

const authFile = '.auth/user.json';

setup('sign in once and save the session', async ({ page }) => {
  // Read from the environment in real projects. These are local test values for the lab app.
  const username = process.env.SHOPLITE_USER ?? 'lab-user';
  const password = process.env.SHOPLITE_PASSWORD ?? 'lab-pass-123';

  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: `Welcome, ${username}` })).toBeVisible();

  await page.context().storageState({ path: authFile });
});
```

The `shoplite` project in the config already has `dependencies: ['setup']` and `storageState: '.auth/user.json'`.

**Steps.**
1. Create a minimal test so the project has something to run, `tests/shop.items.spec.ts` (you will extend it in Lab 4):

```ts
import { test, expect } from '../fixtures/test';

test('API rejects a non-integer price', async ({ request }) => {
  const res = await request.post('/api/items', { data: { name: 'Bad', priceCents: 12.5 } });
  expect(res.status()).toBe(400);
  expect(await res.json()).toEqual({ error: 'name and integer priceCents required' });
});
```

2. Run `npx playwright test --project=shoplite`. Playwright starts ShopLite via `webServer`, runs `setup` first, then the test.
3. Open `.auth/user.json` and look at what was saved.

**Verify.**

```bash
npx playwright test --project=shoplite && cat .auth/user.json
```

```text
  ✓  1 [setup] › tests/auth.setup.ts:5:1 › sign in once and save the session (327ms)
  ✓  2 [shoplite] › tests/shop.items.spec.ts:3:1 › API rejects a non-integer price (27ms)

  2 passed (1.4s)
{
  "cookies": [
    {
      "name": "session",
      "value": "lab-user",
      "domain": "localhost",
      "path": "/",
      "expires": -1,
      "httpOnly": true,
      "secure": false,
      "sameSite": "Lax"
    }
  ],
  "origins": []
}
```

The `request` fixture used the saved cookie too: without it the API would answer 401, not 400.

**Break it.**
1. Delete the file and skip the dependency: `rm .auth/user.json && npx playwright test --project=shoplite --no-deps`. Every test fails with `Error: Error reading storage state from .auth/user.json:`. That is what CI shows when the setup project was filtered out or the file path differs.
2. Simulate an expired session: `printf '{"cookies":[],"origins":[]}' > .auth/user.json` and run with `--no-deps` again. Now the test fails with `Expected: 400` / `Received: 401`: tests run "signed out" and fail far from the real cause.
3. Run normally (`npx playwright test --project=shoplite`) and it recovers, because setup regenerates the file every run. Never commit `.auth/`.

---

## Lab 4: Data builders, API seeding with cleanup, and data-driven tests

**Goal.** Create test data through the API with a builder, clean it up in fixture teardown, and generate one test per data row.

**Setup.** Replace `tests/shop.items.spec.ts` with:

```ts
import { test, expect } from '../fixtures/test';

test('account page lists an item seeded through the API', { tag: '@smoke' }, async ({ page, seedItem }) => {
  const item = await seedItem({ name: 'Blue Mug', priceCents: 1250 });
  await page.goto('/account');
  await expect(page.getByTestId('item').filter({ hasText: item.name })).toHaveText('Blue Mug - $12.50');
});

// Data-driven: one test per row, each with a clear title
const prices = [
  { cents: 1, shown: '$0.01' },
  { cents: 999, shown: '$9.99' },
  { cents: 100000, shown: '$1000.00' },
];

for (const { cents, shown } of prices) {
  test(`price ${cents} cents is shown as ${shown}`, async ({ page, seedItem }) => {
    const item = await seedItem({ priceCents: cents });
    await page.goto('/account');
    await expect(page.getByTestId('item').filter({ hasText: item.name })).toContainText(shown);
  });
}

test('API rejects a non-integer price', async ({ request }) => {
  const res = await request.post('/api/items', { data: { name: 'Bad', priceCents: 12.5 } });
  expect(res.status()).toBe(400);
  expect(await res.json()).toEqual({ error: 'name and integer priceCents required' });
});
```

`seedItem` (already in `fixtures/test.ts`) posts an `anItem(...)` built object, remembers its ID, and deletes it after the test.

**Steps.**
1. Run `npx playwright test --project=shoplite`.
2. Read the test titles in the output: each price row is its own test.

**Verify.**

```bash
npx playwright test --project=shoplite
```

```text
  ✓  1 [setup] › tests/auth.setup.ts:5:1 › sign in once and save the session (521ms)
  ✓  4 [shoplite] › tests/shop.items.spec.ts:24:1 › API rejects a non-integer price (68ms)
  ✓  5 [shoplite] › tests/shop.items.spec.ts:3:1 › account page lists an item seeded through the API @smoke (543ms)
  ✓  6 [shoplite] › tests/shop.items.spec.ts:17:3 › price 1 cents is shown as $0.01 (570ms)
  ✓  2 [shoplite] › tests/shop.items.spec.ts:17:3 › price 999 cents is shown as $9.99 (589ms)
  ✓  3 [shoplite] › tests/shop.items.spec.ts:17:3 › price 100000 cents is shown as $1000.00 (625ms)

  6 passed (3.0s)
```

**Break it.** Make data non-unique and leaky, the two most common data mistakes:
1. In `data/builders.ts`, make `uniqueName` return just `prefix`.
2. In `fixtures/test.ts`, comment out the cleanup loop (`for (const id of created) { ... }`).
3. Run `npx playwright test --project=shoplite --workers=1`.

```text
  ✘  4 [shoplite] › tests/shop.items.spec.ts:17:3 › price 999 cents is shown as $9.99 (190ms)
  ✘  5 [shoplite] › tests/shop.items.spec.ts:17:3 › price 100000 cents is shown as $1000.00 (238ms)
    Error: strict mode violation: getByTestId('item').filter({ hasText: 'item' }) resolved to 2 elements:
    Error: strict mode violation: getByTestId('item').filter({ hasText: 'item' }) resolved to 3 elements:
```

Leftover data from earlier tests now matches the later tests' locators. Restore both changes. With unique names the tests pass even without cleanup, but cleanup is still needed to keep shared environments from filling up; you need both.

---

## Lab 5: Find and fix a hidden test-order dependency

**Goal.** Reproduce "passes alone or in order, fails in parallel", then fix it properly.

**Setup.** Create `tests/todo.order.spec.ts` (bad on purpose):

```ts
import { test, expect } from '@playwright/test';

// BAD on purpose: module-level state shared between tests
let cart: string[] = [];

test('add to cart', async () => {
  cart.push('Blue Mug');
  expect(cart).toHaveLength(1);
});

test('cart has the mug from the previous test', async () => {
  expect(cart).toContain('Blue Mug');
});
```

**Steps.** Run it with one worker, then two, then shuffled.

**Verify.**

```bash
npx playwright test tests/todo.order.spec.ts --workers=1
```

```text
  ✓  1 [todo] › tests/todo.order.spec.ts:6:1 › add to cart (4ms)
  ✓  2 [todo] › tests/todo.order.spec.ts:11:1 › cart has the mug from the previous test (1ms)
  2 passed (710ms)
```

```bash
npx playwright test tests/todo.order.spec.ts --workers=2
```

```text
  ✓  2 [todo] › tests/todo.order.spec.ts:6:1 › add to cart (4ms)
  ✘  1 [todo] › tests/todo.order.spec.ts:11:1 › cart has the mug from the previous test (5ms)
    Expected value: "Blue Mug"
    Received array: []
  1 failed
  1 passed (878ms)
```

With `fullyParallel: true` the two tests run in different worker processes, and each process has its own copy of `cart`. Running the second test alone (`--grep "previous"`) fails the same way, and `--shuffle=1 --workers=1` (random order, reproducible seed) fails too.

**Break it, then fix it.** The file is already broken; now fix it so each test builds the state it needs:

```ts
import { test, expect } from '@playwright/test';

// FIXED: each test builds the state it needs
function newCart(): string[] {
  return [];
}

test('add to cart', async () => {
  const cart = newCart();
  cart.push('Blue Mug');
  expect(cart).toHaveLength(1);
});

test('cart contains an added mug', async () => {
  const cart = newCart();
  cart.push('Blue Mug');
  expect(cart).toContain('Blue Mug');
});
```

`npx playwright test tests/todo.order.spec.ts --workers=2 --shuffle=1` now prints `2 passed`. In a real suite the "cart" is server-side data, and the fix is a fixture that creates it (Lab 4), not `test.describe.configure({ mode: 'serial' })`.

---

## Lab 6: Tags, grep, repeat-each and sharding

**Goal.** Select tests by tag, stress one test to prove it is stable, and split the suite across machines.

**Setup.** No new files. At this point the suite has 13 tests in 4 files.

**Steps and Verify.**

```bash
npx playwright test --list | tail -1
```

```text
Total: 13 tests in 4 files
```

Run only smoke tests. The `setup` project still runs, because `shoplite` depends on it:

```bash
npx playwright test --grep @smoke
```

```text
Running 3 tests using 2 workers
  ✓  1 [setup] › tests/auth.setup.ts:5:1 › sign in once and save the session (308ms)
  ✓  2 [todo] › tests/todo.spec.ts:4:3 › todo list › adds items and shows the counter @smoke (2.7s)
  ✓  3 [shoplite] › tests/shop.items.spec.ts:3:1 › account page lists an item seeded through the API @smoke (223ms)
  3 passed (4.0s)
```

Run everything except smoke in one project: `npx playwright test --grep-invert @smoke --project=todo` prints `Running 6 tests using 5 workers` and `6 passed`.

Prove a test is stable before trusting it:

```bash
npx playwright test --grep "adds items" --repeat-each=5
```

```text
Running 5 tests using 5 workers
  5 passed (3.6s)
```

Split across two CI machines (run each command on a different machine; here, one after the other):

```bash
npx playwright test --shard=1/2
npx playwright test --shard=2/2
```

```text
Running 6 tests using 5 workers, shard 1 of 2
  6 passed (8.3s)
Running 7 tests using 5 workers, shard 2 of 2
  7 passed (2.1s)
```

With `--workers=1` you can see the split: shard 1 got the two order tests and four todo tests; shard 2 got the last todo test, `setup` and all five ShopLite tests. `setup` runs only in shards that contain tests depending on it.

**Break it.** Shards are split by test count, not duration. Shard 1 took longer here because it got the browser-heavy todo tests. Add `await page.waitForTimeout(5000)` to one todo test and rerun both shards: only the shard that contains it gets slower. That is why slow outliers matter more once you shard. Remove the wait afterwards. For real CI, add `['blob']` to the reporters in each shard and combine them with `npx playwright merge-reports --reporter html ./all-blob-reports`.

---

## Lab 7: Reporting artifacts: screenshots, video, traces, JUnit

**Goal.** See exactly which artifacts each setting produces, and why "the trace is missing" happens.

**Setup.** Create `tests/todo.fail.spec.ts`:

```ts
import { test, expect } from '../fixtures/test';

test('deliberately fails to show artifacts', async ({ todoPage }) => {
  await todoPage.add('Buy milk');
  await expect(todoPage.counter).toHaveText('5 items left', { timeout: 2000 });
});
```

**Steps.**
1. Run it with no retries and list the files produced.
2. Run it with one retry and list again.

**Verify.**

```bash
npx playwright test tests/todo.fail.spec.ts --retries=0; find test-results -type f | sort
```

```text
    attachment #1: screenshot (image/png) ──────────────────────────────────────────────────────────
    test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/test-failed-1.png
    attachment #2: video (video/webm) ──────────────────────────────────────────────────────────────
    test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/video.webm
    Error Context: test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/error-context.md
  1 failed
test-results/.last-run.json
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/error-context.md
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/test-failed-1.png
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/video.webm
```

No `trace.zip`: the config says `trace: 'on-first-retry'` and there was no retry.

```bash
npx playwright test tests/todo.fail.spec.ts --retries=1; find test-results -type f | sort
```

```text
test-results/.last-run.json
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo-retry1/error-context.md
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo-retry1/test-failed-1.png
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo-retry1/trace.zip
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo-retry1/video.webm
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/error-context.md
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/test-failed-1.png
test-results/todo.fail-deliberately-fails-to-show-artifacts-todo/video.webm
```

The retry folder has the trace. Open it with `npx playwright show-trace test-results/todo.fail-deliberately-fails-to-show-artifacts-todo-retry1/trace.zip`, or open the HTML report with `npm run report`. The JUnit file for CI is in `results/junit.xml`; check it with `head -3 results/junit.xml`.

**Break it.** Notice that the first run's files vanished when you ran the second time: `test-results/` is emptied at the start of every run. In CI that means artifacts must be uploaded *after* the test step, from the same job, with an "always run" condition so failures still upload. Delete `tests/todo.fail.spec.ts` when done.

---

## Lab 8: Per-environment config, fail-fast validation and the type-check gate

**Goal.** Select the environment with one variable, fail in the first second on a bad value, and add the type-check gate that Playwright does not run for you.

**Setup.** Nothing new: `playwright.config.ts` already maps `TEST_ENV` to a URL, and `package.json` has `typecheck` and `test:smoke` scripts.

**Steps.**
1. Run smoke tests locally (default `TEST_ENV=local`): `npm run test:smoke`.
2. Try an unknown environment: `TEST_ENV=qa npm run test:smoke`.
3. Add a file with a type error, `tests/todo.typo.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

const m: number = 'five';
test('type error but runs', async () => {
  expect(m).toBe('five');
});
```

4. Run it with Playwright, then run the type check.

**Verify.**

```bash
TEST_ENV=qa npm run test:smoke
```

```text
Error: Unknown TEST_ENV "qa". Use one of: local, staging
```

```bash
npx playwright test tests/todo.typo.spec.ts | tail -1
npm run typecheck
```

```text
  1 passed (1.1s)
tests/todo.typo.spec.ts(3,7): error TS2322: Type 'string' is not assignable to type 'number'.
```

Playwright ran and passed a test that does not compile. Only `tsc` caught it. In CI, run `npm run typecheck` before the tests. Delete the typo file afterwards.

**Break it.** Point the suite at an environment that is not reachable from your machine: `TEST_ENV=staging npx playwright test --project=shoplite`. Because login lives in the `setup` project, you get one clear failure and the dependent tests are not run at all:

```text
  ✘  1 [setup] › tests/auth.setup.ts:5:1 › sign in once and save the session (482ms)
    Error: page.goto: net::ERR_NAME_NOT_RESOLVED at https://staging.shoplite.example.com/login
  1 failed
  5 did not run
```

Compare that with logging in inside every test: five identical failures and a noisy report. Then search for URLs that bypass the config with `grep -rn "http" tests/`; a hard-coded URL in a test silently ignores `TEST_ENV`. Discussion for `[4-5]`: where would staging credentials come from (CI secret store, injected as `SHOPLITE_PASSWORD`), and who may view HTML reports and traces from authenticated runs?

---

## Where to go next

- Why each piece is designed this way: [concepts.md](./concepts.md)
- When the framework misbehaves: [troubleshooting.md](./troubleshooting.md)
- The TypeScript underneath: [03 programming for QA labs](../03-programming-for-qa/labs.md)
- A fuller reference project: [examples/playwright-ts](../examples/playwright-ts/)
