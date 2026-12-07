# Manual and exploratory testing: labs

> Eight drills on public practice sites: an exploratory session with a charter, a bug report with a failing repro, DevTools network, storage, throttling and offline drills, an intermittent behaviour, a cross-browser run and an i18n check. Targets `[0-2]` and `[2-4]`.

Each lab starts with something you do by hand in the browser (the real skill), then a short Playwright script that proves what you found. Practice sites: [saucedemo](https://www.saucedemo.com), [the-internet](https://the-internet.herokuapp.com) and [TodoMVC](https://demo.playwright.dev/todomvc). saucedemo's test accounts and the shared password `secret_sauce` are printed on its own login page.

Checked with Node 26 and `@playwright/test` 1.65 (Chromium) on 2026-12-07. Practice sites can change their behaviour; if an expected output no longer matches, that is itself a finding worth writing up. Firefox and WebKit runs in Lab 7 need extra browser downloads.

## One-time setup

```bash
mkdir explore-lab && cd explore-lab
npm init -y
npm i -D @playwright/test
npx playwright install chromium
mkdir tests
```

Run every command from the `explore-lab` folder. Labs 1–6 and 8 need no config file: Playwright runs headless Chromium by default. Add `--headed` to any command to watch the browser.

**Session sheet template** (copy into a text file for Labs 1 and 4):

```
CHARTER:
TESTER:                     START:            DURATION:
TEST NOTES (what I tried, in order):
BUGS (title + one line each):
ISSUES / QUESTIONS:
DATA AND TOOLS USED:
TIME SPLIT (test / bug investigation / setup, rough %):
```

---

## Lab 1: Exploratory session on the saucedemo cart

**Goal.** Run one time-boxed exploratory session with a charter and a session sheet, then turn the most interesting finding into a script that demonstrates it.

**Setup.** Chrome or any Chromium browser with DevTools. The session sheet template above.

**Steps.**

1. Write the charter on your sheet: *Explore the saucedemo cart and logout with two different accounts in the same browser to discover how cart state is stored and whether it leaks between users.*
2. Set a 45-minute timer. Log in as `standard_user`. Open DevTools → Application → Local storage and Cookies for `https://www.saucedemo.com`.
3. Add and remove items. Watch which storage keys change. Note them.
4. Log out (menu → Logout). Check storage again. Log in as `visual_user`. Look at the cart badge.
5. Use SFDPOT as prompts: *Data* (what is stored?), *Operations* (two people sharing a computer), *Time* (does the session cookie expire?). Note each idea you try.
6. Stop at the timer. Fill in bugs, issues and the time split. Debrief with yourself or a peer using PROOF: past, results, obstacles, outlook, feelings.
7. Create `tests/cart-session.spec.ts` to demonstrate the main finding:

```ts
import { test, expect, type Page } from '@playwright/test';

async function login(page: Page, user: string) {
  await page.goto('https://www.saucedemo.com/');
  await page.locator('[data-test="username"]').fill(user);
  await page.locator('[data-test="password"]').fill('secret_sauce');
  await page.locator('[data-test="login-button"]').click();
  await expect(page).toHaveURL(/inventory\.html/);
}

test('cart contents after logout and a different login', async ({ page }) => {
  await login(page, 'standard_user');
  await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
  await page.getByRole('button', { name: 'Open Menu' }).click();
  await page.locator('[data-test="logout-sidebar-link"]').click();
  await expect(page.locator('[data-test="login-button"]')).toBeVisible();

  const stored = await page.evaluate(() => localStorage.getItem('cart-contents'));
  console.log(`cart-contents after logout: ${stored}`);

  await login(page, 'visual_user');
  const badge = page.locator('[data-test="shopping-cart-badge"]');
  await expect(badge).toBeVisible();
  console.log(`cart badge for the next user: ${await badge.textContent()}`);
});
```

**Verify.**

```bash
npx playwright test tests/cart-session.spec.ts
```

Expected:

```
cart-contents after logout: [4]
cart badge for the next user: 1
  ✓  1 tests/cart-session.spec.ts:11:1 › cart contents after logout and a different login
  1 passed
```

The cart is stored per browser in local storage, not per user, and survives logout. Whether that is a bug is a product decision (oracles: comparable products, users' desires, privacy on shared devices). Write it up as a question for the product owner, not as a defect claim.

**Break it.** Show the finding depends on browser storage. Add this line just before `await login(page, 'visual_user');`:

```ts
  await page.evaluate(() => localStorage.removeItem('cart-contents'));
```

Run again. Expected: the test fails at `expect(badge).toBeVisible()` because the next user's cart is now empty. Remove the line afterwards.

---

## Lab 2: A bug report with a failing reproduction

**Goal.** Write a complete bug report for a real defect, and back it with a script that passes for a good account and fails for the affected one, which is the isolation evidence developers need.

**Setup.** Nothing new.

**Steps.**

1. Manually: log in as `problem_user`, add the backpack, open the cart, click Checkout. Type `Ana` in First Name and `Diaz` in Last Name. Watch both fields.
2. Repeat with `standard_user`. Note the difference.
3. Write the bug report using the anatomy in [concepts section 4](concepts.md#4-bug-reports-that-get-fixed): title, environment (including the account), preconditions, numbered steps, expected, actual, frequency (try 5 times), severity with a reason, evidence, isolation notes.
4. Create `tests/checkout-names.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

for (const user of ['standard_user', 'problem_user']) {
  test(`checkout keeps first and last name (${user})`, async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    await page.locator('[data-test="username"]').fill(user);
    await page.locator('[data-test="password"]').fill('secret_sauce');
    await page.locator('[data-test="login-button"]').click();
    await page.locator('[data-test="add-to-cart-sauce-labs-backpack"]').click();
    await page.locator('[data-test="shopping-cart-link"]').click();
    await page.locator('[data-test="checkout"]').click();

    await page.locator('[data-test="firstName"]').fill('Ana');
    await page.locator('[data-test="lastName"]').fill('Diaz');

    await expect(page.locator('[data-test="firstName"]')).toHaveValue('Ana');
    await expect(page.locator('[data-test="lastName"]')).toHaveValue('Diaz');
  });
}
```

5. Run it with tracing on, so you have evidence to attach.

**Verify.**

```bash
npx playwright test tests/checkout-names.spec.ts --trace on
```

Expected:

```
  ✓  1 tests/checkout-names.spec.ts:4:3 › checkout keeps first and last name (standard_user)
  ✘  2 tests/checkout-names.spec.ts:4:3 › checkout keeps first and last name (problem_user)
    Error: expect(locator).toHaveValue(expected) failed
    Expected: "Ana"
    Received: "Diaz"
  1 failed
  1 passed
```

Open the evidence:

```bash
npx playwright show-trace test-results/*problem-user*/trace.zip
```

The trace viewer shows every step, the page at each moment and the network calls. That `trace.zip` is what you attach to the ticket.

**Break it.** Reproduce the classic "cannot reproduce" situation. Pretend your report forgot the account, so the developer uses the default one:

```bash
npx playwright test tests/checkout-names.spec.ts --grep standard_user
```

Expected: `1 passed`. Same steps, same browser, no bug, because one precondition was missing from the report. Check that your written report names the account in both the title and the preconditions.

---

## Lab 3: Catch failed requests with a network watchdog

**Goal.** Use the DevTools Network panel to find broken resources, confirm them from the terminal, then automate the same check as a watchdog that would catch them in any UI test.

**Setup.** Nothing new.

**Steps.**

1. Open https://the-internet.herokuapp.com/broken_images. The page shows three image slots.
2. DevTools → Network, tick **Preserve log**, filter **Img**, reload. Sort by Status. Note which requests are red and their status code.
3. Click one failing request and read the Headers tab (request URL, status) and the Initiator tab (what asked for it).
4. Confirm outside the browser:

```bash
for p in asdf.jpg hjkl.jpg img/avatar-blank.jpg; do printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code}' https://the-internet.herokuapp.com/$p)" "$p"; done
```

5. Create `tests/watchdog.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('no failed requests or page errors on broken_images', async ({ page }) => {
  const problems: string[] = [];
  page.on('response', (res) => {
    if (res.status() >= 400) problems.push(`${res.status()} ${new URL(res.url()).pathname}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror ${err.message}`));

  await page.goto('https://the-internet.herokuapp.com/broken_images');
  await page.waitForLoadState('networkidle');

  console.log(problems.join('\n'));
  expect(problems).toEqual([]);
});
```

**Verify.** The curl loop prints:

```
404 asdf.jpg
404 hjkl.jpg
200 img/avatar-blank.jpg
```

Then:

```bash
npx playwright test tests/watchdog.spec.ts
```

Expected: the test fails and lists exactly the problems you found by hand:

```
404 /asdf.jpg
404 /hjkl.jpg
  ✘  1 tests/watchdog.spec.ts:3:1 › no failed requests or page errors on broken_images
  1 failed
```

No assertion in the test mentions images. The watchdog catches problems nobody wrote a check for. On a real project you would add an allowlist for known noise (for example third-party analytics).

**Break it.** Narrow the watchdog the way people often do by accident. Change the response handler condition to:

```ts
    if (res.status() >= 400 && res.request().resourceType() === 'script') problems.push(`${res.status()} ${new URL(res.url()).pathname}`);
```

Run again. Expected: `1 passed`. The images are still broken; the watchdog just stopped looking at them. A green check is only as good as what it observes. Revert the change.

---

## Lab 4: Storage and cookie drill on saucedemo

**Goal.** Use the DevTools Application and Console panels to see how an app keeps state, and test what happens when that state is missing or corrupted.

**Setup.** Chrome with DevTools. Session sheet for notes.

**Steps.**

1. Log in to saucedemo as `standard_user`. DevTools → Application → Cookies → `https://www.saucedemo.com`. Find `session-username` and note its **Expires** value relative to now.
2. Delete that cookie (select it, press Delete) and reload. Write down the URL and message you see.
3. Log in again. Application → Local storage. Add two items to the cart and watch `cart-contents` change.
4. Double-click the value and set it to `[4,0]`, reload, and check the badge and cart page. Repeat with `[4,4]` and `[999]`. Record badge count vs cart rows each time.
5. Set it to `[4,` (broken JSON) and reload. Open the Console. Record the error.
6. Clean up: delete the `cart-contents` key and reload.
7. Create `tests/storage-edits.spec.ts` to make the drill repeatable:

```ts
import { test, expect } from '@playwright/test';

// Each case writes a value into the cart key, reloads, and records what the UI shows.
const cases = ['[4,0]', '[4,4]', '[999]', 'not-json'];

for (const value of cases) {
  test(`cart-contents = ${value}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('https://www.saucedemo.com/');
    await page.locator('[data-test="username"]').fill('standard_user');
    await page.locator('[data-test="password"]').fill('secret_sauce');
    await page.locator('[data-test="login-button"]').click();
    await expect(page).toHaveURL(/inventory\.html/);

    await page.evaluate((v) => localStorage.setItem('cart-contents', v), value);
    await page.goto('https://www.saucedemo.com/cart.html');
    await page.waitForLoadState('networkidle');

    const badge = page.locator('[data-test="shopping-cart-badge"]');
    const badgeText = (await badge.count()) ? await badge.textContent() : 'none';
    const items = await page.locator('[data-test="inventory-item-name"]').allTextContents();
    console.log(`${value} -> badge: ${badgeText} | cart rows: ${JSON.stringify(items)} | page errors: ${JSON.stringify(errors)}`);
  });
}
```

**Verify.** In step 2 you should land on the login page with: `Epic sadface: You can only access '/inventory.html' when you are logged in.` Then:

```bash
npx playwright test tests/storage-edits.spec.ts --workers=1
```

Expected (the exact JSON error wording depends on the browser version):

```
[4,0] -> badge: 2 | cart rows: ["Sauce Labs Backpack","Sauce Labs Bike Light"] | page errors: []
[4,4] -> badge: 2 | cart rows: ["Sauce Labs Backpack","Sauce Labs Backpack"] | page errors: []
[999] -> badge: 1 | cart rows: [] | page errors: []
not-json -> badge: none | cart rows: [] | page errors: ["Unexpected token 'o', \"not-json\" is not valid JSON", ...]
  4 passed
