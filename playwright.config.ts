import { defineConfig, devices } from '@playwright/test';

/**
 * Unified Playwright Configuration - Group 09 (OrangeHRM)
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './test-scripts',
  outputDir: './screenshots/test-results',
  /* Maximum time one test can run (the public demo site is often slow) */
  timeout: 120_000,
  /* Default timeout for assertions like toBeVisible / toContainText */
  expect: { timeout: 15_000 },
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code */
  forbidOnly: !!process.env.CI,
  /* Retry on CI or transient network flakiness */
  retries: process.env.CI ? 2 : 1,
  /* Limit workers to avoid overwhelming the public OrangeHRM demo server */
  workers: process.env.CI ? 1 : 2,
  /* Generate console list, interactive HTML report, and machine-readable JSON report */
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html-report', open: 'never' }],
    ['json', { outputFile: 'reports/test-results.json' }],
    ['./execution-log-reporter.ts'],
  ],
  use: {
    baseURL: process.env.ORANGEHRM_BASE_URL ?? 'https://opensource-demo.orangehrmlive.com',
    /* Collect screenshot, video, and trace on failure/retry for defect evidence */
    /*screenshot: 'only-on-failure',*/
    screenshot: 'on',
    /*video: 'retain-on-failure',
    trace: 'on-first-retry',
    /* Timeout for individual actions (click, fill, ...) */
    actionTimeout: 15_000,
    /* Timeout for navigations / page loads */
    navigationTimeout: 30_000,
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});
