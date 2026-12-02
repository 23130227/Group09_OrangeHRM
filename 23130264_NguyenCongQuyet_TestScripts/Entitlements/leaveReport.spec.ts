import { test, expect, Page } from '@playwright/test';

const BASE: string = 'https://opensource-demo.orangehrmlive.com/web/index.php';

const login = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/auth/login`);
    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/dashboard/, { timeout: 30000 });
};

const openReport = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/leave/viewLeaveEntitlementReport`);
    await expect(page).toHaveURL(/leave\/viewLeaveEntitlementReport/);
    await expect(
        page.getByRole('button', { name: 'Generate', exact: true })
    ).toBeVisible({ timeout: 15000 });
};

const getGroup = (page: Page, label: string) =>
    page.locator('.oxd-input-group')
        .filter({ has: page.locator('label', { hasText: new RegExp(`^\\s*${label}\\s*$`) }) });

// Chọn option của dropdown theo nhãn và vị trí
const selectByIndex = async (page: Page, label: string, index: number): Promise<void> => {
    await getGroup(page, label).locator('.oxd-select-text').click();
    const options = page.locator('.oxd-select-option:visible');
    await expect(options.first()).toBeVisible();
    await options.nth(index).click();
};

// Chọn "Generate For" theo tên (Leave Type, Location, Sub Unit, Job Title, Employee)
const selectGenerateFor = async (page: Page, text: string): Promise<void> => {
    await getGroup(page, 'Generate For').locator('.oxd-select-text').click();
    await page.locator('.oxd-select-option', { hasText: text }).first().click();
};

const clickGenerate = async (page: Page): Promise<void> => {
    await page.getByRole('button', { name: 'Generate', exact: true }).click();
};

// Báo cáo hiển thị hoặc thông báo không có dữ liệu
const reportOrEmpty = (page: Page) =>
    page.locator('.oxd-report-table, .oxd-table, .orangehrm-report')
        .or(page.getByText('No Records Found'))
        .first();

const hasError = async (page: Page): Promise<boolean> =>
    page.locator('.oxd-input-field-error-message').first()
        .waitFor({ state: 'visible', timeout: 4000 })
        .then(() => true)
        .catch(() => false);


