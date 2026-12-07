import { test, expect } from '../../src/fixtures/test';

test.describe('cart', () => {
  test('adds two items and shows them in the cart', { tag: '@smoke' }, async ({ inventoryPage, cartPage }) => {
    await inventoryPage.goto();
    await inventoryPage.addToCart('Sauce Labs Backpack');
    await inventoryPage.addToCart('Sauce Labs Bike Light');
    await expect(inventoryPage.header.cartBadge).toHaveText('2');

    await inventoryPage.header.openCart();

    await expect(cartPage.itemNames).toHaveText(['Sauce Labs Backpack', 'Sauce Labs Bike Light']);
  });

  test('removing the only item empties the cart and hides the badge', { tag: '@regression' }, async ({ inventoryPage, cartPage }) => {
    await inventoryPage.goto();
    await inventoryPage.addToCart('Sauce Labs Backpack');
    await cartPage.goto();

    await cartPage.remove('Sauce Labs Backpack');

    await expect(cartPage.items).toHaveCount(0);
    await expect(cartPage.header.cartBadge).toBeHidden();
  });
});