```

Three findings to write up: duplicate IDs create duplicate cart rows; an unknown ID makes the badge and cart disagree (oracle: the product is inconsistent with itself); and corrupted storage blanks the whole page instead of recovering.

**Break it.** In DevTools, set `cart-contents` to `[4,` and reload, then find the cause using only the Console and the Sources link next to the error. Recover the page without logging out by deleting the key. Note how long it took you; that is the time a user with a corrupted value would be stuck.

---

## Lab 5: Throttling, offline and what the network does not tell you

**Goal.** Use DevTools throttling and offline mode as a tester, learn to read whether a delay comes from the network or from the page itself, and check that an app keeps working offline.

**Setup.** Nothing new.

**Steps.**

1. Open https://the-internet.herokuapp.com/dynamic_loading/2. DevTools → Network, tick Preserve log, clear the list.
2. Click **Start**. Watch the Network panel while the loading bar runs. Note what requests (if any) fetch the "Hello World!" text.
3. Set throttling to a slow preset and repeat. Does the wait after Start get longer?
4. Open https://demo.playwright.dev/todomvc. Add a todo. Network → throttling → **Offline**. Add another todo, then reload the page while offline.
5. Create `tests/network-conditions.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('dynamic loading: what happens on the network after Start?', async ({ page }) => {
  const after: string[] = [];
  await page.goto('https://the-internet.herokuapp.com/dynamic_loading/2');
  page.on('request', (req) => after.push(`${req.resourceType()} ${new URL(req.url()).host}${new URL(req.url()).pathname}`));

  const started = Date.now();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('#finish')).toHaveText('Hello World!', { timeout: 15_000 });

  console.log(`requests after Start:\n  ${after.join('\n  ')}`);
  console.log(`seconds until text appeared: ${Math.round((Date.now() - started) / 1000)}`);
});

