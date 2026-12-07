import { test, expect } from '@playwright/test';

// A tiny "ShopLite deals" page that loads its data with fetch('/api/deals').
// Both the page and the API are served by page.route, so this test needs no server and no internet.
const APP_URL = 'http://shoplite.test/';
const APP_HTML = `<!doctype html>
<html><body>
  <h1>ShopLite deals</h1>
  <ul id="deals"></ul>
  <p id="error" role="alert" hidden></p>
  <script>
    fetch('/api/deals')
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((deals) => {
        for (const d of deals) {
          const li = document.createElement('li');
          li.textContent = d.name + ' - $' + d.price.toFixed(2);
          document.getElementById('deals').append(li);
        }
      })
      .catch(() => {
        const e = document.getElementById('error');
        e.hidden = false;
        e.textContent = 'Deals are unavailable right now.';
      });
  </script>
</body></html>`;

test.describe('network mocking', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(APP_URL, (route) => route.fulfill({ contentType: 'text/html', body: APP_HTML }));
  });

  test('renders deals from a mocked API response', { tag: '@regression' }, async ({ page }) => {
    await page.route('**/api/deals', (route) =>
      route.fulfill({ json: [{ name: 'Backpack', price: 29.99 }, { name: 'Bike Light', price: 9.99 }] }),
    );

    await page.goto(APP_URL);

    await expect(page.getByRole('listitem')).toHaveText(['Backpack - $29.99', 'Bike Light - $9.99']);
    await expect(page.getByRole('alert')).toBeHidden();
  });

  test('shows an error banner when the API returns 500', { tag: '@regression' }, async ({ page }) => {
    await page.route('**/api/deals', (route) => route.fulfill({ status: 500, json: { error: 'boom' } }));

    await page.goto(APP_URL);

    await expect(page.getByRole('alert')).toHaveText('Deals are unavailable right now.');
    await expect(page.getByRole('listitem')).toHaveCount(0);
  });
});
