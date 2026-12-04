import { test, expect, Page, Locator } from '@playwright/test';

const BASE: string = 'https://opensource-demo.orangehrmlive.com/web/index.php';

// Đăng nhập + mở trang Leave List
const loginAndOpenLeaveList = async (page: Page): Promise<void> => {

    await page.goto(`${BASE}/auth/login`);

    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');

    await page.locator('button[type="submit"]').click();

    // Chờ đăng nhập thành công
    try {
        await page.waitForURL(/dashboard/, {
            timeout: 30000
        });
    } catch (error) {

        const errorMessage: string[] = await page.locator(
            '.oxd-alert-content-text'
        ).allTextContents();

        console.log('Login failed:', errorMessage);

        throw new Error(
            'Đăng nhập thất bại. Kiểm tra tài khoản hoặc mật khẩu.'
        );
    }

    // Mở trang Leave List
    await page.goto(`${BASE}/leave/viewLeaveList`);

    await expect(page).toHaveURL(/leave\/viewLeaveList/);

    await expect(page.locator('.oxd-loading-spinner')).toHaveCount(0);

};

// Lấy nhóm field theo label
const getField = (page: Page, label: string): Locator => {

    return page.locator('.oxd-input-group')
        .filter({
            has: page.locator('label', {
                hasText: new RegExp(`^\\s*${label}\\s*$`)
            })
        });

};

// Nhấn Search
const clickSearch = async (page: Page): Promise<void> => {

    await page.getByRole('button', {
        name: 'Search',
        exact: true
    }).click();

};

// Bảng kết quả hoặc thông báo No Records Found
const getResults = (page: Page): Locator => {

    return page.locator('.oxd-table-body')
        .or(page.getByText('No Records Found'))
        .first();

};

// Gợi ý nhân viên hợp lệ (bỏ dòng "No Records Found" của autocomplete)
const getRealSuggestions = (page: Page): Locator => {

    return page.locator('.oxd-autocomplete-option')
        .filter({ hasNotText: 'No Records Found' });

};

// Đếm số option của dropdown
const countOptions = async (page: Page, group: Locator): Promise<number> => {

    await group.locator('.oxd-select-text').click();

    const options = page.locator('.oxd-select-option:visible');

    await expect(options.first()).toBeVisible();

    const count: number = await options.count();

    await page.keyboard.press('Escape');

    return count;

};


test.describe('Leave - Leave List', () => {

    test.beforeEach(async ({ page }) => {

        await loginAndOpenLeaveList(page);

    });

    // LL-TC01: Mở trang Leave List
    test('LL-TC01 - Mở trang Leave List thành công', async ({ page }) => {

        await expect(
            page.getByRole('heading', { name: 'Leave List' })
        ).toBeVisible();

        await expect(page).toHaveURL(/viewLeaveList/);

    });

    // LL-TC02: Kiểm tra các thành phần của form lọc
    test('LL-TC02 - Form lọc hiển thị đầy đủ các trường và nút', async ({ page }) => {

        const labels: string[] = [
            'From Date',
            'To Date',
            'Show Leave with Status',
            'Leave Type',
            'Employee Name',
            'Sub Unit',
            'Include Past Employees'
        ];

        for (const label of labels) {

            await expect(
                getField(page, label),
                `Thiếu trường ${label}`
            ).toBeVisible();

        }

        await expect(
            page.getByRole('button', { name: 'Search', exact: true })
        ).toBeEnabled();

        await expect(
            page.getByRole('button', { name: 'Reset', exact: true })
        ).toBeEnabled();

    });

    // LL-TC03: From Date / To Date mặc định
    test('LL-TC03 - From Date / To Date có giá trị mặc định theo kỳ nghỉ hiện tại', async ({ page }) => {

        await expect(getField(page, 'From Date').locator('input')).not.toHaveValue('');

        await expect(getField(page, 'To Date').locator('input')).not.toHaveValue('');

    });

    // LL-TC04: Search mặc định
    test('LL-TC04 - Search mặc định hiển thị bảng hoặc "No Records Found"', async ({ page }) => {

        await clickSearch(page);

        await expect(getResults(page)).toBeVisible({ timeout: 15000 });

        await expect(page).toHaveURL(/viewLeaveList/);

    });

    // LL-TC05: Lọc theo trạng thái
    test('LL-TC05 - Lọc theo trạng thái Pending Approval', async ({ page }) => {

        await getField(page, 'Show Leave with Status')
            .locator('.oxd-select-text')
            .click();

        await page.locator('.oxd-select-option', {
            hasText: 'Pending Approval'
        }).click();

        await clickSearch(page);

        await expect(getResults(page)).toBeVisible({ timeout: 15000 });

    });

    // LL-TC06: Dropdown Leave Type
    test('LL-TC06 - Dropdown Leave Type có danh sách lựa chọn', async ({ page }) => {

        const count: number = await countOptions(page, getField(page, 'Leave Type'));

        expect(count).toBeGreaterThan(1);

    });

    // LL-TC07: Employee Name không tồn tại
    test('LL-TC07 - Employee Name: tên không tồn tại không có gợi ý hợp lệ (Negative)', async ({ page }) => {

        await getField(page, 'Employee Name')
            .locator('input')
            .fill('zzzz_not_exist_987654');

        await page.waitForTimeout(2000);

        await expect(getRealSuggestions(page)).toHaveCount(0);

    });

    // LL-TC08: Search với tên gõ tay
    test('LL-TC08 - Search với tên nhân viên gõ tay (không chọn gợi ý) hiển thị lỗi Invalid (Negative)', async ({ page }) => {

        await getField(page, 'Employee Name')
            .locator('input')
            .fill('zzzz_not_exist_987654');

        await clickSearch(page);

        await expect(
            page.locator('.oxd-input-field-error-message').first()
        ).toBeVisible({ timeout: 5000 });

    });

    // LL-TC09: Include Past Employees
    test('LL-TC09 - Bật/tắt Include Past Employees', async ({ page }) => {

        const toggle = getField(page, 'Include Past Employees')
            .locator('.oxd-switch-input');

        const before: boolean = await toggle.evaluate(
            (el: Element) => el.classList.contains('oxd-switch-input--active')
        );

        await toggle.click();

        const after: boolean = await toggle.evaluate(
            (el: Element) => el.classList.contains('oxd-switch-input--active')
        );

        expect(after).toBe(!before);

    });

    // LL-TC10: Refresh, Back/Forward
    test('LL-TC10 - State: Refresh và Back/Forward giữ phiên đăng nhập', async ({ page }) => {

        await page.reload();

        await expect(page).toHaveURL(/viewLeaveList/);

        await expect(
            page.getByRole('heading', { name: 'Leave List' })
        ).toBeVisible();

        await page.goto(`${BASE}/leave/viewMyLeaveEntitlements`);

        await page.goBack();

        await expect(page).toHaveURL(/viewLeaveList/);

        await page.goForward();

        await expect(page).toHaveURL(/viewMyLeaveEntitlements/);

    });

});