test('todomvc keeps working offline', async ({ page, context }) => {
  await page.goto('https://demo.playwright.dev/todomvc');
  await context.setOffline(true);

  const input = page.getByPlaceholder('What needs to be done?');
  await input.fill('written while offline');
  await input.press('Enter');

  await expect(page.getByTestId('todo-count')).toHaveText('1 item left');
  const saved = await page.evaluate(() => localStorage.getItem('react-todos'));
  console.log(`localStorage react-todos: ${saved}`);
});
```

**Verify.**

```bash
npx playwright test tests/network-conditions.spec.ts --workers=1
```

Expected (the analytics host and the todo `id` will differ):

```
requests after Start:
  xhr 298279967.log.optimizely.com/event
  image the-internet.herokuapp.com/img/ajax-loader.gif
seconds until text appeared: 5
localStorage react-todos: [{"id":"<random-uuid>","title":"written while offline","completed":false}]
  2 passed
```

After Start, the only requests are a third-party analytics call and the spinner image. Nothing fetches the text, so the roughly five-second wait is a timer in the page, and network throttling will not change it. TodoMVC keeps everything in local storage, so it works offline. In a real app, "works offline" for a page that should save to a server would be a bug: the user thinks the data is saved.

**Break it.** Assume the delay is network speed and tighten the wait. Change the `toHaveText` timeout from `15_000` to `3_000` and run again. Expected: the first test fails with a timeout on `#finish`, every time, on any network. Faster networks cannot fix a fixed timer; the test's assumption was wrong. Restore `15_000`.

