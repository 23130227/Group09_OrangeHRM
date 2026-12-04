import { test, expect } from '../screenshot-fixtures';
import type { Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const BASE: string = 'https://opensource-demo.orangehrmlive.com/web/index.php';
const PREFIX: string = 'QA_HL_';
const SCREENSHOT_DIR = path.join(
    process.cwd(),
    'screenshots',
    'NguyenCongQuyet23130264',
    'configure'
);

const login = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/auth/login`);
    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/dashboard/, { timeout: 30000 });
};

const openHolidayList = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/leave/viewHolidayList`);
    await expect(page).toHaveURL(/leave\/viewHolidayList/);
    await expect(
        page.getByRole('button', { name: 'Search', exact: true })
    ).toBeVisible({ timeout: 15000 });
};

const getGroup = (page: Page, label: string) =>
    page.locator('.oxd-input-group')
        .filter({ has: page.locator('label', { hasText: new RegExp(`^${label}$`) }) });

const getInput = (page: Page, label: string) =>
    getGroup(page, label).locator('input.oxd-input');

const fmt = async (page: Page, label: string, yyyy: number, mm: number, dd: number): Promise<string> => {
    const ph = (await getInput(page, label).getAttribute('placeholder')) || 'yyyy-mm-dd';
    return ph.replace('yyyy', String(yyyy).padStart(4, '0'))
        .replace('mm', String(mm).padStart(2, '0'))
        .replace('dd', String(dd).padStart(2, '0'));
};

const fmtOffset = async (page: Page, label: string, offset: number): Promise<string> => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return fmt(page, label, d.getFullYear(), d.getMonth() + 1, d.getDate());
};

const fillDate = async (page: Page, label: string, value: string): Promise<void> => {
    await getInput(page, label).fill(value);
    await page.locator('.orangehrm-main-title, .oxd-text--h6').first().click();
};

const openAddForm = async (page: Page): Promise<void> => {
    await openHolidayList(page);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page).toHaveURL(/leave\/saveHoliday/, { timeout: 15000 });
    await expect(getGroup(page, 'Name')).toBeVisible({ timeout: 15000 });
};

const clickSave = async (page: Page): Promise<void> => {
    await page.getByRole('button', { name: 'Save', exact: true }).click();
};

const uniqueName = (tag: string): string => `${PREFIX}${Date.now()}_${tag}`;

// Tạo holiday. Trả về true nếu có toast thành công
const addHoliday = async (page: Page, name: string, offset: number): Promise<boolean> => {
    await openAddForm(page);
    await getInput(page, 'Name').fill(name);
    await fillDate(page, 'Date', await fmtOffset(page, 'Date', offset));
    await clickSave(page);

    return page.locator('.oxd-toast--success')
        .waitFor({ state: 'visible', timeout: 8000 })
        .then(() => true)
        .catch(() => false);
};

const searchRange = async (page: Page, fromOffset: number, toOffset: number): Promise<void> => {
    await openHolidayList(page);
    await fillDate(page, 'From', await fmtOffset(page, 'From', fromOffset));
    await fillDate(page, 'To', await fmtOffset(page, 'To', toOffset));
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.waitForTimeout(1500);
};

// Dọn dẹp: xóa mọi holiday có tiền tố QA_HL_
const cleanupHolidays = async (page: Page): Promise<void> => {
    try {
        const y = new Date().getFullYear();

        await openHolidayList(page);
        await fillDate(page, 'From', await fmt(page, 'From', y - 1, 1, 1));
        await fillDate(page, 'To', await fmt(page, 'To', y + 2, 12, 31));
        await page.getByRole('button', { name: 'Search', exact: true }).click();
        await page.waitForTimeout(2000);

        const rows = page.locator('.oxd-table-card', { hasText: PREFIX });
        const n = await rows.count();
        if (n === 0) return;

        for (let i = 0; i < n; i++) {
            await rows.nth(i).locator('.oxd-checkbox-input').click();
        }

        await page.getByRole('button', { name: /Delete Selected/ }).click();
        await page.getByRole('button', { name: /Yes, Delete/ }).click();
        await page.waitForTimeout(2000);
    } catch (e) {
        console.log('Dọn dẹp holiday thất bại, hãy xóa thủ công các holiday bắt đầu bằng', PREFIX, e);
    }
};

const saveResultScreenshot = async (page: Page, testInfo: import('@playwright/test').TestInfo): Promise<void> => {
    if (page.isClosed()) return;

    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('.oxd-loading-spinner')).toHaveCount(0, { timeout: 15000 });

    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    const title = testInfo.title.replace(/[^a-zA-Z0-9-_]/g, '_').slice(0, 120);
    const fileName = `${title}-${testInfo.status}-${testInfo.project.name}-retry${testInfo.retry}.png`;
    const filePath = path.join(SCREENSHOT_DIR, fileName);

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

