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

function employeeInput(page: Page) {
  return page.locator('input[placeholder="Type for hints..."]').first();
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

test.describe('DEFECT SCENARIOS - Add Leave Entitlements', () => {

  test.beforeEach(async ({ page }) => {
    await login(page);
    await openPage(page, '/leave/addLeaveEntitlement');
  });

  test.afterEach(async ({ page }, testInfo) => {
    await attachResult(page, testInfo);
  });

  test('ALE-D01 - Form hiển thị chế độ Single Employee, Employee Name, nút Save và Reset', async ({ page }, testInfo) => {
    await expect(page.locator('form')).toBeVisible();

    await attachEvidence(page, testInfo, 'ALE-D01-add-entitlement-form');

    await expect(
      page.getByText('Single Employee', { exact: true })
    ).toBeVisible();

    await expect(employeeInput(page)).toBeVisible();

    const save = page.getByRole('button', {
      name: 'Save',
      exact: true
    });

    await expect(save).toBeVisible();
    await expect(save).toBeEnabled();

    await expect(
      page.getByRole('button', { name: 'Reset', exact: true })
    ).toBeVisible();
  });

  test('ALE-D02 - Multiple Employees chuyển được sang chế độ nhiều nhân viên', async ({ page }, testInfo) => {
    await page.getByText('Multiple Employees', { exact: true }).click();

    await attachEvidence(page, testInfo, 'ALE-D02-multiple-employees-mode');

    await expect(
      page.locator('.orangehrm-full-width-grid')
    ).toBeVisible();
  });

  test('ALE-D03 - Employee Name: tên không tồn tại không có gợi ý; Reset xóa dữ liệu đã nhập', async ({ page }, testInfo) => {
    const input = employeeInput(page);

    await input.fill('zzzz_employee_not_found_987654');

    await expect(
      page.locator('.oxd-autocomplete-option')
    ).toHaveCount(0, { timeout: 5000 });

    await attachEvidence(page, testInfo, 'ALE-D03-employee-not-found');

    await page.getByRole('button', {
      name: 'Reset',
      exact: true
    }).click();

    await attachEvidence(page, testInfo, 'ALE-D03-after-reset');

    await expect(input).toHaveValue('');
  });

  test('ALE-D04 - Validation: bỏ trống bắt buộc, Days không nhận chữ cái và số âm', async ({ page }, testInfo) => {

    // Bỏ trống dữ liệu bắt buộc
    await page.getByRole('button', {
      name: 'Save',
      exact: true
    }).click();

    await expect(
      page.locator('.oxd-input-field-error-message').first()
    ).toBeVisible({ timeout: 5000 });

    await attachEvidence(page, testInfo, 'ALE-D04-required-errors');

    // Days không nhận chữ cái
    const days = page.locator('input.oxd-input').last();

    await days.fill('abc');

    await attachEvidence(page, testInfo, 'ALE-D04-days-letters');

    await expect(days).not.toHaveValue('abc');

    // Days không nhận số âm
    await days.fill('-1');

    await page.getByRole('button', {
      name: 'Save',
      exact: true
    }).click();

    await page.waitForTimeout(2000);

    await attachEvidence(page, testInfo, 'ALE-D04-days-negative');

    await expect(
      page.locator('.oxd-input-field-error-message').first()
    ).toBeVisible({ timeout: 2000 });
  });

});