---

## Lab 6: Pin down an intermittent behaviour

**Goal.** Turn "it happens sometimes" into a measured rate, and see how retries can hide an intermittent failure in automation.

**Setup.** Nothing new.

**Steps.**

1. Open https://the-internet.herokuapp.com/disappearing_elements and reload it ten times. Count how often the menu has a "Gallery" item. Write the count down.
2. Create `tests/disappearing.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('count how often the Gallery link appears', async ({ page }) => {
  const loads = 20;
  let seen = 0;
  for (let i = 0; i < loads; i++) {
    await page.goto('https://the-internet.herokuapp.com/disappearing_elements');
    if (await page.getByRole('link', { name: 'Gallery' }).count()) seen++;
  }
  console.log(`Gallery present in ${seen}/${loads} loads`);
});

test('menu has five items', async ({ page }) => {
  await page.goto('https://the-internet.herokuapp.com/disappearing_elements');
  await expect(page.locator('ul li a')).toHaveCount(5, { timeout: 1_000 });
});
```

3. Run the counter, then run the assertion ten times in a row.

**Verify.**

```bash
npx playwright test tests/disappearing.spec.ts -g "count how"
npx playwright test tests/disappearing.spec.ts -g "five items" --repeat-each=10
```

Expected: the counter prints something like `Gallery present in 11/20 loads` (it is random; in our runs it was around half). The repeated assertion ends with a mix, for example `7 failed` and `3 passed`. You now have a rate to put in a bug report instead of "sometimes".

