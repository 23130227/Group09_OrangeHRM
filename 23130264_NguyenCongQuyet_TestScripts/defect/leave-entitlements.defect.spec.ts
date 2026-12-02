import { test, expect, Page, TestInfo } from '@playwright/test';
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
    .toHaveCount(0, { timeout: 15000 })
    .catch(() => { });
}

/* ------------------------- SCREENSHOT HELPERS ------------------------- */

const SHOT_DIR = path.join(process.cwd(), 'screenshots');

// Chụp evidence riêng cho từng defect
const attachEvidence = async (
  page: Page,
  testInfo: TestInfo,
  name: string
): Promise<void> => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const buf = await page.screenshot({ fullPage: true });
  fs.writeFileSync(path.join(SHOT_DIR, `${name}.png`), buf);
  await testInfo.attach(name, { body: buf, contentType: 'image/png' });
};

// Chụp kết quả cuối test (pass/fail)
const attachResult = async (page: Page, testInfo: TestInfo): Promise<void> => {
  try {
    if (page.isClosed()) return;
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    const fileName =
      `${testInfo.title.replace(/[^a-zA-Z0-9-_]/g, '_')}-${testInfo.status}.png`;
    const filePath = path.join(SHOT_DIR, fileName);
    await page.screenshot({ path: filePath, fullPage: true });
    await testInfo.attach(`RESULT - ${testInfo.title}`, {
      path: filePath,
      contentType: 'image/png'
    });
  } catch (e) {
    console.log('Không chụp được màn hình kết quả:', e);
  }
};

test.describe('DEFECT SCENARIOS - Leave Entitlements navigation', () => {

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    await attachResult(page, testInfo);
  });

  test('LE-D01 - Search trên My Entitlements trả về bảng có header và các cột nghiệp vụ chính', async ({ page }, testInfo) => {

    await openPage(page, '/leave/viewMyLeaveEntitlements');

    await page.getByRole('button', {
      name: 'Search',
      exact: true
    }).click();

    const header = page.locator('.oxd-table-header');

    await expect(header).toBeVisible({ timeout: 15000 });

    await attachEvidence(page, testInfo, 'LE-D01-search-result-header');

    await expect(header).toContainText('Leave Type');
    await expect(header).toContainText('Entitlement Type');
    await expect(header).toContainText('Valid From');
    await expect(header).toContainText('Valid To');
    await expect(header).toContainText('Days');
  });

  test('LE-D02 - Nút Add điều hướng tới Add Entitlement và hiển thị form', async ({ page }, testInfo) => {

    await openPage(page, '/leave/viewMyLeaveEntitlements');

    const addButton = page.locator(
      '.orangehrm-header-container button.oxd-button'
    );

    await expect(addButton).toBeVisible();

    await addButton.click();

    await expect(page).toHaveURL(/addLeaveEntitlement/);

    await expect(page.locator('form')).toBeVisible();

    await attachEvidence(page, testInfo, 'LE-D02-add-entitlement-form');

    await expect(
      page.getByRole('button', {
        name: 'Save',
        exact: true
      })
    ).toBeVisible();
  });

  test('LE-D03 - Điều hướng ổn định: Leave List, Refresh, Back/Forward và route Edit không có ID', async ({ page }, testInfo) => {

    // Leave List truy cập được sau đăng nhập
    await openPage(page, '/leave/viewLeaveList');

    await attachEvidence(page, testInfo, 'LE-D03-leave-list');

    await expect(
      page.locator('input[name="username"]')
    ).toHaveCount(0);

    // Refresh không làm mất phiên
    await openPage(page, '/leave/viewMyLeaveEntitlements');

    await page.reload();

    await expect(page).toHaveURL(/viewMyLeaveEntitlements/);

    await expect(
      page.getByText('My Leave Entitlements', { exact: true })
    ).toBeVisible();

    await attachEvidence(page, testInfo, 'LE-D03-after-refresh');

    // Back/Forward giữa My Entitlements và Add
    await page.locator(
      '.orangehrm-header-container button.oxd-button'
    ).click();

    await expect(page).toHaveURL(/addLeaveEntitlement/);

    await page.goBack();

    await expect(page).toHaveURL(/viewMyLeaveEntitlements/);

    await page.goForward();

    await expect(page).toHaveURL(/addLeaveEntitlement/);

    await attachEvidence(page, testInfo, 'LE-D03-after-back-forward');

    // Route Edit không có ID được xử lý an toàn
    await page.goto(`${BASE}/leave/editLeaveEntitlement`);

    await attachEvidence(page, testInfo, 'LE-D03-edit-route-without-id');

    await expect(page).not.toHaveURL(/dashboard$/);

    await expect(page.locator('body')).toBeVisible();
  });

});