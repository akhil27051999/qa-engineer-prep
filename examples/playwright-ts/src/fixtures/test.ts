import { test as base, expect, type Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { InventoryPage } from '../pages/InventoryPage';
import { CartPage } from '../pages/CartPage';
import { STORAGE_STATE } from './auth';

type Fixtures = {
  /** Login page on the default, logged-out page. */
  loginPage: LoginPage;
  /** A page in its own fresh context that starts logged in (cookies from the setup project). */
  loggedInPage: Page;
  inventoryPage: InventoryPage;
  cartPage: CartPage;
};

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  loggedInPage: async ({ browser }, use) => {
    // browser.newContext() inside a test inherits the project's `use` options (baseURL, viewport, ...).
    const context = await browser.newContext({ storageState: STORAGE_STATE });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },

  inventoryPage: async ({ loggedInPage }, use) => {
    await use(new InventoryPage(loggedInPage));
  },

  cartPage: async ({ loggedInPage }, use) => {
    await use(new CartPage(loggedInPage));
  },
});

export { expect };
