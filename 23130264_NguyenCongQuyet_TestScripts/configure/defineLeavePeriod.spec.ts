import { test, expect, Page } from '@playwright/test';

const BASE: string = 'https://opensource-demo.orangehrmlive.com/web/index.php';

const MONTHS: string[] = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

const loginAndOpenLeavePeriod = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/auth/login`);
    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/dashboard/, { timeout: 30000 });

    await page.goto(`${BASE}/leave/defineLeavePeriod`);
    await expect(page).toHaveURL(/leave\/defineLeavePeriod/);
    await expect(
        page.locator('.oxd-input-group', { hasText: 'Start Month' }).first()
    ).toBeVisible({ timeout: 15000 });
};

const getGroup = (page: Page, label: string) =>
    page.locator('.oxd-input-group')
        .filter({ has: page.locator('label', { hasText: label }) });

const getSelect = (page: Page, label: string) =>
    getGroup(page, label).locator('.oxd-select-text').first();

const getSelected = async (page: Page, label: string): Promise<string> =>
    (await getSelect(page, label).locator('.oxd-select-text-input').innerText()).trim();

// Mở dropdown, trả về danh sách option (bỏ "-- Select --")
const getOptions = async (page: Page, label: string): Promise<string[]> => {
    await getSelect(page, label).click();
    const options = page.locator('.oxd-select-dropdown .oxd-select-option');
    await expect(options.first()).toBeVisible();
    const all = (await options.allInnerTexts()).map(t => t.trim());
    await page.keyboard.press('Escape');
    return all.filter(t => !t.startsWith('--'));
};

// Chọn option theo tên tháng hoặc số ngày
const chooseOption = async (page: Page, label: string, value: string | number): Promise<boolean> => {
    await getSelect(page, label).click();
    const options = page.locator('.oxd-select-dropdown .oxd-select-option');
    await expect(options.first()).toBeVisible();
    const texts = (await options.allInnerTexts()).map(t => t.trim());

    const idx = texts.findIndex(t =>
        typeof value === 'number' ? parseInt(t, 10) === value : t === value
    );

    if (idx < 0) {
        await page.keyboard.press('Escape');
        return false;
    }
    await options.nth(idx).click();
    return true;
};

// Đọc End Date (chỉ hiển thị) -> { month, day }
const readEndDate = async (page: Page): Promise<{ month: number; day: number } | null> => {
    const text = (await page.locator('.oxd-input-group', { hasText: 'End Date' })
        .last().innerText()).replace(/\s+/g, ' ');

    const mi = MONTHS.findIndex(m => text.toLowerCase().includes(m.toLowerCase()));
    const dm = text.replace('End Date', '').match(/\b(\d{1,2})\b/);

    if (mi < 0 || !dm) return null;
    return { month: mi + 1, day: parseInt(dm[1], 10) };
};

const clickSave = async (page: Page): Promise<void> => {
    await page.getByRole('button', { name: 'Save', exact: true }).click();
};


test.describe('Leave - Define Leave Period - 10 Test Cases', () => {

    test.beforeEach(async ({ page }) => {
        await loginAndOpenLeavePeriod(page);
    });

    // DLP-TC01: Mở trang Define Leave Period
    test('DLP-TC01 - Mở trang Define Leave Period thành công', async ({ page }) => {
        await expect(page.getByRole('heading', { name: /Leave Period/ }).first()).toBeVisible();
    });

    // DLP-TC02: Kiểm tra URL
    test('DLP-TC02 - Verify Define Leave Period URL', async ({ page }) => {
        await expect(page).toHaveURL(/leave\/defineLeavePeriod/);
    });

    // DLP-TC03: Các thành phần của form
    test('DLP-TC03 - Form hiển thị đầy đủ Start Month, Start Date, End Date và nút Save', async ({ page }) => {
        await expect(getGroup(page, 'Start Month')).toBeVisible();
        await expect(getGroup(page, 'Start Date')).toBeVisible();
        await expect(page.getByText('End Date').first()).toBeVisible();
        await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
    });

    // DLP-TC04: Dropdown Start Month có đủ 12 tháng
    test('DLP-TC04 - Start Month có đủ 12 tháng', async ({ page }) => {
        const months = await getOptions(page, 'Start Month');
        expect(months).toEqual(MONTHS);
    });

    // DLP-TC05: Tháng 1 có 31 ngày trong Start Date
    test('DLP-TC05 - Chọn January thì Start Date có 31 ngày', async ({ page }) => {
        expect(await chooseOption(page, 'Start Month', 'January')).toBeTruthy();

        const days = await getOptions(page, 'Start Date');
        expect(days.length).toBe(31);
    });

    // DLP-TC06: End Date tự tính cho 01/01
    test('DLP-TC06 - Start 01 January thì End Date là 31 December', async ({ page }) => {
        expect(await chooseOption(page, 'Start Month', 'January')).toBeTruthy();
        expect(await chooseOption(page, 'Start Date', 1)).toBeTruthy();

        const end = await readEndDate(page);

        expect(end).not.toBeNull();
        expect(end).toEqual({ month: 12, day: 31 });
    });

    // DLP-TC07: End Date đổi theo Start Month
    test('DLP-TC07 - Start 01 March thì End Date nằm ở tháng February', async ({ page }) => {
        expect(await chooseOption(page, 'Start Month', 'March')).toBeTruthy();
        expect(await chooseOption(page, 'Start Date', 1)).toBeTruthy();

        const end = await readEndDate(page);

        expect(end).not.toBeNull();
        expect(end!.month).toBe(2);
        expect(end!.day).toBeGreaterThanOrEqual(28);
    });

    // DLP-TC08: Lưu cấu hình hiện tại thành công
    test('DLP-TC08 - Save với giá trị hợp lệ hiển thị thông báo thành công', async ({ page }) => {
        const month = await getSelected(page, 'Start Month');
        const day = await getSelected(page, 'Start Date');

        test.skip(month.startsWith('--') || day.startsWith('--'), 'Leave Period chưa được cấu hình');

        // Lưu lại đúng giá trị hiện tại để không đổi dữ liệu dùng chung
        await clickSave(page);

        await expect(page.locator('.oxd-toast--success')).toBeVisible({ timeout: 10000 });
    });

    // DLP-TC09: Refresh giữ nguyên cấu hình
    test('DLP-TC09 - Refresh trang giữ nguyên Start Month và Start Date', async ({ page }) => {
        const month = await getSelected(page, 'Start Month');
        const day = await getSelected(page, 'Start Date');

        await page.reload();

        await expect(page).toHaveURL(/leave\/defineLeavePeriod/);
        await expect(getGroup(page, 'Start Month')).toBeVisible({ timeout: 15000 });

        expect(await getSelected(page, 'Start Month')).toBe(month);
        expect(await getSelected(page, 'Start Date')).toBe(day);
    });

    // DLP-TC10: Điều hướng Back/Forward
    test('DLP-TC10 - State: Back/Forward giữ phiên đăng nhập', async ({ page }) => {
        await page.goto(`${BASE}/leave/viewHolidayList`);
        await page.goBack();

        await expect(page).toHaveURL(/leave\/defineLeavePeriod/);
        await expect(getGroup(page, 'Start Month')).toBeVisible({ timeout: 15000 });

        await page.goForward();
        await expect(page).toHaveURL(/leave\/viewHolidayList/);
    });
});