**Break it.** Do what tired teams do and add retries:

```bash
npx playwright test tests/disappearing.spec.ts -g "five items" --repeat-each=10 --retries=2
```

Expected: no failures, but a summary such as `5 flaky` and `5 passed`. The behaviour did not change; the retries hid it. Playwright labels these tests **flaky** so that someone looks. If this were a real product, the next step would be to find the condition (here, the page randomises its menu on purpose) and report it, not to keep the retries.

---

## Lab 7: Same test, every engine and a phone

**Goal.** Run one smoke test across Chromium, Firefox, WebKit and two emulated phones with Playwright projects, and catch a real mobile layout issue.

**Setup.** Download the other engines once (this fetches Firefox and WebKit builds, a few hundred MB):

```bash
npx playwright install firefox webkit
mkdir cross-browser
```

Create `cross-browser/playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  use: { baseURL: 'https://demo.playwright.dev' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 13'] } },
  ],
});
```

**Steps.**

1. Create `cross-browser/todo-smoke.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test('add and complete a todo', async ({ page }) => {
  await page.goto('/todomvc');
  const input = page.getByPlaceholder('What needs to be done?');
  await input.fill('buy milk');
  await input.press('Enter');
  await page.getByTestId('todo-item').getByRole('checkbox').check();
  await expect(page.getByTestId('todo-count')).toHaveText('0 items left');
});

test('report what the browser says about itself', async ({ page, browserName, isMobile }) => {
  await page.goto('/todomvc');
  const width = await page.evaluate(() => window.innerWidth);
  console.log(`${test.info().project.name}: engine=${browserName} mobile=${isMobile} width=${width}`);
});
```

2. List the planned runs without executing them, then run all projects.
3. Manually, open https://demo.playwright.dev/todomvc in DevTools device mode with a phone profile and look at the text size.

**Verify.**

```bash
npx playwright test --config cross-browser/playwright.config.ts --list | tail -1
npx playwright test --config cross-browser/playwright.config.ts
```

Expected: `Total: 10 tests in 1 file` from the list, then `10 passed`. The report test prints one line per project, for example:

```
chromium: engine=chromium mobile=false width=1280
mobile-chrome: engine=chromium mobile=true width=981
```

Look at the mobile widths. A Pixel 7 screen is 412 CSS pixels wide, yet the page lays out at about 980. If you only installed Chromium, run `--project=chromium --project=mobile-chrome` to see these two lines.

**Break it.** Turn that observation into a check. Add this test to `todo-smoke.spec.ts`:

