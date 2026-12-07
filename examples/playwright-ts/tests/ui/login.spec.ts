import { test, expect } from '../../src/fixtures/test';
import { users, PASSWORD } from '../../src/data/users';

test.describe('login', () => {
  test('standard user lands on the products page', { tag: '@smoke' }, async ({ loginPage, page }) => {
    await loginPage.goto();
    await loginPage.login(users.standard, PASSWORD);

    await expect(page).toHaveURL(/\/inventory\.html$/);
    await expect(page.getByTestId('title')).toHaveText('Products');
  });

  // Data-driven: one table, one generated test per row. Each row shows up by name in the report.
  const invalidLogins = [
    { name: 'locked-out user', username: users.lockedOut, password: PASSWORD, error: 'Sorry, this user has been locked out.' },
    { name: 'wrong password', username: users.standard, password: 'wrong_password', error: 'Username and password do not match any user in this service' },
    { name: 'empty username', username: '', password: PASSWORD, error: 'Username is required' },
    { name: 'empty password', username: users.standard, password: '', error: 'Password is required' },
  ];

  for (const { name, username, password, error } of invalidLogins) {
    test(`rejects ${name}`, { tag: '@regression' }, async ({ loginPage, page }) => {
      await loginPage.goto();
      await loginPage.login(username, password);

      await expect(loginPage.error).toContainText(error);
      // Assert the bad outcome did not happen too, not only that an error appeared.
      await expect(page.getByTestId('title')).toBeHidden();
    });
  }

  test('inventory page is blocked without a session', { tag: '@regression' }, async ({ loginPage, page }) => {
    await page.goto('/inventory.html');

    await expect(loginPage.error).toHaveText("Epic sadface: You can only access '/inventory.html' when you are logged in.");
  });
});
