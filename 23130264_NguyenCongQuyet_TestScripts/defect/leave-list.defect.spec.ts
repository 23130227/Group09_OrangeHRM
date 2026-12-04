import { test, expect, Page, Locator, TestInfo } from '@playwright/test';

const BASE: string = 'https://opensource-demo.orangehrmlive.com/web/index.php';

const login = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/auth/login`);
    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/dashboard/, { timeout: 30000 });
};

const openLeaveList = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/leave/viewLeaveList`);
    await expect(page).toHaveURL(/leave\/viewLeaveList/);
    await expect(page.getByRole('heading', { name: 'Leave List' })).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.oxd-loading-spinner')).toHaveCount(0);
};

const getField = (page: Page, label: string): Locator =>
    page.locator('.oxd-input-group').filter({
        has: page.locator('label', { hasText: new RegExp(`^\\s*${label}\\s*$`) })
    });

const dateInput = (page: Page, label: string): Locator =>
    getField(page, label).locator('input');

const fmtWith = (ph: string, yyyy: number, mm: number, dd: number): string =>
    ph.replace('yyyy', String(yyyy).padStart(4, '0'))
        .replace('mm', String(mm).padStart(2, '0'))
        .replace('dd', String(dd).padStart(2, '0'));

const fmtOffset = async (page: Page, offset: number): Promise<string> => {
    const ph = (await dateInput(page, 'From Date').getAttribute('placeholder')) || 'yyyy-mm-dd';
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return fmtWith(ph, d.getFullYear(), d.getMonth() + 1, d.getDate());
};

const fillDate = async (page: Page, label: string, value: string): Promise<void> => {
    await dateInput(page, label).fill(value);
    await page.locator('.oxd-table-filter-header-title, .oxd-text--h5').first().click();
};

const clickSearch = async (page: Page): Promise<void> => {
    await page.getByRole('button', { name: 'Search', exact: true }).click();
};

const hasFieldError = async (page: Page): Promise<boolean> =>
    page.locator('.oxd-input-field-error-message').first()
        .waitFor({ state: 'visible', timeout: 4000 })
        .then(() => true)
        .catch(() => false);

const readRecordCount = async (page: Page): Promise<number> => {
    const t = await page.getByText(/Records? Found/).first().innerText().catch(() => '');
    const m = t.match(/\((\d+)\)/);
    return m ? parseInt(m[1], 10) : 0;
};

const attachEvidence = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {
    try {
        if (page.isClosed()) return;
        await testInfo.attach(name, {
            body: await page.screenshot({ fullPage: true }),
            contentType: 'image/png'
        });
    } catch (e) {
        console.log(`Không chụp được màn hình "${name}":`, e);
    }
};

/* =====================================================================
 *  Test FAIL  => Defect tồn tại (screenshot trong report = Evidence)
 *  Test PASS  => hệ thống đúng
 *  Leave List chỉ đọc dữ liệu nên không cần dọn dẹp.
 * ===================================================================== */