```ts
test('mobile layout uses the device width', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile projects only');
  await page.goto('/todomvc');
  const width = await page.evaluate(() => window.innerWidth);
  expect(width).toBeLessThan(500);
});
```

Run the config again. Expected: the new test is skipped on desktop projects and fails on `mobile-chrome` with `Expected: < 500` and `Received: 981` (WebKit's iPhone emulation should fail the same way). Find the cause: `curl -sL https://demo.playwright.dev/todomvc/ | grep -io '<meta[^>]*viewport[^>]*>'` prints nothing, because the page has no viewport meta tag. On a product you own, that is a real mobile bug; on this demo it is a lesson in why device runs matter. Remove the test when done.

---

## Lab 8: Locale, time zone and Unicode input

**Goal.** Emulate a German locale and a Tokyo time zone, see how formatting changes, and check that non-ASCII, right-to-left and very long text survive a save and reload.

**Setup.** Nothing new.

**Steps.**

1. Manually: in Chrome DevTools, open the Console on any page and run `new Intl.NumberFormat().format(1234567.891)`. Note the result for your own locale.
2. Open DevTools → More tools → Sensors, set Location to Tokyo and check that the Timezone ID field shows `Asia/Tokyo` (type it in if your Chrome version leaves it empty), then run `new Date(Date.UTC(2026, 0, 31, 20, 0)).toLocaleString()`. The UTC time is 20:00 on 31 January. What date do you see?
3. In TodoMVC, add todos in German, Japanese, Arabic, with an emoji, and a 300-character word. Reload. Check the counter and that every title is intact.
4. Create `tests/i18n.spec.ts`:

```ts
import { test, expect } from '@playwright/test';

test.use({ locale: 'de-DE', timezoneId: 'Asia/Tokyo' });

test('browser locale and time zone drive formatting', async ({ page }) => {
  await page.goto('https://demo.playwright.dev/todomvc');
  const [lang, number, zone, when] = await page.evaluate(() => [
    navigator.language,
    new Intl.NumberFormat().format(1234567.891),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    new Date(Date.UTC(2026, 0, 31, 20, 0)).toLocaleString(),
  ]);
  console.log({ lang, number, zone, when });
  expect(number).toBe('1.234.567,891');
});

test('non-ASCII, right-to-left and long input survive a round trip', async ({ page }) => {
  await page.goto('https://demo.playwright.dev/todomvc');
  const input = page.getByPlaceholder('What needs to be done?');
  const titles = ['Größe prüfen', '東京で会議', 'مرحبا بالعالم', 'Ship 📦 today', 'x'.repeat(300)];
  for (const t of titles) {
    await input.fill(t);
    await input.press('Enter');
  }
  await expect(page.getByTestId('todo-title')).toHaveText(titles);
  await expect(page.getByTestId('todo-count')).toHaveText('5 items left');
  await page.reload();
  await expect(page.getByTestId('todo-title')).toHaveText(titles);
});
```

**Verify.**

```bash
npx playwright test tests/i18n.spec.ts
```

Expected:

```
{
  lang: 'de-DE',
  number: '1.234.567,891',
  zone: 'Asia/Tokyo',
  when: '1.2.2026, 05:00:00'
}
  2 passed
```

20:00 UTC on 31 January is already 1 February in Tokyo. A report that groups orders "by day" in UTC and shows them in local time would put this order on the wrong day: a classic time zone bug to look for in any product.

**Break it.** Change the locale in `test.use` from `'de-DE'` to `'en-US'` and run the first test again:

```bash
npx playwright test tests/i18n.spec.ts -g formatting
```

Expected: `1 failed` with `Expected: "1.234.567,891"` and `Received: "1,234,567.891"`. Same code, same number, different locale. Any assertion on formatted numbers or dates must know which locale it runs in. Restore `'de-DE'`.

---

Back to [concepts](concepts.md) · Quick reference: [cheatsheet.md](cheatsheet.md)
