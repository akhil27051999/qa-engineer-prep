# Web UI automation: labs

> Ten hands-on drills with Playwright + TypeScript against public practice sites and pages served by the test itself. Labs 1-2 and 4 are `[0-2]`, 3 and 5-7 are `[2-4]`, 8-10 are `[4-5]`.

Every lab below was run on 2026-12-07 with Playwright 1.65.2, Node 26.7.0 on macOS. The "Verify" outputs are copied from those runs; timings will differ on your machine.

Labs 3, 5 and 10 serve their own page with `page.route`, so they do not depend on, or write to, a shared public site. Nothing in these labs uploads files to a public server.

## One-time setup (all labs)

```bash
mkdir pw-labs && cd pw-labs
npm init -y
npm install -D @playwright/test@1.65.2 typescript
npx playwright install chromium
mkdir -p tests
```

Create `playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testIgnore: ['auth/**', 'cross/**'], // Labs 6 and 9 use their own config files
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
```

Check it works:

```bash
npx playwright --version
```

Expected: `Version 1.65.2`.

---

## Lab 1 `[0-2]` Locators: role, test id, filter, chaining, strictness

**Goal**
Find elements the way a user does, narrow a list with `filter`, and see what a strict mode violation looks like.

**Setup**
One-time setup above. Target: `https://demo.playwright.dev/todomvc` (its items carry `data-testid="todo-item"`).

**Steps**
1. Create `tests/lab1-locators.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('https://demo.playwright.dev/todomvc');
  const newTodo = page.getByPlaceholder('What needs to be done?');
  for (const title of ['buy milk', 'write tests', 'buy bread']) {
    await newTodo.fill(title);
    await newTodo.press('Enter');
  }
});

test('role, test id, filter and chaining', async ({ page }) => {
  const items = page.getByTestId('todo-item');
  await expect(items).toHaveCount(3);

  // filter narrows a list; chaining scopes the next locator inside it
  const bread = items.filter({ hasText: 'buy bread' });
  await bread.getByRole('checkbox', { name: 'Toggle Todo' }).check();

  await expect(bread).toHaveClass(/completed/);
  await expect(items.filter({ hasNotText: 'buy bread' })).toHaveCount(2);
  await expect(page.getByTestId('todo-count')).toHaveText('2 items left');
});
```

2. Run it: `npx playwright test tests/lab1-locators.spec.ts`

**Verify**

```text
$ npx playwright test tests/lab1-locators.spec.ts
  ✓  1 [chromium] › tests/lab1-locators.spec.ts:12:1 › role, test id, filter and chaining (2.0s)
  1 passed (2.6s)
```

**Break it**
1. Replace the `bread.getByRole(...)` line with `await items.getByRole('checkbox', { name: 'Toggle Todo' }).check();` and run again. You get:

```text
Error: locator.check: Error: strict mode violation: getByTestId('todo-item').getByRole('checkbox', { name: 'Toggle Todo' }) resolved to 3 elements:
    1) <input class="toggle" type="checkbox" aria-label="Toggle Todo"/> aka getByRole('listitem').filter({ hasText: 'buy milk' }).getByLabel('Toggle Todo')
```

Playwright refused to guess, and suggested unique locators. Put the original line back.

2. A subtler one: replace `hasNotText: 'buy bread'` with `hasNot: page.locator('.completed')`. It fails with `Expected: 2, Received: 3`, because `has` / `hasNot` look at **descendants**, and the `completed` class is on the item itself, not inside it.

---

## Lab 2 `[0-2]` Auto-waiting and web-first assertions

**Goal**
See a web-first assertion wait for content that appears after a delay, and see a sleep-based check fail on the same page.

**Setup**
One-time setup. Target: `https://the-internet.herokuapp.com/dynamic_loading/2` (the "Hello World!" heading is added a few seconds after clicking Start).

**Steps**
1. Create `tests/lab2-waiting.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('waits for content that appears after a delay', async ({ page }) => {
  await page.goto('https://the-internet.herokuapp.com/dynamic_loading/2');
  await page.getByRole('button', { name: 'Start' }).click();

  // Web-first assertion: retries until the text shows up or the timeout (5 s default) runs out.
  await expect(page.getByRole('heading', { name: 'Hello World!' })).toBeVisible({ timeout: 10_000 });
});
```

2. Run it: `npx playwright test tests/lab2-waiting.spec.ts`

