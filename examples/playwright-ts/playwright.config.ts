import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;

// Firefox and WebKit are opt-in so a fresh clone only needs `npx playwright install chromium`.
// Run them with: ALL_BROWSERS=1 npx playwright test (after `npx playwright install firefox webkit`).
const extraBrowsers = process.env.ALL_BROWSERS
  ? [
      { name: 'firefox', use: { ...devices['Desktop Firefox'] }, dependencies: ['setup'], testMatch: /ui\/.*\.spec\.ts/ },
      { name: 'webkit', use: { ...devices['Desktop Safari'] }, dependencies: ['setup'], testMatch: /ui\/.*\.spec\.ts/ },
    ]
  : [];

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI, // a stray test.only fails the CI run instead of silently skipping everything else
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'on-failure' }]],

  use: {
    baseURL: 'https://www.saucedemo.com',
    testIdAttribute: 'data-test', // saucedemo uses data-test="..." rather than data-testid
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    // Logs in once and saves cookies + localStorage to .auth/ for the loggedInPage fixture.
    { name: 'setup', testMatch: /auth\.setup\.ts/ },

    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
      testMatch: /ui\/.*\.spec\.ts/,
    },

    // API tests need no browser, so they get their own project and base URL.
    {
      name: 'api',
      testMatch: /api\/.*\.spec\.ts/,
      use: {
        baseURL: 'https://restful-booker.herokuapp.com',
        extraHTTPHeaders: { Accept: 'application/json' },
      },
    },

    ...extraBrowsers,
  ],
});
