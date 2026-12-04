import { test, expect, Page, Locator, TestInfo } from '@playwright/test';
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

function fieldByLabel(page: Page, label: string): Locator {
  return page.locator('.oxd-input-group').filter({
    has: page.locator('label', {
      hasText: new RegExp(`^${label}$`)
    })
  });
}

async function selectFirstNonPlaceholder(
  page: Page,
  group: Locator
): Promise<void> {
  await group.locator('.oxd-select-text').click();

  const options = page.locator('.oxd-select-option:visible');

  await expect(options.first()).toBeVisible({ timeout: 5000 });

  const count = await options.count();

  if (count < 2) {
    throw new Error('Dropdown không có option dữ liệu để kiểm thử.');
  }

  await options.nth(1).click();
}

test.describe('DEFECT SCENARIOS - View My Leave Entitlements', () => {

  test.beforeEach(async ({ page }) => {
    await login(page);
    await openPage(page, '/leave/viewMyLeaveEntitlements');
  });

  test.afterEach(async ({ page }, testInfo) => {
    await attachResult(page, testInfo);
  });

  test('VLE-D01 - Trang hiển thị đúng tiêu đề, các trường Leave Type/Leave Period và nút Search', async ({ page }, testInfo) => {

    await attachEvidence(page, testInfo, 'VLE-D01-my-leave-entitlements-page');

    await expect(
      page.getByText('My Leave Entitlements', { exact: true })
    ).toBeVisible();

    await expect(
      fieldByLabel(page, 'Leave Type')
    ).toBeVisible();

    await expect(
      fieldByLabel(page, 'Leave Period')
    ).toBeVisible();

    const button = page.getByRole('button', {
      name: 'Search',
      exact: true
    });

    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
  });

  test('VLE-D02 - Dropdown Leave Type và Leave Period mở được và có lựa chọn', async ({ page }, testInfo) => {

    await selectFirstNonPlaceholder(
      page,
      fieldByLabel(page, 'Leave Type')
    );

    await selectFirstNonPlaceholder(
      page,
      fieldByLabel(page, 'Leave Period')
    );

    await attachEvidence(page, testInfo, 'VLE-D02-dropdowns-selected');
  });

  test('VLE-D03 - Lọc kết hợp Leave Type và Leave Period không gây lỗi và không rời trang', async ({ page }, testInfo) => {

    await selectFirstNonPlaceholder(
      page,
      fieldByLabel(page, 'Leave Type')
    );

    await selectFirstNonPlaceholder(
      page,
      fieldByLabel(page, 'Leave Period')
    );

    await page.getByRole('button', {
      name: 'Search',
      exact: true
    }).click();

    await expect(page).toHaveURL(/viewMyLeaveEntitlements/);

    await expect(
      page.locator('.oxd-table-body, text=No Records Found').first()
    ).toBeVisible({ timeout: 15000 });

    await attachEvidence(page, testInfo, 'VLE-D03-filter-result');
  });

});