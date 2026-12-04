import { test, expect } from '../screenshot-fixtures';
import type { Page } from '@playwright/test';

const BASE = 'https://opensource-demo.orangehrmlive.com/web/index.php';

// Đăng nhập và mở trang Add Entitlements
const loginAndOpenAddEntitlements = async (page: Page): Promise<void> => {

    await page.goto(`${BASE}/auth/login`);

    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');

    await page.locator('button[type="submit"]').click();

    await page.waitForURL(/dashboard/, {
        timeout: 30000
    });

    await page.goto(`${BASE}/leave/addLeaveEntitlement`);

    await expect(page).toHaveURL(/leave\/addLeaveEntitlement/);

};

// Nhấn Reset
const clickReset = async (page) => {

    await page.getByRole('button', {
        name: 'Reset',
        exact: true
    }).click();

};


test.describe('Leave Entitlements', () => {

    test.beforeEach(async ({ page }) => {

        await loginAndOpenAddEntitlements(page);

    });

    // TC01: Kiểm tra mở trang Add Entitlements
    test('TC01 - Open add Entitlements page', async ({ page }) => {

        await expect(page.locator('body')).toBeVisible();

        await expect(page).toHaveURL(/addLeaveEntitlement/);

    });

    test('TC03 - Select existing employee suggestion', async ({ page }) => {

        const employeeInput = page.locator(
            'input[placeholder="Type for hints..."]'
        ).first();

        await employeeInput.fill('Ranga Akunuri');

        const suggestion = page.locator('.oxd-autocomplete-option')
            .filter({ hasText: 'Ranga Akunuri' })
            .first();

        await expect(suggestion).toBeVisible({ timeout: 10000 });
        await suggestion.click();
        await expect(employeeInput).toHaveValue('Ranga Akunuri');

    });

    // TC04: Kiểm tra bộ lọc Employee Name
    test('TC04 - Test multiple employee', async ({ page }) => {

        // Chọn chế độ Multiple Employees
        await page.getByText('Multiple Employees', {
            exact: true
        }).click();

        // Kiểm tra radio được chọn
        await expect(
            page.locator('input[value="1"]')
        ).toBeChecked();

        // Kiểm tra các thành phần form
        await expect(
            page.locator('.orangehrm-full-width-grid')
        ).toBeVisible();

    });

    // TC06: Kiểm tra Leave Period filter trong chế độ Multiple Employees
    test('TC06 - Display Leave Period filter', async ({ page }) => {

        await page.getByText('Multiple Employees', {
            exact: true
        }).click();

        const leavePeriodGroup = page.locator('.oxd-input-group')
            .filter({ has: page.locator('label', { hasText: 'Leave Period' }) });

        await expect(
            leavePeriodGroup.locator('.oxd-select-text')
        ).toBeVisible();

    });

    test('TC08 - Switch back to Single Employee mode', async ({ page }) => {

        await page.getByText('Multiple Employees', {
            exact: true
        }).click();

        await page.getByText('Single Employee', {
            exact: true
        }).click();

        await expect(page.locator('input[value="0"]')).toBeChecked();
        await expect(
            page.locator('input[placeholder="Type for hints..."]').first()
        ).toBeVisible();

    });

    // TC07: Kiểm tra Include filter
    test('TC07 - Display Include filter', async ({ page }) => {

        const includeButton = page.locator(
            'button.oxd-button--ghost'
        );

        await expect(includeButton).toBeVisible();

        await includeButton.click();

        await expect(
            page.locator('.oxd-button--ghost')
        ).toBeVisible();

    });

    // TC09: Kiểm tra nút Search
    test('TC09 - Search button is available', async ({ page }) => {

        const searchButton = page.getByRole('button', {
            name: 'Search',
            exact: true
        });

        await expect(searchButton).toBeVisible();

        await expect(searchButton).toBeEnabled();

    });

    // TC10: Reset Employee Name filter
    test('TC10 - Reset Employee Name filter', async ({ page }) => {

        const employeeInput = page.locator(
            'input[placeholder="Type for hints..."]'
        ).first();

        await employeeInput.fill('ailaai');

        await clickReset(page);

        await expect(employeeInput).toHaveValue('');

    });

});