test.describe('Leave - Holiday List - 10 Test Cases', () => {

    let createdData = false;

    test.beforeEach(async ({ page }) => {
        createdData = false;
        await login(page);
        await openHolidayList(page);
    });

    test.afterEach(async ({ page }, testInfo) => {
        try {
            await saveResultScreenshot(page, testInfo);
        } finally {
            if (createdData) await cleanupHolidays(page);
        }
    });

    // HL-TC01: Mở trang Holiday List
    test('HL-TC01 - Mở trang Holiday List thành công', async ({ page }) => {
        await expect(page.getByRole('heading', { name: 'Holidays' }).first()).toBeVisible();
    });

    // HL-TC02: Kiểm tra URL
    test('HL-TC02 - Verify Holiday List URL', async ({ page }) => {
        await expect(page).toHaveURL(/leave\/viewHolidayList/);
    });

    // HL-TC03: Form lọc và các nút
    test('HL-TC03 - Hiển thị bộ lọc From/To và các nút Search, Add', async ({ page }) => {
        await expect(getGroup(page, 'From')).toBeVisible();
        await expect(getGroup(page, 'To')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeEnabled();
        await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeEnabled();
    });

    // HL-TC04: From / To mặc định
    test('HL-TC04 - From / To có giá trị mặc định theo kỳ nghỉ hiện tại', async ({ page }) => {
        await expect(getInput(page, 'From')).not.toHaveValue('');
        await expect(getInput(page, 'To')).not.toHaveValue('');
    });

    // HL-TC05: Search mặc định
    test('HL-TC05 - Search mặc định hiển thị bảng hoặc "No Records Found"', async ({ page }) => {
        await page.getByRole('button', { name: 'Search', exact: true }).click();

        await expect(
            page.locator('.oxd-table-body').or(page.getByText('No Records Found')).first()
        ).toBeVisible({ timeout: 15000 });

        await expect(page).toHaveURL(/viewHolidayList/);
    });

    // HL-TC06: Nút Add mở form Add Holiday
    test('HL-TC06 - Nút Add mở form với Name, Date, Repeats Annually', async ({ page }) => {
        await page.getByRole('button', { name: 'Add', exact: true }).click();

        await expect(page).toHaveURL(/leave\/saveHoliday/);
        await expect(getGroup(page, 'Name')).toBeVisible();
        await expect(getGroup(page, 'Date')).toBeVisible();
        await expect(getGroup(page, 'Repeats Annually')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
    });

    // HL-TC07: Save khi bỏ trống trường bắt buộc
    test('HL-TC07 - Save khi bỏ trống Name và Date hiển thị Required (Negative)', async ({ page }) => {
        await openAddForm(page);
        await clickSave(page);

        const errors = page.locator('.oxd-input-field-error-message');

        await expect(errors.first()).toBeVisible();
        await expect(errors.first()).toHaveText('Required');
        await expect(page.locator('.oxd-toast--success')).toHaveCount(0);
    });

    // HL-TC08: Thêm holiday hợp lệ
    test('HL-TC08 - Thêm holiday với dữ liệu hợp lệ', async ({ page }) => {
        createdData = true;

        const ok = await addHoliday(
            page,
            uniqueName('ADD'),
            60 + Math.floor(Math.random() * 100)
        );

        expect(ok).toBeTruthy();
        await expect(page).toHaveURL(/viewHolidayList/);
    });

    // HL-TC09: Holiday vừa thêm xuất hiện khi lọc theo ngày
    test('HL-TC09 - Holiday vừa thêm xuất hiện trong danh sách khi lọc theo ngày', async ({ page }) => {
        createdData = true;

        const name = uniqueName('LIST');
        const offset = 60 + Math.floor(Math.random() * 100);

        const ok = await addHoliday(page, name, offset);
        test.skip(!ok, 'Không tạo được holiday');

        await searchRange(page, offset - 1, offset + 1);

        await expect(page.locator('.oxd-table-card', { hasText: name })).toHaveCount(1);
    });

    // HL-TC10: Xóa holiday
    test('HL-TC10 - Xóa holiday đã chọn thành công', async ({ page }) => {
        createdData = true;

        const name = uniqueName('DEL');
        const offset = 60 + Math.floor(Math.random() * 100);

        const ok = await addHoliday(page, name, offset);
        test.skip(!ok, 'Không tạo được holiday');

        await searchRange(page, offset - 1, offset + 1);

        const row = page.locator('.oxd-table-card', { hasText: name });
        await expect(row).toHaveCount(1);

        await row.locator('.oxd-checkbox-input').click();
        await page.getByRole('button', { name: /Delete Selected/ }).click();
        await page.getByRole('button', { name: /Yes, Delete/ }).click();

        await expect(page.locator('.oxd-toast--success')).toBeVisible({ timeout: 10000 });

        await searchRange(page, offset - 1, offset + 1);
        await expect(page.locator('.oxd-table-card', { hasText: name })).toHaveCount(0);
    });
});