**Verify**

```text
$ npx playwright test tests/lab2-waiting.spec.ts
  1 passed
```

The test takes several seconds: that is the page's own delay, and the assertion continues the moment the heading appears.

**Break it**
Replace the `expect(...)` line with a sleep and a one-shot read:

```ts
  await page.waitForTimeout(1000);
  expect(await page.getByRole('heading', { name: 'Hello World!' }).isVisible()).toBe(true);
```

Run it:

```text
Error: expect(received).toBe(expected) // Object.is equality
Expected: true
Received: false
```

`isVisible()` does not wait. Raising the sleep to 10 s would "fix" it and make the test 10 s slow forever. Put the web-first assertion back.

---

## Lab 3 `[2-4]` Network: observe, mock, patch, fail

**Goal**
Use `waitForResponse`, `route.fulfill`, `route.fetch` and an error status on a page that calls a real JSON API.

**Setup**
One-time setup. The test serves a tiny HTML page itself at `http://shoplite.test/` (the `.test` name never resolves, `page.route` answers it), and that page fetches `https://jsonplaceholder.typicode.com/todos/1`.

**Steps**
1. Create `tests/lab3-network.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

// A one-file "ShopLite" page served by page.route. It loads a real JSON API.
const APP = 'http://shoplite.test/';
const HTML = `<!doctype html><html><body>
  <h1 id="title">loading</h1>
  <script>
    fetch('https://jsonplaceholder.typicode.com/todos/1')
      .then((r) => r.ok ? r.json() : Promise.reject(r.status))
      .then((todo) => { document.getElementById('title').textContent = todo.title; })
      .catch((e) => { document.getElementById('title').textContent = 'error ' + e; });
  </script>
</body></html>`;

test.beforeEach(async ({ page }) => {
  await page.route(APP, (route) => route.fulfill({ contentType: 'text/html', body: HTML }));
});

test('real response, observed with waitForResponse', async ({ page }) => {
  const responsePromise = page.waitForResponse('**/todos/1');
  await page.goto(APP);
  const response = await responsePromise;

  expect(response.status()).toBe(200);
  await expect(page.locator('#title')).toHaveText('delectus aut autem');
});

test('mocked response with route.fulfill', async ({ page }) => {
  await page.route('**/todos/1', (route) => route.fulfill({ json: { id: 1, title: 'mocked title' } }));
  await page.goto(APP);
  await expect(page.locator('#title')).toHaveText('mocked title');
});

test('patched response with route.fetch', async ({ page }) => {
  await page.route('**/todos/1', async (route) => {
    const response = await route.fetch();          // real request
    const json = await response.json();
    json.title = json.title.toUpperCase();         // change one field
    await route.fulfill({ response, json });
  });
  await page.goto(APP);
  await expect(page.locator('#title')).toHaveText('DELECTUS AUT AUTEM');
});

test('server error with status 503', async ({ page }) => {
  await page.route('**/todos/1', (route) => route.fulfill({ status: 503, body: 'down' }));
  await page.goto(APP);
  await expect(page.locator('#title')).toHaveText('error 503');
});
```

2. Run it: `npx playwright test tests/lab3-network.spec.ts`

**Verify**

```text
$ npx playwright test tests/lab3-network.spec.ts
  4 passed
```

**Break it**
In the "mocked response" test, swap the two lines so `page.goto(APP)` runs **before** `page.route('**/todos/1', ...)`. Run it:

```text
Expected: "mocked title"
Received: "delectus aut autem"
```

The real request went out during page load, before the route existed. Routes must be registered before the navigation that triggers the request.

---

## Lab 4 `[0-2]` Frames, dialogs and popups

**Goal**
Reach into nested frames, answer JavaScript dialogs, and handle a new window.

**Setup**
One-time setup. Target pages on `https://the-internet.herokuapp.com`: `/nested_frames`, `/javascript_alerts`, `/windows`.

