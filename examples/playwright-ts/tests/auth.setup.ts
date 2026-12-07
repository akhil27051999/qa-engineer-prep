import { test as setup, expect } from '@playwright/test';
import { LoginPage } from '../src/pages/LoginPage';
import { users, PASSWORD } from '../src/data/users';
import { STORAGE_STATE } from '../src/fixtures/auth';

setup('log in once and save storage state', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(users.standard, PASSWORD);

  // Wait for the page that only a logged-in user sees before saving, or you save a half-done login.
  await expect(page.getByTestId('title')).toHaveText('Products');

  await page.context().storageState({ path: STORAGE_STATE });
});
