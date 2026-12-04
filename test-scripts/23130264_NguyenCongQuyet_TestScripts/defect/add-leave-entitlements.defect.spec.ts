
import { test, expect } from '../screenshot-fixtures';
import type { Page, TestInfo } from '@playwright/test';

import fs from 'fs';
import path from 'path';

const BASE = 'https://opensource-demo.orangehrmlive.com/web/index.php';
const USERNAME = process.env.OHRM_USERNAME || 'Admin';
const PASSWORD = process.env.OHRM_PASSWORD || 'admin123';

async function login(page: Page): Promise<void> {
  await page.goto(`${BASE}/auth/login`);
  await page.locator('input[name="username"]').fill(USERNAME);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/dashboard/, { timeout: 30000 });
}

async function openPage(page: Page, path: string): Promise<void> {
  await page.goto(`${BASE}${path}`);

  await expect(page).toHaveURL(
    new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  );

  await expect(page.locator('.oxd-loading-spinner'))
    .toHaveCount(0, { timeout: 15000 });
}

function employeeInput(page: Page) {
  return page.locator('input[placeholder="Type for hints..."]').first();
}

/* ------------------------- SCREENSHOT HELPERS ------------------------- */

const SHOT_DIR = path.join(
  process.cwd(),
  'screenshots',
  'NguyenCongQuyet23130264',
  'defectEntitlements'
);

const waitForScreenshotReady = async (page: Page): Promise<void> => {
  await page.waitForLoadState('domcontentloaded');
  await expect(page.locator('body')).toBeVisible();
  await expect(page.locator('.oxd-loading-spinner'))
    .toHaveCount(0, { timeout: 15000 });
};

// Chụp evidence riêng cho từng defect
const attachEvidence = async (
  page: Page,
  testInfo: TestInfo,
  name: string
): Promise<void> => {
  await waitForScreenshotReady(page);
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const buf = await page.screenshot({ fullPage: true, animations: 'disabled' });
  fs.writeFileSync(path.join(SHOT_DIR, `${name}.png`), buf);
  await testInfo.attach(name, { body: buf, contentType: 'image/png' });
};

// Chụp kết quả cuối test (pass/fail)
const attachResult = async (page: Page, testInfo: TestInfo): Promise<void> => {
  if (page.isClosed()) return;
  await waitForScreenshotReady(page);
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const fileName =
    `${testInfo.title.replace(/[^a-zA-Z0-9-_]/g, '_')}-${testInfo.status}.png`;
  const filePath = path.join(SHOT_DIR, fileName);
  await page.screenshot({
    path: filePath,
    fullPage: true,
    animations: 'disabled'
  });
  await testInfo.attach(`RESULT - ${testInfo.title}`, {
    path: filePath,
    contentType: 'image/png'
  });
};

test.describe('DEFECT SCENARIOS - Add Leave Entitlements', () => {

  test.beforeEach(async ({ page }) => {
    await login(page);
    await openPage(page, '/leave/addLeaveEntitlement');
  });

  test.afterEach(async ({ page }, testInfo) => {
    await attachResult(page, testInfo);
  });


  test('ALE-D04 - Bỏ trống dữ liệu bắt buộc hiển thị validation', async ({ page }, testInfo) => {
    await page.getByRole('button', {
      name: 'Save',
      exact: true
    }).click();

    await expect(
      page.locator('.oxd-input-field-error-message').first()
    ).toBeVisible({ timeout: 5000 });

    await attachEvidence(page, testInfo, 'ALE-D04-required-errors');
  });

});