**Steps**
1. Create `tests/lab4-frames-dialogs-popups.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

const BASE = 'https://the-internet.herokuapp.com';

test('nested frames', async ({ page }) => {
  await page.goto(`${BASE}/nested_frames`);
  const middle = page.frameLocator('frame[name="frame-top"]').frameLocator('frame[name="frame-middle"]');
  await expect(middle.locator('body')).toHaveText('MIDDLE');
});

test('confirm dialog: accept', async ({ page }) => {
  await page.goto(`${BASE}/javascript_alerts`);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Click for JS Confirm' }).click();
  await expect(page.locator('#result')).toHaveText('You clicked: Ok');
});

test('prompt dialog: type an answer', async ({ page }) => {
  await page.goto(`${BASE}/javascript_alerts`);
  page.once('dialog', async (dialog) => {
    expect(dialog.type()).toBe('prompt');
    await dialog.accept('hello');
  });
  await page.getByRole('button', { name: 'Click for JS Prompt' }).click();
  await expect(page.locator('#result')).toHaveText('You entered: hello');
});

test('popup window', async ({ page }) => {
  await page.goto(`${BASE}/windows`);
  const popupPromise = page.waitForEvent('popup');      // start waiting before the click
  await page.getByRole('link', { name: 'Click Here' }).click();
  const popup = await popupPromise;

  await expect(popup.getByRole('heading')).toHaveText('New Window');
  await expect(page.getByRole('heading')).toHaveText('Opening a new window');
});
```

2. Run it: `npx playwright test tests/lab4-frames-dialogs-popups.spec.ts`

**Verify**

```text
$ npx playwright test tests/lab4-frames-dialogs-popups.spec.ts
  4 passed
```

**Break it**
In the prompt test, delete the whole `page.once('dialog', ...)` block. Run it:

```text
Error: expect(locator).toHaveText(expected) failed
Expected: "You entered: hello"
Received: "You entered: null"
```

With no handler, Playwright dismisses dialogs automatically, so the prompt returned `null`. A test that only checked "a result appeared" would have passed.

---

## Lab 5 `[2-4]` Upload and download

**Goal**
Upload a file built in memory and check a downloaded file's content, not just its name.

**Setup**
One-time setup. The test serves its own page with a file input and an "Export CSV"-style button that builds the file in the browser. (In Playwright 1.65, a download whose response came from `route.fulfill` was canceled in Chromium in testing for this lab, so the page builds the file as a Blob instead.)