test.describe('Leave List - Defect Hunting', () => {

    test.beforeEach(async ({ page }) => {
        await login(page);
        await openLeaveList(page);
    });

    test.afterEach(async ({ page }, testInfo) => {
        await attachEvidence(page, testInfo, `RESULT - ${testInfo.title} [${testInfo.status}]`);
    });

    // LD01 - Business Logic: From Date lớn hơn To Date
    test('LD01 - From Date after To Date', async ({ page }, testInfo) => {
        await fillDate(page, 'From Date', await fmtOffset(page, 30));
        await fillDate(page, 'To Date', await fmtOffset(page, 10));
        await clickSearch(page);

        const err = await hasFieldError(page);
        await attachEvidence(page, testInfo, `LD01-from-after-to-error-${err}`);

        expect(err).toBeTruthy();
    });

    // LD02 - Input Validation: ngày sai định dạng
    test('LD02 - Invalid date text', async ({ page }, testInfo) => {
        await fillDate(page, 'From Date', 'abc');
        await clickSearch(page);

        const err = await hasFieldError(page);
        await attachEvidence(page, testInfo, `LD02-invalid-date-error-${err}`);

        expect(err).toBeTruthy();
    });

    // LD03 - Input Validation: ngày không tồn tại (30/02)
    test('LD03 - Non-existent date (Feb 30)', async ({ page }, testInfo) => {
        const ph = (await dateInput(page, 'From Date').getAttribute('placeholder')) || 'yyyy-mm-dd';
        await fillDate(page, 'To Date', fmtWith(ph, new Date().getFullYear() + 1, 2, 30));
        await clickSearch(page);

        const err = await hasFieldError(page);
        await attachEvidence(page, testInfo, `LD03-feb-30-error-${err}`);

        expect(err).toBeTruthy();
    });

    // LD04 - Security: XSS ở ô Employee Name
    test('LD04 - XSS in Employee Name', async ({ page }, testInfo) => {
        let dialogShown = false;
        page.on('dialog', async d => { dialogShown = true; await d.dismiss(); });

        await dateInput(page, 'Employee Name').fill('<img src=x onerror=alert(1)>');
        await page.waitForTimeout(2000);
        await clickSearch(page);
        await page.waitForTimeout(2000);

        await attachEvidence(page, testInfo, `LD04-xss-dialog-${dialogShown}`);

        expect(dialogShown).toBeFalsy();
    });

    // LD05 - Boundary: Employee Name quá dài
    test('LD05 - Employee Name exceeds 100 characters', async ({ page }, testInfo) => {
        await dateInput(page, 'Employee Name').fill('A'.repeat(300));
        await clickSearch(page);

        const err = await hasFieldError(page);
        await attachEvidence(page, testInfo, `LD05-long-name-error-${err}`);

        expect(err).toBeTruthy();
    });

    // LD06 - Functional: Reset phải đưa các bộ lọc về mặc định
    test('LD06 - Reset restores default filters', async ({ page }, testInfo) => {
        const defaultFrom = await dateInput(page, 'From Date').inputValue();
        const defaultTo = await dateInput(page, 'To Date').inputValue();

        await fillDate(page, 'From Date', await fmtOffset(page, -3));
        await dateInput(page, 'Employee Name').fill('zzz');
        await getField(page, 'Leave Type').locator('.oxd-select-text').click();
        await page.locator('.oxd-select-option:visible').nth(1).click();

        await page.getByRole('button', { name: 'Reset', exact: true }).click();
        await page.waitForTimeout(1000);

        const leaveType = (await getField(page, 'Leave Type')
            .locator('.oxd-select-text-input').innerText()).trim();

        await attachEvidence(page, testInfo, 'LD06-after-reset');

        expect(await dateInput(page, 'From Date').inputValue()).toBe(defaultFrom);
        expect(await dateInput(page, 'To Date').inputValue()).toBe(defaultTo);
        expect(await dateInput(page, 'Employee Name').inputValue()).toBe('');
        expect(leaveType.startsWith('--')).toBeTruthy();
    });

    // LD07 - Data Consistency: số "Records Found" khớp số dòng hiển thị
    test('LD07 - Record count matches rows', async ({ page }, testInfo) => {
        await clickSearch(page);
        await page.waitForTimeout(2500);

        const total = await readRecordCount(page);
        const rows = await page.locator('.oxd-table-card').count();

        await attachEvidence(page, testInfo, `LD07-total-${total}-rows-${rows}`);

        // Trang đầu tối đa 50 dòng
        expect(rows).toBe(Math.min(total, 50));
    });

    // LD08 - Business Logic: lọc Leave Type chỉ trả đúng loại đã chọn
    test('LD08 - Filter by Leave Type returns only that type', async ({ page }, testInfo) => {
        await getField(page, 'Leave Type').locator('.oxd-select-text').click();
        const option = page.locator('.oxd-select-option:visible').nth(1);
        const typeName = (await option.innerText()).trim();
        await option.click();

        // Mở rộng khoảng ngày để có nhiều bản ghi
        await fillDate(page, 'From Date', await fmtOffset(page, -400));
        await fillDate(page, 'To Date', await fmtOffset(page, 400));
        await clickSearch(page);
        await page.waitForTimeout(2500);

        const rows = page.locator('.oxd-table-card');
        const n = await rows.count();

        test.skip(n === 0, `Không có đơn nghỉ loại "${typeName}" để kiểm tra`);

        const wrong: string[] = [];
        for (let i = 0; i < n; i++) {
            const text = await rows.nth(i).innerText();
            if (!text.includes(typeName)) wrong.push(text.replace(/\s+/g, ' ').slice(0, 60));
        }

        await attachEvidence(page, testInfo, `LD08-type-${typeName}-wrong-${wrong.length}`);

        expect(wrong, `Dòng sai loại: ${wrong.join(' | ')}`).toEqual([]);
    });

    // LD09 - Security: nút Back sau khi logout
    test('LD09 - Back button after logout', async ({ page }, testInfo) => {
        await page.goto(`${BASE}/auth/logout`);
        await expect(page).toHaveURL(/auth\/login/);

        await page.goBack();
        await page.waitForTimeout(2000);

        await attachEvidence(page, testInfo, `LD09-after-back-${page.url().split('/').pop()}`);

        // Kỳ vọng: phải ở lại trang login, không xem được Leave List
        await expect(page).toHaveURL(/auth\/login/);
    });

    // LD10 - Security: truy cập API khi chưa đăng nhập
    test('LD10 - Unauthenticated API access to leave requests', async ({ playwright }, testInfo) => {
        const ctx = await playwright.request.newContext();
        const res = await ctx.get(`${BASE}/api/v2/leave/leave-requests`);

        await testInfo.attach('LD10-status', {
            body: `HTTP ${res.status()}`,
            contentType: 'text/plain'
        });

        expect(res.status()).not.toBe(200);
        await ctx.dispose();
    });
});