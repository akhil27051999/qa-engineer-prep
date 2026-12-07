# Web UI automation: cheatsheet

> One page of Playwright + TypeScript syntax and commands for UI tests, grouped by task. For all levels; checked against Playwright 1.65.

## Run and debug

| Task | Command |
|---|---|
| Run everything | `npx playwright test` |
| One file / one test by title | `npx playwright test tests/cart.spec.ts` / `-g "adds two items"` |
| One project | `--project=chromium` |
| Tagged tests | `--grep @smoke` / `--grep-invert @slow` |
| Headed / step through | `--headed` / `--debug` (or `await page.pause()` in code) |
| UI mode (watch, time travel) | `npx playwright test --ui` |
| Flake check | `--repeat-each=20 --workers=4` |
| Only last failures | `--last-failed` |
| Fail the run on flaky tests | `--fail-on-flaky-tests` |
| Trace for every test | `--trace on`, then `npx playwright show-trace <trace.zip>` |
| Report | `npx playwright show-report` |
| Update screenshot baselines | `--update-snapshots` |
| Shard across 4 machines | `--shard=1/4` on machine 1, `--shard=2/4` on machine 2, and so on; then `npx playwright merge-reports` on the blob reports |
| Record a draft test | `npx playwright codegen https://demo.playwright.dev/todomvc` |
| Install browsers (+ Linux deps) | `npx playwright install chromium` / `npx playwright install --with-deps` |

## Locators (most robust first)

```ts
page.getByRole('button', { name: 'Checkout' })           // role + accessible name (substring, case-insensitive)
page.getByRole('heading', { name: 'Cart', exact: true }) // exact name
page.getByLabel('Email'); page.getByPlaceholder('Search'); page.getByText('Order placed')
page.getByAltText('logo'); page.getByTitle('Close')
page.getByTestId('cart-badge')                           // data-testid; change with use.testIdAttribute
page.locator('css=.legacy > li')                          // last resort

rows.filter({ hasText: 'Backpack' })                     // narrow a list by text
rows.filter({ has: page.getByRole('img') })              // by descendant (not the element's own attributes)
rows.filter({ hasNotText: 'Sold out' })
row.getByRole('button', { name: 'Remove' })              // chain: search inside
a.and(b); a.or(b); list.nth(2); list.first(); list.last()
```

Strict mode: an action on a locator matching 2+ elements throws. Scope it; don't reach for `.first()`.

## Assertions

```ts
await expect(locator).toBeVisible();      await expect(locator).toBeHidden();
await expect(locator).toHaveText('Saved'); await expect(locator).toContainText('Saved');
await expect(list).toHaveText(['A', 'B']);  await expect(list).toHaveCount(3);
await expect(locator).toHaveValue('42');  await expect(locator).toBeChecked();  await expect(locator).toBeEnabled();
await expect(locator).toHaveAttribute('href', /invoice/); await expect(locator).toHaveClass(/active/);
await expect(page).toHaveURL(/\/checkout/); await expect(page).toHaveTitle('ShopLite');
await expect(locator).toHaveText('Saved', { timeout: 10_000 });   // one slow assertion
await expect.soft(locator).toHaveText('x');                       // record failure, keep going
await expect.poll(() => getOrderStatus(id)).toBe('PAID');          // retry a non-locator value
await expect(async () => { /* steps */ }).toPass();               // retry a block
```

Retrying: everything above. **Not** retrying: `count()`, `isVisible()`, `textContent()`, `allTextContents()`, `inputValue()`.

## Actions

```ts
await locator.click(); await locator.dblclick(); await locator.click({ button: 'right' });
await locator.fill('text'); await locator.pressSequentially('slow typing'); await locator.press('Enter');
await locator.check(); await locator.selectOption('lohi'); await locator.hover();
await locator.dragTo(target); await page.keyboard.press('Control+A');
```

Actionability before click: visible, stable, receives events, enabled. Avoid `force: true`.

## Network

```ts
await page.route('**/api/cart', r => r.fulfill({ json: { items: [] } }));        // mock
await page.route('**/api/cart', r => r.fulfill({ status: 500, body: 'boom' }));   // error
await page.route('**/*.{png,jpg}', r => r.abort());                               // block
await page.route('**/api/price', async r => {                                     // patch
  const res = await r.fetch(); const json = await res.json();
  await r.fulfill({ response: res, json: { ...json, discount: 50 } });
});
const resp = await page.waitForResponse(r => r.url().includes('/api/checkout') && r.status() === 200);
await page.routeFromHAR('hars/app.har', { url: '**/api/**', update: true });     // record; false = replay
```

Register routes **before** the navigation that triggers the request.

## Pages, frames, dialogs, files

```ts
const popupP = page.waitForEvent('popup'); await link.click(); const popup = await popupP;
page.frameLocator('iframe[title="Payment"]').getByLabel('Card number');
page.once('dialog', d => d.accept('answer'));            // no handler = auto-dismiss
await page.getByLabel('Upload').setInputFiles('fixtures/a.pdf');
await input.setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
const dlP = page.waitForEvent('download'); await exportBtn.click(); const dl = await dlP;
await dl.saveAs(testInfo.outputPath(dl.suggestedFilename()));
```

Shadow DOM: locators pierce open roots; XPath and closed roots do not.

## Config snippets (`playwright.config.ts`)

```ts
use: {
  baseURL: 'https://www.saucedemo.com', testIdAttribute: 'data-test',
  trace: 'on-first-retry', screenshot: 'only-on-failure', video: 'retain-on-failure',
  timezoneId: 'UTC', locale: 'en-US', viewport: { width: 1280, height: 720 },
},
retries: process.env.CI ? 2 : 0, forbidOnly: !!process.env.CI, fullyParallel: true,
projects: [
  { name: 'setup', testMatch: /.*\.setup\.ts/ },
  { name: 'chromium', use: { ...devices['Desktop Chrome'], storageState: '.auth/user.json' }, dependencies: ['setup'] },
  { name: 'mobile', use: { ...devices['Pixel 7'] } },
],
```

## Auth with storage state

```ts
// tests/auth.setup.ts
setup('login', async ({ page }) => {
  /* fill and submit the login form */
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();   // prove it worked
  await page.context().storageState({ path: '.auth/user.json' });
});
```

Gitignore `.auth/`. Sessions expire: re-create each run.

## Visual

```ts
await expect(page).toHaveScreenshot('home.png', { mask: [page.getByTestId('clock')], maxDiffPixelRatio: 0.01 });
await expect(card).toHaveScreenshot();                     // component, not full page
await page.clock.setFixedTime(new Date('2027-01-10T10:00:00Z'));  // freeze time first
```

Baselines are per browser and OS (`-chromium-linux.png`): create them in the CI Docker image.

## Fixtures

```ts
export const test = base.extend<{ cartPage: CartPage }>({
  cartPage: async ({ page }, use) => { await use(new CartPage(page)); },
});
test('x', { tag: '@smoke' }, async ({ cartPage }) => { /* ... */ });
test.slow(); test.skip(browserName === 'webkit', 'reason'); test.describe.configure({ mode: 'serial' });
```

## Checklist: before you merge a UI test

- [ ] Locators by role/label/test id, scoped, no `.first()` to dodge strict mode
- [ ] No `waitForTimeout`; every read that matters is a web-first assertion
- [ ] Asserts the business outcome, and every negative check has a positive "right page" check
- [ ] Creates its own data; no dependence on test order
- [ ] Login via storage state; routes registered before navigation
- [ ] Passes `--repeat-each=10` locally