**Steps**
1. Create `tests/lab5-files.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import fs from 'node:fs';

// Served by page.route so nothing is uploaded to, or downloaded from, a shared public site.
const APP = 'http://files.shoplite.test/';
const HTML = `<!doctype html><html><body>
  <label>Receipt <input type="file" id="receipt"></label>
  <p id="picked">none</p>
  <button id="export">Download report</button>
  <script>
    document.getElementById('receipt').addEventListener('change', (e) => {
      const f = e.target.files[0];
      document.getElementById('picked').textContent = f.name + ' (' + f.size + ' bytes)';
    });
    // The file is built in the browser as a Blob, like many "Export CSV" buttons.
    document.getElementById('export').addEventListener('click', () => {
      const blob = new Blob(['id,total\\n1,29.99\\n2,9.99\\n'], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'report.csv';
      a.click();
    });
  </script>
</body></html>`;

test.beforeEach(async ({ page }) => {
  await page.route(APP, (route) => route.fulfill({ contentType: 'text/html', body: HTML }));
  await page.goto(APP);
});

test('upload a file built in memory', async ({ page }) => {
  await page.getByLabel('Receipt').setInputFiles({
    name: 'receipt.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('order 1001'),
  });
  await expect(page.locator('#picked')).toHaveText('receipt.txt (10 bytes)');
});

test('download a file and check its content', async ({ page }, testInfo) => {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download report' }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe('report.csv');
  const target = testInfo.outputPath('report.csv');
  await download.saveAs(target);
  expect(fs.readFileSync(target, 'utf8').trim().split('\n')).toHaveLength(3);
});
```

2. Run it: `npx playwright test tests/lab5-files.spec.ts`

**Verify**

```text
$ npx playwright test tests/lab5-files.spec.ts
  ✓  1 [chromium] › tests/lab5-files.spec.ts:31:1 › upload a file built in memory (175ms)
  ✓  2 [chromium] › tests/lab5-files.spec.ts:40:1 › download a file and check its content (149ms)
  2 passed (922ms)
```

Then `ls test-results/*/report.csv` shows the saved file.

**Break it**
Change `page.getByLabel('Receipt')` to `page.locator('#picked')` in the upload test:

```text
Error: locator.setInputFiles: Error: Node is not an HTMLInputElement
```

`setInputFiles` needs the `<input type="file">` itself. For a styled button that opens the OS picker, use `page.waitForEvent('filechooser')` instead.

---

## Lab 6 `[2-4]` Log in once with storage state

**Goal**
Build a setup project that logs in once, reuse the session in other tests, and see what an expired session does to a weak test.

**Setup**
One-time setup. Target: `https://www.saucedemo.com` with its public practice user. This lab uses its own config file so the setup project does not affect other labs.

**Steps**
1. Create `playwright.auth.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/auth',
  reporter: 'list',
  use: { baseURL: 'https://www.saucedemo.com', testIdAttribute: 'data-test' },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'logged-in',
      testMatch: /.*\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: '.auth/user.json' },
    },
  ],
});
```

2. Create `tests/auth/login.setup.ts`:

```ts
import { test as setup, expect } from '@playwright/test';

setup('log in and save state', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder('Username').fill('standard_user');
  await page.getByPlaceholder('Password').fill('secret_sauce');
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page.getByTestId('title')).toHaveText('Products');
  await page.context().storageState({ path: '.auth/user.json' });
});
```

3. Create `tests/auth/inventory.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('starts logged in, no login form', async ({ page }) => {
  await page.goto('/inventory.html');
  await expect(page.getByTestId('title')).toHaveText('Products');
});

test('each test still gets its own context', async ({ page }) => {
  await page.goto('/inventory.html');
  await expect(page.getByTestId('shopping-cart-badge')).toBeHidden();   // no cart left over from other tests
});
```

4. Run: `npx playwright test --config playwright.auth.config.ts`
5. Add `.auth/` to `.gitignore`. The file holds a live session.

**Verify**

```text
$ npx playwright test --config playwright.auth.config.ts
  ✓  1 [setup] › tests/auth/login.setup.ts:3:1 › log in and save state (1.9s)
  ✓  2 [logged-in] › tests/auth/inventory.spec.ts:3:1 › starts logged in, no login form (1.6s)
  ✓  3 [logged-in] › tests/auth/inventory.spec.ts:8:1 › each test still gets its own context (1.5s)
  3 passed (6.2s)
```

Check the cookie lifetime: `node -e "const s=require('./.auth/user.json'); for (const c of s.cookies) console.log(c.name, new Date(c.expires*1000).toISOString())"`. In this run the `session-username` cookie expired about 10 minutes after login.

**Break it**
Expire the saved cookie, then run only the logged-in project without its setup dependency:

```bash
node -e "const f='.auth/user.json';const d=require('./'+f);d.cookies.forEach(c=>c.expires=1000);require('fs').writeFileSync(f,JSON.stringify(d,null,2))"
npx playwright test --config playwright.auth.config.ts --project=logged-in --no-deps
```

```text
Error: expect(locator).toHaveText(expected) failed
Expected: "Products"
Error: element(s) not found
  1 failed
  1 passed
```

Look at which test **passed**: "each test still gets its own context" only checks that the cart badge is hidden, and a hidden badge is also true on the login page. Fix it by adding `await expect(page.getByTestId('title')).toHaveText('Products')` first. A negative assertion needs a positive one that proves you are on the right page.

---

## Lab 7 `[2-4]` Trace viewer, UI mode and codegen

**Goal**
Debug a failure from its trace instead of re-running it with `console.log`, and know the three interactive tools.

**Setup**
Lab 1 done. A desktop session (the viewer, UI mode and codegen open windows).

**Steps**
1. Break Lab 1 on purpose: change `'2 items left'` to `'3 items left'`.
2. Run with tracing on: `npx playwright test tests/lab1-locators.spec.ts --trace on`
3. Open the trace: `npx playwright show-trace test-results/lab1-locators-role-test-id-filter-and-chaining-chromium/trace.zip`. Click the failing `expect` step, then the "Before" / "After" DOM snapshots, the Network tab and the Console tab.
4. Put `'2 items left'` back.
5. Try UI mode: `npx playwright test --ui`. Run Lab 1 from the sidebar, turn on watch mode (eye icon), edit the file and watch it re-run.
6. Try codegen: `npx playwright codegen https://demo.playwright.dev/todomvc`. Add a todo and tick it. Compare the generated locators with the ones in Lab 1.

**Verify**

```text
$ npx playwright test tests/lab1-locators.spec.ts --trace on
    Expected: "3 items left"
    Received: "2 items left"
    test-results/lab1-locators-role-test-id-filter-and-chaining-chromium/trace.zip
```

Then `ls test-results/*/trace.zip` lists the trace file. Steps 3, 5 and 6 open GUI windows; they were not part of the automated run.

**Break it**
Run the same failing test with `--trace off`. The failure message is the same, but there is no `trace.zip`: on CI, that is the difference between reading what happened and guessing. Set `trace: 'on-first-retry'` in the config so CI failures always come with one.

---

## Lab 8 `[4-5]` Visual comparison and its limits

**Goal**
Create screenshot baselines, catch a visual change, and see how a tolerance can hide a real change.

**Setup**
One-time setup. Target: `https://www.saucedemo.com` login page.

**Steps**
1. Create `tests/lab8-visual.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('login page looks the same as the baseline', async ({ page }) => {
  await page.goto('https://www.saucedemo.com');
  await expect(page).toHaveScreenshot('login-page.png', {
    fullPage: true,
    maxDiffPixelRatio: 0.01,                                 // tolerate 1% of pixels differing
  });
});

test('a component, with a dynamic part masked', async ({ page }) => {
  await page.goto('https://www.saucedemo.com');
  const form = page.locator('form');
  await expect(form).toHaveScreenshot('login-form.png', {
    mask: [page.getByPlaceholder('Username')],               // pretend this field is dynamic
  });
});
```

2. First run (no baselines yet): `npx playwright test tests/lab8-visual.spec.ts`
3. Second run: `npx playwright test tests/lab8-visual.spec.ts`
4. Look at the baseline names: `ls tests/lab8-visual.spec.ts-snapshots/`

**Verify**
First run fails and writes baselines:

```text
Error: A snapshot doesn't exist at .../tests/lab8-visual.spec.ts-snapshots/login-page-chromium-darwin.png, writing actual.
  2 failed
```

Second run: `2 passed`. The file names include the project and the OS (`-chromium-darwin.png` on macOS, `-chromium-linux.png` on Linux CI).

**Break it**
1. In the first test, after `goto`, add `await page.addStyleTag({ content: 'input { border-radius: 0 !important; }' });`. Run: it still **passes**. The change is real but smaller than `maxDiffPixelRatio: 0.01`.
2. Change the style to `'#login-button { background: red !important; }'`. Run:

```text
Error: expect(page).toHaveScreenshot(expected) failed
  11428 pixels (ratio 0.02 of all image pixels) are different.
Expected: tests/lab8-visual.spec.ts-snapshots/login-page-chromium-darwin.png
Received: test-results/.../login-page-actual.png
Diff:     test-results/.../login-page-diff.png
```

Open the `-diff.png`. Then remove the style line. Lesson: tolerances trade false alarms for missed changes; pick them per screenshot, not globally.

---

## Lab 9 `[4-5]` Cross-browser projects, mobile emulation, shadow DOM, multi-user isolation

**Goal**
Run one spec on desktop Chromium, desktop WebKit and an emulated Pixel 7; pierce shadow DOM; drive two users in one test.

**Setup**
One-time setup, plus `npx playwright install webkit`. Targets: `https://the-internet.herokuapp.com/shadowdom` and `https://www.saucedemo.com`.

**Steps**
1. Create `playwright.cross.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/cross',
  reporter: 'list',
  fullyParallel: true,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
  ],
});
```

2. Create `tests/cross/shadow-and-isolation.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('locators pierce open shadow DOM, document.querySelector does not', async ({ page }) => {
  await page.goto('https://the-internet.herokuapp.com/shadowdom');

  // The <p> lives inside each <my-paragraph>'s shadow root.
  const shadowP = page.locator('my-paragraph p').first();
  await expect(shadowP).toHaveCSS('background-color', 'rgb(102, 102, 102)');

  const viaDom = await page.evaluate(() => document.querySelector('my-paragraph p'));
  expect(viaDom).toBeNull();
});

test('two users in one test, two isolated contexts', async ({ browser }) => {
  const login = async (user: string) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('https://www.saucedemo.com');
    await page.getByPlaceholder('Username').fill(user);
    await page.getByPlaceholder('Password').fill('secret_sauce');
    await page.getByRole('button', { name: 'Login' }).click();
    return { context, page };
  };

  const alice = await login('standard_user');
  const bob = await login('visual_user');

  await alice.page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();

  await expect(alice.page.locator('[data-test="shopping-cart-badge"]')).toHaveText('1');
  await expect(bob.page.locator('[data-test="shopping-cart-badge"]')).toBeHidden();
  await expect(bob.page.locator('[data-test="title"]')).toHaveText('Products');  // prove Bob is really logged in

  await alice.context.close();
  await bob.context.close();
});

test('project settings reach the page', async ({ page, isMobile, browserName }) => {
  await page.goto('https://www.saucedemo.com');
  const width = await page.evaluate(() => window.innerWidth);
  console.log(`${test.info().project.name}: browser=${browserName} isMobile=${isMobile} innerWidth=${width}`);
  expect(width).toBe(isMobile ? 412 : 1280);
});
```

3. Run: `npx playwright test --config playwright.cross.config.ts`

**Verify**

```text
$ npx playwright test --config playwright.cross.config.ts
chromium: browser=chromium isMobile=false innerWidth=1280
webkit: browser=webkit isMobile=false innerWidth=1280
mobile-chrome: browser=chromium isMobile=true innerWidth=412
  9 passed (7.5s)
```

Note that `mobile-chrome` is still the Chromium engine with a phone-sized viewport and touch enabled, not a real Android browser.

**Break it**
Make both users share one context: create `const shared = await browser.newContext();` once, and in `login` use `shared.newPage()` instead of a new context each time. Reload Bob's page before the badge check (`await bob.page.reload();`). Run on chromium:

```text
Error: expect(locator).toBeHidden() failed
Expected: hidden
Received: visible
```

Same context means same cookies and local storage, so Alice's cart shows up for Bob. That is exactly the leak that breaks parallel suites when tests share a page.

---

## Lab 10 `[4-5]` Hunt a flaky test

**Goal**
Prove a test is flaky with `--repeat-each`, fix it with a web-first assertion, and tell "flaky" apart from "too slow".

**Setup**
One-time setup. The test serves a page that renders three results after a random 0-400 ms delay.

**Steps**
1. Create `tests/lab10-flaky.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

// A page that renders its results after a random 0-400 ms delay, like a slow API.
const APP = 'http://search.shoplite.test/';
const HTML = `<!doctype html><html><body>
  <ul id="results"></ul>
  <script>
    setTimeout(() => {
      for (const name of ['Backpack', 'Bike Light', 'Onesie']) {
        const li = document.createElement('li');
        li.textContent = name;
        document.getElementById('results').append(li);
      }
    }, Math.random() * 400);
  </script>
</body></html>`;

test.beforeEach(async ({ page }) => {
  await page.route(APP, (route) => route.fulfill({ contentType: 'text/html', body: HTML }));
  await page.goto(APP);
});

test('FLAKY: sleep, then a one-shot count', async ({ page }) => {
  await page.waitForTimeout(200);
  expect(await page.getByRole('listitem').count()).toBe(3);
});

test('STABLE: web-first assertion', async ({ page }) => {
  await expect(page.getByRole('listitem')).toHaveCount(3);
});
```

2. Run both tests 20 times on 4 workers:
   `npx playwright test tests/lab10-flaky.spec.ts --repeat-each=20 --workers=4 --reporter=dot`
3. Run only the stable one:
   `npx playwright test tests/lab10-flaky.spec.ts --repeat-each=20 --workers=4 --reporter=dot --grep STABLE`
4. Optional: add `--retries=2` to step 2 and open the HTML report (`npx playwright show-report`). Tests that failed then passed on retry are marked **flaky**, not passed.

**Verify**
Step 2 (the failure count changes every run, because the delay is random):

```text
  8 failed
    [chromium] › tests/lab10-flaky.spec.ts:23:1 › FLAKY: sleep, then a one-shot count
  32 passed (8.6s)
```

Step 3:

```text
  20 passed (5.4s)
```

**Break it**
Change `Math.random() * 400` to `6000` (a fixed 6-second delay) and run the stable test once: `npx playwright test tests/lab10-flaky.spec.ts --grep STABLE`

```text
Error: expect(locator).toHaveCount(expected) failed
Expected: 3
Received: 0
Timeout:  5000ms
```

That is not flakiness, it fails every time: the page is slower than the 5 s `expect` timeout. The right response is to ask why the page takes 6 s (often a real performance bug), and only then raise the timeout for that one assertion (`toHaveCount(3, { timeout: 10_000 })`). Put `Math.random() * 400` back.
