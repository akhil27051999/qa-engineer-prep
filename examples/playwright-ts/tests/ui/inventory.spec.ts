import { test, expect } from '../../src/fixtures/test';

test.describe('inventory', () => {
  test.beforeEach(async ({ inventoryPage }) => {
    await inventoryPage.goto();
  });

  test('lists all six products', { tag: '@smoke' }, async ({ inventoryPage }) => {
    await expect(inventoryPage.title).toHaveText('Products');
    await expect(inventoryPage.items).toHaveCount(6);
  });

  test('sorts by price, low to high', { tag: '@regression' }, async ({ inventoryPage }) => {
    await inventoryPage.sortBy('lohi');

    // Web-first assertion first: it retries until the re-sorted list is on screen.
    await expect(inventoryPage.itemNames.first()).toHaveText('Sauce Labs Onesie');

    // Then a one-shot read is safe.
    const prices = await inventoryPage.prices();
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
});