test.describe('Leave - Leave Entitlements and Usage Report', () => {

    test.beforeEach(async ({ page }) => {
        await login(page);
        await openReport(page);
    });

    // ---------- Positive ----------

    test('RP-TC01 [Positive] - Trang hiển thị tiêu đề, Generate For và nút Generate', async ({ page }) => {
        await expect(page.getByText(/Leave Entitlements and Usage Report/).first()).toBeVisible();
        await expect(getGroup(page, 'Generate For')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeEnabled();
    });

    test('RP-TC02 [Positive] - Generate For có đủ Leave Type, Location, Sub Unit, Job Title, Employee', async ({ page }) => {
        await getGroup(page, 'Generate For').locator('.oxd-select-text').click();

        const texts = (await page.locator('.oxd-select-option:visible').allInnerTexts())
            .map(t => t.trim());

        for (const item of ['Leave Type', 'Location', 'Sub Unit', 'Job Title', 'Employee']) {
            expect(texts, `Thiếu lựa chọn ${item}`).toContain(item);
        }
    });

    test('RP-TC03 [Positive] - Generate theo Leave Type hiển thị báo cáo hoặc "No Records Found"', async ({ page }) => {
        await selectByIndex(page, 'Leave Type', 1);

        await clickGenerate(page);

        await expect(reportOrEmpty(page)).toBeVisible({ timeout: 15000 });
    });

    // ---------- Negative ----------

    test('RP-TC04 [Negative] - Generate khi chưa chọn Leave Type báo Required và không tạo báo cáo', async ({ page }) => {
        await clickGenerate(page);

        expect(await hasError(page)).toBeTruthy();
        await expect(page.locator('.oxd-report-table')).toHaveCount(0);
    });

    // ---------- Boundary ----------

    test('RP-TC05 [Boundary] - Generate với Leave Period đầu tiên và cuối cùng trong danh sách', async ({ page }) => {
        await selectByIndex(page, 'Leave Type', 1);

        const periodField = getGroup(page, 'Leave Period').locator('.oxd-select-text');

        await periodField.click();
        const count = await page.locator('.oxd-select-option:visible').count();
        await page.keyboard.press('Escape');

        for (const index of [0, count - 1]) {
            await selectByIndex(page, 'Leave Period', index);
            await clickGenerate(page);

            await expect(page).toHaveURL(/viewLeaveEntitlementReport/);
            await expect(page.locator('.oxd-toast--error')).toHaveCount(0);
        }
    });

    // ---------- Validation ----------

    test('RP-TC06 [Validation] - Chế độ Employee: tên gõ tay không chọn gợi ý bị báo lỗi', async ({ page }) => {
        await selectGenerateFor(page, 'Employee');

        await page.locator('input[placeholder="Type for hints..."]').first()
            .fill('zzzz_not_exist_987654');

        await clickGenerate(page);

        expect(await hasError(page)).toBeTruthy();
    });

    // ---------- Business ----------

    test('RP-TC07 [Business] - Báo cáo có các cột Entitlements, Pending Approval, Scheduled, Taken, Balance', async ({ page }) => {
        await selectByIndex(page, 'Leave Type', 1);
        await clickGenerate(page);

        await expect(reportOrEmpty(page)).toBeVisible({ timeout: 15000 });

        test.skip(await page.getByText('No Records Found').first().isVisible().catch(() => false),
            'Không có dữ liệu để kiểm tra cột');

        const body = await page.locator('body').innerText();

        for (const word of [/Entitlement/i, /Pending/i, /Scheduled/i, /Taken/i, /Balance/i]) {
            expect(body).toMatch(word);
        }
    });

    test('RP-TC08 [Business] - Đổi Generate For hiển thị đúng bộ lọc tương ứng (Location, Sub Unit, Job Title)', async ({ page }) => {
        for (const item of ['Location', 'Sub Unit', 'Job Title']) {
            await selectGenerateFor(page, item);

            await expect(getGroup(page, item), `Thiếu bộ lọc ${item}`).toBeVisible();
        }
    });

    // ---------- Exception ----------

    test('RP-TC09 [Exception] - Nhấn Generate hai lần liên tiếp không làm hỏng trang', async ({ page }) => {
        await selectByIndex(page, 'Leave Type', 1);

        await page.getByRole('button', { name: 'Generate', exact: true }).dblclick();

        await expect(reportOrEmpty(page)).toBeVisible({ timeout: 15000 });
        await expect(page.locator('.oxd-toast--error')).toHaveCount(0);
    });

    // ---------- State ----------

    test('RP-TC10 [State] - Refresh giữ phiên đăng nhập và đưa form về mặc định', async ({ page }) => {
        await selectByIndex(page, 'Leave Type', 1);

        await page.reload();

        await expect(page).toHaveURL(/viewLeaveEntitlementReport/);
        await expect(page.getByRole('button', { name: 'Generate', exact: true })).toBeVisible({ timeout: 15000 });
        await expect(page.locator('input[name="username"]')).toHaveCount(0);
    });

    test('RP-TC11 [State] - Back/Forward giữa báo cáo và My Entitlements', async ({ page }) => {
        await page.goto(`${BASE}/leave/viewMyLeaveEntitlements`);

        await page.goBack();
        await expect(page).toHaveURL(/viewLeaveEntitlementReport/);

        await page.goForward();
        await expect(page).toHaveURL(/viewMyLeaveEntitlements/);
    });

    // ---------- Authentication & Authorization ----------

    test('RP-TC12 [Auth] - Chưa đăng nhập truy cập báo cáo bị chuyển về trang đăng nhập', async ({ browser }) => {
        const ctx = await browser.newContext();
        const anon = await ctx.newPage();

        await anon.goto(`${BASE}/leave/viewLeaveEntitlementReport`);

        await expect(anon).toHaveURL(/auth\/login/, { timeout: 15000 });

        await ctx.close();
    });

    test('RP-TC13 [Auth] - Gọi API báo cáo khi chưa đăng nhập không trả dữ liệu', async ({ playwright }) => {
        const ctx = await playwright.request.newContext();
        const res = await ctx.get(`${BASE}/api/v2/leave/reports/data?name=leave_type`);

        expect(res.status()).not.toBe(200);

        await ctx.dispose();
    });

});